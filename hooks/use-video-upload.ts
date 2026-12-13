"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { UploadedVideoItem } from "@/lib/db";
import { adminVideosQuery } from "@/lib/queries/admin";
import type { VideoFailureError, VideoProgressEvent } from "@/types/video.types";

export type LocalVideoStatus =
  | "queued"
  | "uploading"
  | "verifying"
  | "complete"
  | "failed"
  | "retrying";

export interface VideoUploadQueueItem {
  localId: string;
  file: File;
  status: LocalVideoStatus;
  percent: number;
  streamtapePercent: number;
  vidaraPercent: number;
  message?: string;
  jobId?: string;
  error?: VideoFailureError;
  video?: UploadedVideoItem;
}

interface UseVideoUploadOptions {
  currentTitle?: string;
  onVideoComplete?: (video: UploadedVideoItem) => void;
}

async function streamVideoUploadSSE({
  file,
  videoTitle,
  jobId,
  onEvent,
}: {
  file: File;
  videoTitle: string;
  jobId?: string;
  onEvent: (evt: VideoProgressEvent) => void;
}): Promise<{ video: UploadedVideoItem; jobId?: string }> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("title", videoTitle);
  if (jobId) formData.append("jobId", jobId);

  const response = await fetch("/api/admin/auto-upload", {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const errJson = (await response.json().catch(() => null)) as {
      error?: string;
      code?: VideoFailureError["code"];
    } | null;
    throw Object.assign(
      new Error(errJson?.error || `Video upload failed (${response.status})`),
      {
        failure: {
          code: errJson?.code ?? "UNKNOWN_ERROR",
          message: errJson?.error || `Video upload failed (${response.status})`,
          retryable: response.status >= 500 || response.status === 429,
        } satisfies VideoFailureError,
      },
    );
  }

  if (!response.body) {
    throw new Error("No streaming response received from upload server.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let completedVideo: UploadedVideoItem | null = null;
  let finalJobId: string | undefined = jobId;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split("\n\n");
    buffer = events.pop() || "";

    for (const chunk of events) {
      if (!chunk.startsWith("data: ")) continue;
      const rawJson = chunk.replace(/^data:\s*/, "").trim();
      if (!rawJson) continue;

      const parsed = JSON.parse(rawJson) as VideoProgressEvent;
      if (parsed.jobId) finalJobId = parsed.jobId;
      onEvent(parsed);

      if (parsed.stage === "error") {
        throw Object.assign(
          new Error(parsed.message || "Video upload error"),
          {
            failure: parsed.error ?? {
              code: "UNKNOWN_ERROR",
              message: parsed.message || "Video upload failed",
              retryable: true,
            },
            jobId: parsed.jobId,
          },
        );
      }

      if (parsed.stage === "completed" && parsed.result) {
        completedVideo = parsed.result;
      }
    }
  }

  if (!completedVideo) {
    throw new Error(`Upload finished for ${file.name} without database confirmation.`);
  }

  return { video: completedVideo, jobId: finalJobId };
}

export function useVideoUpload({
  currentTitle = "",
  onVideoComplete,
}: UseVideoUploadOptions) {
  const queryClient = useQueryClient();
  const [queue, setQueue] = useState<VideoUploadQueueItem[]>([]);
  const onVideoCompleteRef = useRef(onVideoComplete);

  useEffect(() => {
    onVideoCompleteRef.current = onVideoComplete;
  }, [onVideoComplete]);

  const enqueueFiles = (files: FileList | File[] | null) => {
    if (!files || files.length === 0) return;
    const picked = Array.from(files).filter((f) => f.size > 0);
    if (picked.length === 0) return;

    setQueue((prev) => [
      ...prev,
      ...picked.map((file) => ({
        localId: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 10)}`,
        file,
        status: "queued" as const,
        percent: 0,
        streamtapePercent: 0,
        vidaraPercent: 0,
      })),
    ]);
  };

  const removeQueueItem = (localId: string) => {
    setQueue((prev) => prev.filter((item) => item.localId !== localId));
  };

  const clearCompleted = () => {
    setQueue((prev) => prev.filter((item) => item.status !== "complete"));
  };

  const uploadSingleItem = async (
    item: VideoUploadQueueItem,
    index: number,
    total: number,
    isRetry: boolean,
  ) => {
    const cleanTitle = currentTitle.trim();
    const videoTitle = cleanTitle
      ? total > 1
        ? `${cleanTitle} (${index + 1})`
        : cleanTitle
      : item.file.name.replace(/\.[^/.]+$/, "");

    setQueue((prev) =>
      prev.map((q) =>
        q.localId === item.localId
          ? {
              ...q,
              status: isRetry ? "retrying" : "uploading",
              percent: Math.max(q.percent, 5),
              message: "Starting upload...",
              error: undefined,
            }
          : q,
      ),
    );

    try {
      const { video, jobId } = await streamVideoUploadSSE({
        file: item.file,
        videoTitle,
        jobId: item.jobId,
        onEvent: (evt) => {
          setQueue((prev) =>
            prev.map((q) => {
              if (q.localId !== item.localId) return q;
              const nextStatus: LocalVideoStatus =
                evt.stage === "verifying"
                  ? "verifying"
                  : evt.stage === "completed"
                    ? "complete"
                    : isRetry
                      ? "retrying"
                      : "uploading";
              return {
                ...q,
                status: nextStatus,
                percent: evt.percent ?? q.percent,
                streamtapePercent: evt.streamtapePercent ?? q.streamtapePercent,
                vidaraPercent: evt.vidaraPercent ?? q.vidaraPercent,
                message: evt.message ?? q.message,
                jobId: evt.jobId ?? q.jobId,
              };
            }),
          );
        },
      });

      queryClient.setQueryData<UploadedVideoItem[]>(
        adminVideosQuery.queryKey,
        (old = []) => [video, ...old.filter((v) => v.id !== video.id)],
      );
      onVideoCompleteRef.current?.(video);

      setQueue((prev) =>
        prev.map((q) =>
          q.localId === item.localId
            ? {
                ...q,
                status: "complete",
                percent: 100,
                streamtapePercent: 100,
                vidaraPercent: 100,
                message: "Uploaded & verified",
                jobId: jobId ?? q.jobId,
                video,
              }
            : q,
        ),
      );
    } catch (err) {
      const extra = err as { failure?: VideoFailureError; jobId?: string };
      const failure: VideoFailureError = extra.failure ?? {
        code: "UNKNOWN_ERROR",
        message: err instanceof Error ? err.message : "Video upload failed",
        retryable: true,
      };

      setQueue((prev) =>
        prev.map((q) =>
          q.localId === item.localId
            ? {
                ...q,
                status: "failed",
                percent: 0,
                message: failure.message,
                jobId: extra.jobId ?? q.jobId,
                error: failure,
              }
            : q,
        ),
      );
    }
  };

  const uploadMutation = useMutation({
    mutationFn: async (items: VideoUploadQueueItem[]) => {
      for (let i = 0; i < items.length; i++) {
        await uploadSingleItem(
          items[i],
          i,
          items.length,
          items[i].status === "failed",
        );
      }
      queryClient.invalidateQueries({ queryKey: adminVideosQuery.queryKey });
    },
  });

  const startUpload = () => {
    const queued = queue.filter((q) => q.status === "queued");
    if (queued.length === 0 || uploadMutation.isPending) return;
    uploadMutation.mutate(queued);
  };

  const retryFailed = (localId?: string) => {
    if (uploadMutation.isPending) return;
    const failed = queue.filter(
      (q) =>
        q.status === "failed" &&
        (!localId || q.localId === localId) &&
        q.error?.retryable !== false,
    );
    if (failed.length === 0) return;
    uploadMutation.mutate(failed);
  };

  const pendingCount = queue.filter((q) => q.status === "queued").length;
  const activeCount = queue.filter(
    (q) =>
      q.status === "uploading" ||
      q.status === "retrying" ||
      q.status === "verifying",
  ).length;
  const isUploading = uploadMutation.isPending || activeCount > 0;

  return {
    queue,
    pendingCount,
    isUploading,
    enqueueFiles,
    removeQueueItem,
    clearCompleted,
    startUpload,
    retryFailed,
  };
}
