"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  useFieldArray,
  useWatch,
  type Control,
  type UseFormGetValues,
  type UseFormRegister,
  type UseFormSetValue,
} from "react-hook-form";
import {
  Image as ImageIcon,
  Plus,
  UploadCloud,
  X,
  Trash2,
  Loader2,
  Copy,
  Check,
  Star,
  ChevronLeft,
  ChevronRight,
  Database,
  RotateCw,
  AlertCircle,
} from "lucide-react";
import { deleteUploadedImageAction } from "@/actions/image-upload";
import { useImageUpload } from "@/hooks/use-image-upload";
import { adminImagesQuery } from "@/lib/queries/admin";
import type { UploadedImageItem } from "@/lib/db";
import { getSafeImageUrl } from "@/lib/utils";
import type { PostFormValues } from "./types";

const IMAGES_PER_PAGE = 5;

interface GallerySectionProps {
  control: Control<PostFormValues>;
  register: UseFormRegister<PostFormValues>;
  setValue: UseFormSetValue<PostFormValues>;
  getValues: UseFormGetValues<PostFormValues>;
  thumbnailUrl: string;
  currentTitle: string;
  onError: (msg: string | null) => void;
  onUploadingChange: (busy: boolean) => void;
}

export default function GallerySection({
  control,
  register,
  setValue,
  getValues,
  thumbnailUrl,
  currentTitle,
  onError,
  onUploadingChange,
}: GallerySectionProps) {
  const queryClient = useQueryClient();
  const {
    fields: imageFields,
    append: appendImage,
    remove: removeImage,
  } = useFieldArray({ control, name: "imageLinks" });

  const watchedImages = useWatch({ control, name: "imageLinks" }) || [];

  const { data: dbImages = [], isLoading: loadingDbImages } = useQuery({
    ...adminImagesQuery,
  });

  const galleryInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const handleAddImageUrlToForm = useCallback(
    (url: string) => {
      const clean = url.trim();
      if (!clean) return;
      const existing = getValues("imageLinks").some(
        (item) => item.url.trim() === clean
      );
      if (!existing) {
        appendImage({ url: clean });
      }
    },
    [appendImage, getValues]
  );

  const handleUploadComplete = useCallback(
    (savedImage: UploadedImageItem) => {
      const url =
        savedImage.directUrl || savedImage.thumbnailUrl || savedImage.pageUrl;
      handleAddImageUrlToForm(url);
      setPage(1);
    },
    [handleAddImageUrlToForm]
  );

  const {
    queue,
    pendingCount,
    isUploading: uploadingGallery,
    enqueueFiles,
    removeQueueItem,
    clearCompleted,
    startUpload,
    retryFailed,
  } = useImageUpload({
    title: currentTitle,
    thumbnailSize: "500x500",
    onImageComplete: handleUploadComplete,
  });

  useEffect(() => {
    onUploadingChange(uploadingGallery);
  }, [uploadingGallery, onUploadingChange]);

  const totalPages = Math.max(1, Math.ceil(dbImages.length / IMAGES_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const pageItems = dbImages.slice(
    (safePage - 1) * IMAGES_PER_PAGE,
    safePage * IMAGES_PER_PAGE
  );

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleMakeThumbnail = (url: string) => {
    const clean = url.trim();
    if (!clean) return;
    setValue("thumbnailUrl", clean, { shouldDirty: true });
    onError(null);
  };

  const handleDeleteImageFromHostAndDb = async (img: UploadedImageItem) => {
    if (deletingId) return;
    onError(null);
    setDeletingId(img.id);

    try {
      const res = await deleteUploadedImageAction(img.id, true);
      if (!res.success) {
        onError(res.error || `Failed to delete image ${img.title}`);
        return;
      }

      const urls = new Set(
        [img.directUrl, img.thumbnailUrl, img.pageUrl].filter(Boolean)
      );

      // Clean up matching attached links in the form
      const currentLinks = getValues("imageLinks");
      for (let i = currentLinks.length - 1; i >= 0; i--) {
        if (urls.has(currentLinks[i].url.trim())) {
          removeImage(i);
        }
      }

      if (thumbnailUrl && urls.has(thumbnailUrl.trim())) {
        setValue("thumbnailUrl", "", { shouldDirty: true });
      }

      queryClient.setQueryData<UploadedImageItem[]>(
        adminImagesQuery.queryKey,
        (old = []) => old.filter((item) => item.id !== img.id)
      );
      queryClient.invalidateQueries({ queryKey: adminImagesQuery.queryKey });
    } catch (err: any) {
      onError(err?.message || "Failed to delete uploaded image");
    } finally {
      setDeletingId(null);
    }
  };

  const handleSelectGalleryFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    enqueueFiles(e.target.files);
    e.target.value = "";
  };

  const handleUploadGalleryImages = () => {
    onError(null);
    startUpload();
  };

  const completedCount = queue.filter((q) => q.status === "complete").length;

  return (
    <div className="p-5 rounded-2xl bg-[#121212] border border-[#222] space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ImageIcon className="w-4 h-4 text-blue-400" />
          <h2 className="text-sm font-semibold text-zinc-200 uppercase tracking-wider font-display">
            Gallery Images (Multiple)
          </h2>
        </div>

        <button
          type="button"
          onClick={() => appendImage({ url: "" })}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-blue-400 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/20 transition-colors cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Paste Image URL</span>
        </button>
      </div>

      {/* Select Multiple Images + Upload Button */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div
          role="button"
          tabIndex={0}
          onClick={() => !uploadingGallery && galleryInputRef.current?.click()}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === " ") && !uploadingGallery) {
              e.preventDefault();
              galleryInputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            if (!uploadingGallery) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (!uploadingGallery) enqueueFiles(e.dataTransfer.files);
          }}
          className={`flex-1 min-w-0 flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#181818] border border-dashed text-xs text-zinc-300 cursor-pointer transition-colors ${
            isDragging
              ? "border-blue-400 bg-blue-500/10"
              : "border-[#333] hover:border-blue-500/50"
          }`}
        >
          <span className="truncate">
            {pendingCount > 0
              ? `${pendingCount} image${pendingCount > 1 ? "s" : ""} ready (click/drop to add more)`
              : "Select or drop multiple gallery images..."}
          </span>
          <span className="px-2 py-0.5 rounded bg-[#242424] text-zinc-400 text-[10px] shrink-0">
            Select Files
          </span>
          <input
            ref={galleryInputRef}
            type="file"
            multiple
            accept="image/*"
            onChange={handleSelectGalleryFiles}
            disabled={uploadingGallery}
            className="hidden"
          />
        </div>

        <button
          type="button"
          onClick={handleUploadGalleryImages}
          disabled={pendingCount === 0 || uploadingGallery}
          className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-40 transition-colors cursor-pointer shrink-0"
        >
          {uploadingGallery ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Uploading...</span>
            </>
          ) : (
            <>
              <UploadCloud className="w-4 h-4" />
              <span>
                Upload Images
                {pendingCount > 0 ? ` (${pendingCount})` : ""}
              </span>
            </>
          )}
        </button>
      </div>

      {/* Per-File Upload Status List (Complete / Verifying / Failed + Retry) */}
      {queue.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] text-zinc-400">
            <span>Upload Queue ({queue.length})</span>
            {completedCount > 0 && !uploadingGallery && (
              <button
                type="button"
                onClick={clearCompleted}
                className="text-zinc-400 hover:text-white underline cursor-pointer"
              >
                Clear finished
              </button>
            )}
          </div>
          <div className="space-y-1.5">
            {queue.map((item) => (
              <div
                key={item.localId}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#181818] border border-[#262626] text-xs"
              >
                <div className="min-w-0 flex items-center gap-2 flex-1">
                  {item.status === "uploading" ||
                  item.status === "retrying" ||
                  item.status === "verifying" ? (
                    <Loader2 className="w-3.5 h-3.5 text-blue-400 animate-spin shrink-0" />
                  ) : item.status === "complete" ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  ) : item.status === "failed" ? (
                    <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  ) : (
                    <ImageIcon className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                  )}

                  <span className="truncate text-zinc-200">{item.file.name}</span>

                  {item.status === "failed" && item.error?.message && (
                    <span className="text-[11px] text-rose-400 truncate">
                      · {item.error.message}
                    </span>
                  )}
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
                              ? "bg-blue-500/10 text-blue-300 border-blue-500/30"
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
                            ? "Uploading"
                            : item.status === "failed"
                              ? "Failed"
                              : "Queued"}
                  </span>

                  {item.status === "failed" &&
                    item.error?.retryable !== false &&
                    !uploadingGallery && (
                      <button
                        type="button"
                        onClick={() => retryFailed(item.localId)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#241318] hover:bg-rose-500/20 text-rose-300 border border-[#6b1d2b] text-[10px] cursor-pointer"
                        title="Retry failed upload"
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
                      className="text-zinc-500 hover:text-rose-400 cursor-pointer"
                      title="Remove from queue"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Attached Image Links in Post Form */}
      {imageFields.length > 0 && (
        <div className="space-y-2.5 pt-1">
          <div className="text-[11px] font-mono text-zinc-400">
            Attached Gallery Images ({imageFields.length})
          </div>
          {imageFields.map((field, index) => {
            const currentUrl = watchedImages[index]?.url || "";
            const isThumbnail =
              Boolean(thumbnailUrl) &&
              Boolean(currentUrl) &&
              thumbnailUrl.trim() === currentUrl.trim();
            return (
              <div
                key={field.id}
                className="flex items-center gap-2 p-2.5 rounded-xl bg-[#171717] border border-[#272727]"
              >
                {currentUrl && currentUrl.startsWith("http") ? (
                  <div className="relative w-10 h-10 rounded-lg overflow-hidden bg-black border border-[#333] shrink-0">
                    <Image
                      src={getSafeImageUrl(currentUrl, true)}
                      alt={`Gallery ${index + 1}`}
                      fill
                      unoptimized
                      referrerPolicy="no-referrer"
                      className="object-cover"
                    />
                  </div>
                ) : (
                  <span className="text-[10px] font-mono px-2 py-1 rounded bg-[#202020] text-zinc-400 shrink-0">
                    #{index + 1}
                  </span>
                )}

                <input
                  type="url"
                  placeholder="https://example.com/image.jpg"
                  {...register(`imageLinks.${index}.url` as const)}
                  className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#121212] border border-[#2b2b2b] text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-blue-400"
                />

                {currentUrl.trim() && (
                  <button
                    type="button"
                    onClick={() => handleMakeThumbnail(currentUrl)}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer shrink-0 ${
                      isThumbnail
                        ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                        : "bg-[#202020] text-zinc-300 hover:text-amber-300 border border-[#2e2e2e]"
                    }`}
                    title="Set as post thumbnail"
                  >
                    <Star
                      className={`w-3 h-3 ${isThumbnail ? "fill-current" : ""}`}
                    />
                    <span className="hidden sm:inline">
                      {isThumbnail ? "Thumbnail" : "Make Thumbnail"}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => removeImage(index)}
                  className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
                  title="Remove from form"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Uploaded Images Library from Database (5 per page + Pagination) */}
      <div className="pt-3 border-t border-[#1e1e1e] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-300">
            <Database className="w-3.5 h-3.5 text-blue-400" />
            <span>Uploaded Images ({dbImages.length} in DB)</span>
          </div>
          {!thumbnailUrl && (
            <span className="text-[11px] text-zinc-500">
              Optional: pick a custom thumbnail below (defaults to 1st image or video)
            </span>
          )}
        </div>

        {loadingDbImages ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-14 rounded-xl bg-[#171717] border border-[#232323] animate-pulse"
              />
            ))}
          </div>
        ) : pageItems.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#161616] border border-[#222] text-center text-xs text-zinc-500">
            No uploaded images saved in database yet.
          </div>
        ) : (
          <div className="space-y-2">
            {pageItems.map((img) => {
              const linkUrl = img.directUrl || img.thumbnailUrl || img.pageUrl;
              const isAttached = watchedImages.some(
                (item) => item.url.trim() === linkUrl
              );
              const isThumbnail =
                Boolean(thumbnailUrl) &&
                (thumbnailUrl.trim() === linkUrl ||
                  thumbnailUrl.trim() === img.thumbnailUrl);
              const isDeleting = deletingId === img.id;

              return (
                <div
                  key={img.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-2.5 rounded-xl bg-[#161616] border border-[#252525] hover:border-[#333] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="relative w-11 h-11 rounded-lg overflow-hidden bg-black border border-[#303030] shrink-0">
                      <Image
                        src={getSafeImageUrl(
                          img.thumbnailUrl || img.directUrl || img.pageUrl,
                          true
                        )}
                        alt={img.title}
                        fill
                        unoptimized
                        referrerPolicy="no-referrer"
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-xs font-medium text-zinc-200 truncate">
                        {img.title}
                      </p>
                      <p className="text-[11px] font-mono text-zinc-400 truncate">
                        {linkUrl}
                      </p>
                    </div>
                  </div>

                  {/* 4 Actions: Copy | Plus (Add to Form) | Make Thumbnail | Delete */}
                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => handleCopy(linkUrl, img.id)}
                      className="p-2 rounded-lg bg-[#202020] hover:bg-[#2a2a2a] text-zinc-300 border border-[#2f2f2f] transition-colors cursor-pointer"
                      title="Copy direct image link"
                    >
                      {copiedId === img.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleAddImageUrlToForm(linkUrl)}
                      disabled={isAttached}
                      className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                        isAttached
                          ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30 cursor-default"
                          : "bg-blue-500/15 hover:bg-blue-500/25 text-blue-400 border-blue-500/30"
                      }`}
                      title={
                        isAttached
                          ? "Already added to post"
                          : "Add link to post gallery"
                      }
                    >
                      {isAttached ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Plus className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleMakeThumbnail(linkUrl)}
                      className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                        isThumbnail
                          ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                          : "bg-[#202020] hover:bg-amber-500/15 text-zinc-300 hover:text-amber-300 border-[#2f2f2f]"
                      }`}
                      title="Make this image the post thumbnail"
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${
                          isThumbnail ? "fill-current" : ""
                        }`}
                      />
                      <span>{isThumbnail ? "Thumbnail" : "Make Thumbnail"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeleteImageFromHostAndDb(img)}
                      disabled={Boolean(deletingId)}
                      className="p-2 rounded-lg bg-[#202020] hover:bg-rose-500/15 text-zinc-400 hover:text-rose-400 border border-[#2f2f2f] hover:border-rose-500/30 transition-colors cursor-pointer disabled:opacity-50"
                      title="Delete from ImageTwist & database"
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
        {dbImages.length > IMAGES_PER_PAGE && (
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
