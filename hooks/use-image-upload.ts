"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  uploadImageAction,
  verifyImageJobsAction,
} from "@/actions/image-upload";
import type { UploadedImageItem } from "@/lib/db";
import { adminImagesQuery } from "@/lib/queries/admin";
import type {
  ImageUploadResultItem,
  ThumbnailSize,
  UploadFailureError,
} from "@/types/image.types";

export type LocalUploadStatus =
  | "queued"
  | "uploading"
  | "verifying"
  | "complete"
  | "failed"
  | "retrying";

export interface ImageUploadQueueItem {
  localId: string;
  file: File;
  status: LocalUploadStatus;
  jobId?: string;
  error?: UploadFailureError;
  image?: UploadedImageItem;
}

interface UseImageUploadOptions {
  title?: string;
  thumbnailSize?: ThumbnailSize;
  onImageComplete?: (image: UploadedImageItem) => void;
}

export function useImageUpload({
  title = "",
  thumbnailSize = "500x500",
  onImageComplete,
}: UseImageUploadOptions) {
  const queryClient = useQueryClient();
  const [queue, setQueue] = useState<ImageUploadQueueItem[]>([]);
  const [pollTick, setPollTick] = useState(0);
  const verifyAttemptsRef = useRef<Map<string, number>>(new Map());
  const onImageCompleteRef = useRef(onImageComplete);

  useEffect(() => {
    onImageCompleteRef.current = onImageComplete;
  }, [onImageComplete]);

  const handlePublishedImage = (image: UploadedImageItem) => {
    queryClient.setQueryData<UploadedImageItem[]>(
      adminImagesQuery.queryKey,
      (old = []) => [image, ...old.filter((item) => item.id !== image.id)],
    );
    onImageCompleteRef.current?.(image);
  };

  const enqueueFiles = (files: FileList | File[] | null) => {
    if (!files || files.length === 0) return;
    const imageFiles = Array.from(files).filter((f) =>
      f.type ? f.type.startsWith("image/") : /\.(jpe?g|png|webp|gif)$/i.test(f.name),
    );
    if (imageFiles.length === 0) return;

    setQueue((prev) => [
      ...prev,
      ...imageFiles.map((file) => ({
        localId: `${file.name}-${file.size}-${Math.random().toString(36).slice(2, 10)}`,
        file,
        status: "queued" as const,
      })),
    ]);
  };

  const removeQueueItem = (localId: string) => {
    setQueue((prev) => prev.filter((item) => item.localId !== localId));
  };

  const clearCompleted = () => {
    setQueue((prev) => prev.filter((item) => item.status !== "complete"));
  };

  const uploadSingleQueueItem = async (
    item: ImageUploadQueueItem,
    isRetry = false,
  ) => {
    setQueue((prev) =>
      prev.map((q) =>
        q.localId === item.localId
          ? {
              ...q,
              status: isRetry ? "retrying" : "uploading",
              error: undefined,
            }
          : q,
      ),
    );

    const formData = new FormData();
    formData.append("files", item.file);
    formData.append("title", title || item.file.name);
    formData.append("thumbnailSize", thumbnailSize);

    const response = await uploadImageAction(formData);

    if (!response.success || !response.data) {
      setQueue((prev) =>
        prev.map((q) =>
          q.localId === item.localId
            ? {
                ...q,
                status: "failed",
                error: response.error ?? {
                  code: "UNKNOWN_ERROR",
                  message: "Image upload failed.",
                  retryable: true,
                },
              }
            : q,
        ),
      );
      return;
    }

    const result: ImageUploadResultItem | undefined = response.data.results[0];
    const failure = response.data.failures[0];

    if (failure) {
      setQueue((prev) =>
        prev.map((q) =>
          q.localId === item.localId
            ? {
                ...q,
                status: "failed",
                jobId: failure.jobId,
                error: failure.error,
              }
            : q,
        ),
      );
      return;
    }

    if (result?.status === "complete" && result.image) {
      handlePublishedImage(result.image);
      setQueue((prev) =>
        prev.map((q) =>
          q.localId === item.localId
            ? {
                ...q,
                status: "complete",
                jobId: result.jobId,
                image: result.image,
              }
            : q,
        ),
      );
      return;
    }

    if (result?.status === "verifying") {
      setQueue((prev) =>
        prev.map((q) =>
          q.localId === item.localId
            ? {
                ...q,
                status: "verifying",
                jobId: result.jobId,
              }
            : q,
        ),
      );
    }
  };

  const batchUploadMutation = useMutation({
    mutationFn: async (itemsToUpload: ImageUploadQueueItem[]) => {
      // Bounded concurrency keeps each Server Action payload under body limits
      const concurrency = Math.min(2, itemsToUpload.length);
      let cursor = 0;

      const worker = async () => {
        while (true) {
          const idx = cursor++;
          if (idx >= itemsToUpload.length) return;
          const target = itemsToUpload[idx];
          await uploadSingleQueueItem(
            target,
            target.status === "failed",
          );
        }
      };

      await Promise.all(Array.from({ length: concurrency }, () => worker()));
      queryClient.invalidateQueries({ queryKey: adminImagesQuery.queryKey });
    },
  });

  // Poll any `verifying` (ImageTwist `registered`) jobs cleanly without holding Server Actions open
  const verifyingJobIds = queue
    .filter((item) => item.status === "verifying" && item.jobId)
    .map((item) => item.jobId!);

  const verifyingKey = verifyingJobIds.join(",");

  useEffect(() => {
    if (!verifyingKey) return;

    const timer = window.setTimeout(async () => {
      const ids = verifyingKey.split(",").filter(Boolean);
      const res = await verifyImageJobsAction(ids).catch(() => null);
      if (!res?.success || !res.data) return;

      const completedByJob = new Map(
        res.data.results
          .filter((r) => r.status === "complete" && r.image)
          .map((r) => [r.jobId, r.image!]),
      );
      const failedByJob = new Map(
        res.data.failures
          .filter((f) => f.jobId)
          .map((f) => [f.jobId!, f.error]),
      );

      for (const img of completedByJob.values()) {
        handlePublishedImage(img);
      }

      setQueue((prev) =>
        prev.map((item) => {
          if (!item.jobId || item.status !== "verifying") return item;

          const doneImg = completedByJob.get(item.jobId);
          if (doneImg) {
            return { ...item, status: "complete", image: doneImg };
          }

          const failErr = failedByJob.get(item.jobId);
          if (failErr) {
            return { ...item, status: "failed", error: failErr };
          }

          const nextCount = (verifyAttemptsRef.current.get(item.jobId) ?? 0) + 1;
          verifyAttemptsRef.current.set(item.jobId, nextCount);

          if (nextCount >= 24) {
            return {
              ...item,
              status: "failed",
              error: {
                code: "VERIFICATION_FAILED",
                message: "Timed out waiting for ImageTwist publication.",
                retryable: true,
              },
            };
          }

          return item;
        }),
      );

      if (completedByJob.size > 0) {
        queryClient.invalidateQueries({ queryKey: adminImagesQuery.queryKey });
      }
      setPollTick((n) => n + 1);
    }, 2500);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verifyingKey, pollTick]);

  const startUpload = () => {
    const queued = queue.filter((q) => q.status === "queued");
    if (queued.length === 0 || batchUploadMutation.isPending) return;
    batchUploadMutation.mutate(queued);
  };

  const retryFailed = (localId?: string) => {
    if (batchUploadMutation.isPending) return;
    const failed = queue.filter(
      (q) =>
        q.status === "failed" &&
        (!localId || q.localId === localId) &&
        q.error?.retryable !== false,
    );
    if (failed.length === 0) return;
    batchUploadMutation.mutate(failed);
  };

  const pendingCount = queue.filter((q) => q.status === "queued").length;
  const activeCount = queue.filter(
    (q) =>
      q.status === "uploading" ||
      q.status === "retrying" ||
      q.status === "verifying",
  ).length;
  const isUploading = batchUploadMutation.isPending || activeCount > 0;

  return {
    queue,
    pendingCount,
    activeCount,
    isUploading,
    enqueueFiles,
    removeQueueItem,
    clearCompleted,
    startUpload,
    retryFailed,
  };
}
