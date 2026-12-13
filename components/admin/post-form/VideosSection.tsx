"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  useFieldArray,
  useWatch,
  type Control,
  type UseFormGetValues,
  type UseFormRegister,
} from "react-hook-form";
import {
  Film,
  Plus,
  FileVideo,
  UploadCloud,
  X,
  Trash2,
  Loader2,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  Database,
  RotateCw,
  AlertCircle,
} from "lucide-react";
import { deleteUploadedVideoAction } from "@/actions/auto-upload";
import { useVideoUpload } from "@/hooks/use-video-upload";
import { adminVideosQuery } from "@/lib/queries/admin";
import type { UploadedVideoItem } from "@/lib/db";
import { VIDEO_PROVIDERS, type PostFormValues } from "./types";

const VIDEOS_PER_PAGE = 5;

interface VideosSectionProps {
  control: Control<PostFormValues>;
  register: UseFormRegister<PostFormValues>;
  getValues: UseFormGetValues<PostFormValues>;
  currentTitle: string;
  onError: (msg: string | null) => void;
  onUploadingChange: (busy: boolean) => void;
}

export default function VideosSection({
  control,
  register,
  getValues,
  currentTitle,
  onError,
  onUploadingChange,
}: VideosSectionProps) {
  const queryClient = useQueryClient();
  const {
    fields: videoFields,
    append: appendVideo,
    remove: removeVideo,
  } = useFieldArray({ control, name: "videoLinks" });

  const watchedVideos = useWatch({ control, name: "videoLinks" }) || [];

  const { data: dbVideos = [], isLoading: loadingDbVideos } = useQuery({
    ...adminVideosQuery,
  });

  const videoInputRef = useRef<HTMLInputElement>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const handleAttachUploadedVideoToForm = useCallback(
    (vid: UploadedVideoItem) => {
      const existingUrls = new Set(
        getValues("videoLinks").map((v) => v.url.trim())
      );
      const existingCount = existingUrls.size;
      const newLinks: { label: string; url: string; provider: string }[] = [];

      if (
        vid.streamtape?.embedUrl &&
        !existingUrls.has(vid.streamtape.embedUrl)
      ) {
        newLinks.push({
          label: `Server ${existingCount + newLinks.length + 1}`,
          url: vid.streamtape.embedUrl,
          provider: "streamtape",
        });
      }
      if (vid.vidara?.embedUrl && !existingUrls.has(vid.vidara.embedUrl)) {
        newLinks.push({
          label: `Server ${existingCount + newLinks.length + 1}`,
          url: vid.vidara.embedUrl,
          provider: "vidara",
        });
      }

      if (newLinks.length > 0) {
        appendVideo(newLinks);
      }
    },
    [appendVideo, getValues]
  );

  const handleVideoComplete = useCallback(
    (savedVideo: UploadedVideoItem) => {
      handleAttachUploadedVideoToForm(savedVideo);
      setPage(1);
    },
    [handleAttachUploadedVideoToForm]
  );

  const {
    queue,
    pendingCount,
    isUploading: uploadingVideos,
    enqueueFiles,
    removeQueueItem,
    clearCompleted,
    startUpload,
    retryFailed,
  } = useVideoUpload({
    currentTitle,
    onVideoComplete: handleVideoComplete,
  });

  useEffect(() => {
    onUploadingChange(uploadingVideos);
  }, [uploadingVideos, onUploadingChange]);

  const totalPages = Math.max(1, Math.ceil(dbVideos.length / VIDEOS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const pageItems = dbVideos.slice(
    (safePage - 1) * VIDEOS_PER_PAGE,
    safePage * VIDEOS_PER_PAGE
  );

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleDeleteVideoFromHostsAndDb = async (vid: UploadedVideoItem) => {
    if (deletingId) return;
    onError(null);
    setDeletingId(vid.id);

    try {
      // Transaction order: deletes from Streamtape & Vidara first, then MongoDB
      const res = await deleteUploadedVideoAction(vid.id, true);
      if (!res.success) {
        onError(res.error || `Failed to delete video ${vid.title}`);
        return;
      }

      const urls = new Set(
        [
          vid.streamtape?.embedUrl,
          vid.streamtape?.watchUrl,
          vid.vidara?.embedUrl,
          vid.vidara?.watchUrl,
        ].filter(Boolean) as string[]
      );

      const currentLinks = getValues("videoLinks");
      for (let i = currentLinks.length - 1; i >= 0; i--) {
        if (urls.has(currentLinks[i].url.trim())) {
          removeVideo(i);
        }
      }

      queryClient.setQueryData<UploadedVideoItem[]>(
        adminVideosQuery.queryKey,
        (old = []) => old.filter((item) => item.id !== vid.id)
      );
      queryClient.invalidateQueries({ queryKey: adminVideosQuery.queryKey });
    } catch (err: any) {
      onError(err?.message || "Failed to delete uploaded video");
    } finally {
      setDeletingId(null);
    }
  };

  const handleSelectVideoFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    enqueueFiles(e.target.files);
    e.target.value = "";
  };

  const handleUploadVideos = () => {
    onError(null);
    startUpload();
  };

  const completedCount = queue.filter((q) => q.status === "complete").length;

  return (
    <div className="p-5 rounded-2xl bg-[#121212] border border-[#222] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Film className="w-4 h-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-zinc-200 uppercase tracking-wider font-display">
            Videos (Multiple Upload)
          </h2>
        </div>

        <button
          type="button"
          onClick={() =>
            appendVideo({
              label: `Server ${videoFields.length + 1}`,
              url: "",
              provider: "streamtape",
            })
          }
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Manual URL</span>
        </button>
      </div>

      <p className="text-xs text-zinc-400">
        Select one or multiple video files and upload to Streamtape &amp; Vidara.
        Saved videos stay listed below with copy, attach (+), and delete controls.
      </p>

      {/* Select Multiple Videos + Upload Button */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div
          role="button"
          tabIndex={0}
          onClick={() => !uploadingVideos && videoInputRef.current?.click()}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && !uploadingVideos) {
              e.preventDefault();
              videoInputRef.current?.click();
            }
          }}
          className="flex-1 min-w-0 flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#181818] border border-dashed border-[#333] hover:border-emerald-500/50 text-xs text-zinc-300 cursor-pointer transition-colors"
        >
          <span className="truncate flex items-center gap-2 min-w-0">
            <FileVideo className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="truncate">
              {pendingCount > 0
                ? `${pendingCount} video${pendingCount > 1 ? "s" : ""} ready`
                : "Select 1, 2, 3+ video files..."}
            </span>
          </span>
          <span className="px-2 py-0.5 rounded bg-[#242424] text-zinc-400 text-[10px] shrink-0">
            Select Videos
          </span>
          <input
            ref={videoInputRef}
            type="file"
            multiple
            accept="video/*,.mp4,.mkv,.webm,.mov,.avi"
            onChange={handleSelectVideoFiles}
            disabled={uploadingVideos}
            className="hidden"
          />
        </div>

        <button
          type="button"
          onClick={handleUploadVideos}
          disabled={pendingCount === 0 || uploadingVideos}
          className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 transition-colors cursor-pointer shrink-0"
        >
          {uploadingVideos ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Uploading...</span>
            </>
          ) : (
            <>
              <UploadCloud className="w-4 h-4" />
              <span>
                Upload Videos
                {pendingCount > 0 ? ` (${pendingCount})` : ""}
              </span>
            </>
          )}
        </button>
      </div>

      {/* Per-Video Upload Queue & Live Dual-Host Progress */}
      {queue.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span>Video Upload Queue ({queue.length})</span>
            {completedCount > 0 && !uploadingVideos && (
              <button
                type="button"
                onClick={clearCompleted}
                className="text-zinc-400 hover:text-white underline cursor-pointer"
              >
                Clear finished
              </button>
            )}
          </div>
          <div className="space-y-2">
            {queue.map((item) => (
              <div
                key={item.localId}
                className="p-3 rounded-xl bg-[#181818] border border-[#282828] space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    {item.status === "uploading" ||
                    item.status === "retrying" ||
                    item.status === "verifying" ? (
                      <Loader2 className="w-3.5 h-3.5 text-emerald-400 animate-spin shrink-0" />
                    ) : item.status === "complete" ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : item.status === "failed" ? (
                      <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    ) : (
                      <FileVideo className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    )}

                    <span className="text-zinc-200 truncate">
                      {item.file.name}
                    </span>
                    <span className="text-[10px] text-zinc-500 font-mono shrink-0">
                      {(item.file.size / (1024 * 1024)).toFixed(1)} MB
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                        item.status === "complete"
                          ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                          : item.status === "verifying"
                            ? "bg-amber-500/10 text-amber-300 border-amber-500/30"
                            : item.status === "failed"
                              ? "bg-rose-500/10 text-rose-400 border-rose-500/30"
                              : item.status === "uploading" ||
                                  item.status === "retrying"
                                ? "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                                : "bg-[#222] text-zinc-400 border-[#333]"
                      }`}
                    >
                      {item.status === "complete"
                        ? "Done"
                        : item.status === "verifying"
                          ? "Verifying"
                          : item.status === "retrying"
                            ? "Retrying"
                            : item.status === "uploading"
                              ? `${item.percent}%`
                              : item.status === "failed"
                                ? "Failed"
                                : "Queued"}
                    </span>

                    {item.status === "failed" &&
                      item.error?.retryable !== false &&
                      !uploadingVideos && (
                        <button
                          type="button"
                          onClick={() => retryFailed(item.localId)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#241318] hover:bg-rose-500/20 text-rose-300 border border-[#6b1d2b] text-[10px] cursor-pointer"
                          title="Retry upload (keeps already-uploaded host)"
                        >
                          <RotateCw className="w-2.5 h-2.5" />
                          <span>Retry</span>
                        </button>
                      )}

                    {(item.status === "queued" ||
                      item.status === "failed" ||
                      item.status === "complete") && (
                      <button
                        type="button"
                        onClick={() => removeQueueItem(item.localId)}
                        className="text-zinc-500 hover:text-rose-400 cursor-pointer shrink-0"
                        title="Remove from queue"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {(item.status === "uploading" ||
                  item.status === "retrying" ||
                  item.status === "verifying") && (
                  <div className="space-y-1.5">
                    <div className="w-full h-1.5 rounded-full bg-[#242424] overflow-hidden">
                      <div
                        className="h-full bg-emerald-500 transition-all duration-300"
                        style={{ width: `${item.percent}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-zinc-400">
                      {item.message || "Uploading..."}
                    </p>
                  </div>
                )}

                {item.status === "failed" && item.error?.message && (
                  <p className="text-[11px] text-rose-400">
                    {item.error.message}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Attached Video Streaming Links in Post Form */}
      {videoFields.length > 0 && (
        <div className="space-y-3 pt-1">
          <div className="text-[11px] font-mono text-zinc-400">
            Attached Video Streams ({videoFields.length})
          </div>
          {videoFields.map((field, index) => (
            <div
              key={field.id}
              className="p-3.5 rounded-xl bg-[#171717] border border-[#272727] space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-300">
                  Stream #{index + 1}
                </span>
                <button
                  type="button"
                  onClick={() => removeVideo(index)}
                  className="text-xs text-zinc-500 hover:text-rose-400 transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] text-zinc-400 font-medium">
                    Provider
                  </label>
                  <select
                    {...register(`videoLinks.${index}.provider` as const)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#121212] border border-[#2b2b2b] text-xs text-white capitalize focus:outline-none focus:border-emerald-400"
                  >
                    {VIDEO_PROVIDERS.map((prov) => (
                      <option key={prov} value={prov}>
                        {prov}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-zinc-400 font-medium">
                    Label
                  </label>
                  <input
                    type="text"
                    placeholder={`Server ${index + 1}`}
                    {...register(`videoLinks.${index}.label` as const)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#121212] border border-[#2b2b2b] text-xs text-white focus:outline-none focus:border-emerald-400"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] text-zinc-400 font-medium">
                    URL
                  </label>
                  <input
                    type="url"
                    placeholder="https://streamtape.com/e/..."
                    {...register(`videoLinks.${index}.url` as const)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#121212] border border-[#2b2b2b] text-xs text-white focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Uploaded Videos Library from Database (5 per page + Pagination) */}
      <div className="pt-3 border-t border-[#1e1e1e] space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-zinc-300">
          <Database className="w-3.5 h-3.5 text-emerald-400" />
          <span>Uploaded Videos ({dbVideos.length} in DB)</span>
        </div>

        {loadingDbVideos ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-16 rounded-xl bg-[#171717] border border-[#232323] animate-pulse"
              />
            ))}
          </div>
        ) : pageItems.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#161616] border border-[#222] text-center text-xs text-zinc-500">
            No uploaded videos saved in database yet.
          </div>
        ) : (
          <div className="space-y-2">
            {pageItems.map((vid) => {
              const primaryUrl =
                vid.streamtape?.embedUrl || vid.vidara?.embedUrl || "";
              const attachedUrls = new Set(
                watchedVideos.map((v) => v.url.trim())
              );
              const allStreamsAttached =
                (!vid.streamtape?.embedUrl ||
                  attachedUrls.has(vid.streamtape.embedUrl)) &&
                (!vid.vidara?.embedUrl ||
                  attachedUrls.has(vid.vidara.embedUrl));
              const isDeleting = deletingId === vid.id;

              return (
                <div
                  key={vid.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-xl bg-[#161616] border border-[#252525] hover:border-[#333] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center shrink-0">
                      <FileVideo className="w-4 h-4 text-emerald-400" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-xs font-medium text-zinc-200 truncate">
                        {vid.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono text-zinc-400">
                        {vid.streamtape?.embedUrl && (
                          <span className="truncate max-w-[230px]">
                            ST: {vid.streamtape.embedUrl}
                          </span>
                        )}
                        {vid.vidara?.embedUrl && (
                          <span className="truncate max-w-[230px]">
                            VD: {vid.vidara.embedUrl}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 3 Actions: Copy | Plus (Add Streams to Form) | Delete */}
                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                    {primaryUrl && (
                      <button
                        type="button"
                        onClick={() => handleCopy(primaryUrl, vid.id)}
                        className="p-2 rounded-lg bg-[#202020] hover:bg-[#2a2a2a] text-zinc-300 border border-[#2f2f2f] transition-colors cursor-pointer"
                        title="Copy embed URL"
                      >
                        {copiedId === vid.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleAttachUploadedVideoToForm(vid)}
                      disabled={allStreamsAttached}
                      className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                        allStreamsAttached
                          ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30 cursor-default"
                          : "bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border-emerald-500/30"
                      }`}
                      title={
                        allStreamsAttached
                          ? "Streams already attached to post"
                          : "Add video streams to post"
                      }
                    >
                      {allStreamsAttached ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Plus className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteVideoFromHostsAndDb(vid)}
                      disabled={Boolean(deletingId)}
                      className="p-2 rounded-lg bg-[#202020] hover:bg-rose-500/15 text-zinc-400 hover:text-rose-400 border border-[#2f2f2f] hover:border-rose-500/30 transition-colors cursor-pointer disabled:opacity-50"
                      title="Delete from Streamtape & Vidara, then database"
                    >
                      {isDeleting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-400" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination Controls (5 per page) */}
        {dbVideos.length > VIDEOS_PER_PAGE && (
          <div className="flex items-center justify-between pt-1 text-xs text-zinc-400">
            <span>
              Page {safePage} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage(Math.max(1, safePage - 1))}
                disabled={safePage <= 1}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1a1a1a] hover:bg-[#242424] border border-[#2b2b2b] text-zinc-300 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>
              <button
                type="button"
                onClick={() => setPage(Math.min(totalPages, safePage + 1))}
                disabled={safePage >= totalPages}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#1a1a1a] hover:bg-[#242424] border border-[#2b2b2b] text-zinc-300 disabled:opacity-40 cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
