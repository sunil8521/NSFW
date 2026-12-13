"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Play,
  LayoutGrid,
  X,
  ZoomIn,
} from "lucide-react";
import type { VideoLink } from "@/types/post";
import { getSafeImageUrl, isOptimizedImageUrl } from "@/lib/utils";

const VideoPlayer = dynamic(() => import("./VideoPlayer"), {
  ssr: false,
  loading: () => (
    <div className="w-full aspect-video rounded-2xl bg-[#141414] border border-[#262626] animate-pulse" />
  ),
});

type MediaItem =
  | { type: "image"; src: string }
  | { type: "video"; poster: string; videoLinks: VideoLink[] };

interface PostMediaViewerProps {
  postId: string;
  title: string;
  thumbnailUrl: string;
  images: string[];
  videoLinks: VideoLink[];
}

export default function PostMediaViewer({
  postId,
  title,
  thumbnailUrl,
  images,
  videoLinks,
}: PostMediaViewerProps) {
  const posterFallback = thumbnailUrl?.trim() || images?.[0]?.trim() || "";
  const mediaItems: MediaItem[] = [
    ...(images || []).map((src): MediaItem => ({ type: "image", src })),
    ...(videoLinks && videoLinks.length > 0
      ? [{ type: "video" as const, poster: posterFallback, videoLinks }]
      : []),
  ];

  // Auto-open player directly when a post has video(s) and no images
  const [activeIndex, setActiveIndex] = useState<number | null>(() =>
    (images?.length ?? 0) === 0 && (videoLinks?.length ?? 0) > 0 ? 0 : null
  );

  const hasMultiple = mediaItems.length > 1;

  const goPrev = useCallback(() => {
    setActiveIndex((prev) => {
      if (prev === null) return null;
      return (prev - 1 + mediaItems.length) % mediaItems.length;
    });
  }, [mediaItems.length]);

  const goNext = useCallback(() => {
    setActiveIndex((prev) => {
      if (prev === null) return null;
      return (prev + 1) % mediaItems.length;
    });
  }, [mediaItems.length]);

  useEffect(() => {
    if (activeIndex === null) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === "ArrowLeft" && hasMultiple) {
        e.preventDefault();
        goPrev();
      } else if (e.key === "ArrowRight" && hasMultiple) {
        e.preventDefault();
        goNext();
      } else if (e.key === "Escape") {
        e.preventDefault();
        setActiveIndex(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeIndex, hasMultiple, goPrev, goNext]);

  if (mediaItems.length === 0) return null;

  const activeItem = activeIndex !== null ? mediaItems[activeIndex] : null;

  return (
    <div className="space-y-4">
      <AnimatePresence mode="wait">
        {activeIndex === null || !activeItem ? (
          /* ── VIEW 1: SQUARE MEDIA GRID ── */
          <motion.div
            key="media-grid"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 sm:gap-3"
          >
            {mediaItems.map((item, idx) => {
              if (item.type === "video") {
                return (
                  <button
                    key={`video-${idx}`}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className="group relative aspect-square rounded-xl sm:rounded-2xl overflow-hidden bg-black border border-[#262626] hover:border-rose-500/60 transition-all cursor-pointer shadow-md"
                    aria-label="Play video"
                  >
                    {item.poster && (
                      <Image
                        src={getSafeImageUrl(item.poster, true)}
                        alt={`${title} video`}
                        fill
                        unoptimized={!isOptimizedImageUrl(getSafeImageUrl(item.poster, true))}
                        referrerPolicy="no-referrer"
                        className="object-cover opacity-55 transition-transform duration-300 group-hover:scale-105 group-hover:opacity-70"
                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 20vw"
                      />
                    )}
                    <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                      <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-black/55 backdrop-blur-xs border border-white/30 flex items-center justify-center text-white group-hover:bg-rose-500/30 group-hover:border-rose-500/70 group-hover:scale-110 transition-all">
                        <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-white ml-0.5" />
                      </div>
                    </div>
                  </button>
                );
              }

              return (
                <button
                  key={`image-${idx}`}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  className="group relative aspect-square rounded-xl sm:rounded-2xl overflow-hidden bg-[#141414] border border-[#262626] hover:border-rose-500/60 transition-all cursor-pointer shadow-md"
                  aria-label={`View photo ${idx + 1}`}
                >
                  <Image
                    src={getSafeImageUrl(item.src, true)}
                    alt={`${title} photo ${idx + 1}`}
                    fill
                    unoptimized={!isOptimizedImageUrl(getSafeImageUrl(item.src, true))}
                    referrerPolicy="no-referrer"
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 20vw"
                  />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/35 transition-colors flex items-center justify-center">
                    <ZoomIn className="w-5 h-5 sm:w-6 sm:h-6 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow" />
                  </div>
                </button>
              );
            })}
          </motion.div>
        ) : (
          /* ── VIEW 2: FULL-WIDTH MEDIA STAGE WITH CLEAN NON-OVERLAPPING CONTROLS ── */
          <motion.div
            key="media-viewer"
            initial={{ opacity: 0, scale: 0.99 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.99 }}
            transition={{ duration: 0.2 }}
            className="rounded-2xl bg-[#111111] border border-[#262626] p-2.5 sm:p-4 space-y-2.5 sm:space-y-3 shadow-2xl"
          >
            {/* Compact Responsive Viewer Bar: [<] [1 / 5] [>]  ...  [All Media] [X] */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {hasMultiple && (
                  <button
                    type="button"
                    onClick={goPrev}
                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#1a1a1a] hover:bg-[#241318] border border-[#2e2e2e] hover:border-rose-500/60 text-zinc-200 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                    aria-label="Previous media"
                    title="Previous (Left Arrow)"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                )}

                <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-[#1a1114] border border-[#6b1d2b] text-rose-300 text-[11px] sm:text-xs font-semibold font-mono leading-none">
                  {activeIndex + 1} / {mediaItems.length}
                </span>

                {hasMultiple && (
                  <button
                    type="button"
                    onClick={goNext}
                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#1a1a1a] hover:bg-[#241318] border border-[#2e2e2e] hover:border-rose-500/60 text-zinc-200 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                    aria-label="Next media"
                    title="Next (Right Arrow)"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveIndex(null)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl bg-[#1a1114] hover:bg-[#241318] border border-[#6b1d2b] hover:border-rose-500/60 text-[11px] sm:text-xs font-semibold text-white transition-colors cursor-pointer"
                >
                  <LayoutGrid className="w-3.5 h-3.5 text-rose-400" />
                  <span>All Media</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveIndex(null)}
                  className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-[#1a1a1a] hover:bg-[#242424] border border-[#2e2e2e] text-zinc-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                  aria-label="Close viewer"
                  title="Close viewer (Esc)"
                >
                  <X className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
              </div>
            </div>

            {/* Stage Content: Images get side arrows on sm+; Videos stay 100% unobstructed */}
            <div className="relative w-full">
              {activeItem.type === "image" ? (
                <div className="relative w-full h-[50vh] sm:h-[62vh] min-h-[260px] max-h-[700px] rounded-xl overflow-hidden bg-black border border-[#222]">
                  {hasMultiple && (
                    <button
                      type="button"
                      onClick={goPrev}
                      className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-30 w-9 h-9 rounded-full bg-black/75 hover:bg-[#241318] border border-white/15 hover:border-rose-500/60 text-white items-center justify-center shadow-lg transition-all cursor-pointer"
                      aria-label="Previous photo"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                  )}

                  <Image
                    key={activeItem.src}
                    src={getSafeImageUrl(activeItem.src, false)}
                    alt={`${title} photo ${activeIndex + 1}`}
                    fill
                    unoptimized={!isOptimizedImageUrl(getSafeImageUrl(activeItem.src, false))}
                    referrerPolicy="no-referrer"
                    className="object-contain"
                    sizes="(max-width: 1024px) 100vw, 75vw"
                    priority
                  />

                  {hasMultiple && (
                    <button
                      type="button"
                      onClick={goNext}
                      className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-30 w-9 h-9 rounded-full bg-black/75 hover:bg-[#241318] border border-white/15 hover:border-rose-500/60 text-white items-center justify-center shadow-lg transition-all cursor-pointer"
                      aria-label="Next photo"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  )}
                </div>
              ) : (
                <div className="w-full">
                  <VideoPlayer
                    postId={postId}
                    videoLinks={activeItem.videoLinks}
                    title={title}
                    poster={activeItem.poster}
                    autoStart
                  />
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
