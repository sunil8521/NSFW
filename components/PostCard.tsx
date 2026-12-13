import Link from "next/link";
import Image from "next/image";
import type { Post } from "@/types/post";
import { formatViews, formatDate, getSafeImageUrl, isOptimizedImageUrl } from "@/lib/utils";
import { Eye, Images, Play, PlayCircle, UserCircle, Calendar } from "lucide-react";
import SaveButton from "@/components/SaveButton";

export default function PostCard({ post }: { post: Post }) {
  const hasVideo = post.stats.videoCount > 0 || (post.videoLinks?.length ?? 0) > 0;
  const cardThumb = post.thumbnailUrl?.trim() || post.images?.[0]?.trim() || "";
  const resolvedThumb = cardThumb ? getSafeImageUrl(cardThumb, true) : "";
  const firstVideoUrl = post.videoLinks?.[0]?.url?.trim() || "";
  const isDirectVideo = /\.(mp4|webm|mov)(\?|$)/i.test(firstVideoUrl);
  const visibleTags = post.tags.slice(0, 3);
  const remainingTags = Math.max(0, post.tags.length - 3);

  return (
    <Link
      href={`/post/${post.id}`}
      className="group flex flex-col h-full rounded-2xl overflow-hidden bg-[#141414] border border-[#262626] hover:border-[#363636] hover:bg-[#181818] transition-all duration-200"
    >
      {/* Thumbnail (explicit thumbnail -> 1st image -> video preview fallback) */}
      <div className="relative aspect-[3/4] w-full shrink-0 overflow-hidden bg-black">
        {resolvedThumb ? (
          <Image
            src={resolvedThumb}
            alt={post.title}
            fill
            unoptimized={!isOptimizedImageUrl(resolvedThumb)}
            referrerPolicy="no-referrer"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
          />
        ) : isDirectVideo ? (
          <video
            src={firstVideoUrl}
            muted
            playsInline
            preload="metadata"
            className="w-full h-full object-cover"
          />
        ) : firstVideoUrl ? (
          <iframe
            src={firstVideoUrl}
            title={post.title}
            loading="lazy"
            tabIndex={-1}
            className="w-full h-full border-0 pointer-events-none scale-105"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#191919] via-[#130d10] to-black flex items-center justify-center" />
        )}

        {/* Top & bottom subtle gradient for overlay legibility */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/30 pointer-events-none" />

        {/* Top-left: Save heart button + View count pill */}
        <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-2">
          <SaveButton postId={post.id} variant="icon" />

          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-black/60 backdrop-blur-sm border border-white/15 text-[11px] font-semibold text-white leading-none">
            <Eye className="w-3.5 h-3.5 text-white/90 shrink-0" />
            <span>{formatViews(post.stats.views)}</span>
          </div>
        </div>

        {/* Center Play outline triangle for video posts */}
        {hasVideo && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <Play
              className="w-10 h-10 text-white/95 drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)] transition-transform duration-200 group-hover:scale-110"
              strokeWidth={1.75}
            />
          </div>
        )}

        {/* Bottom-right: Crimson Media count pill */}
        {(post.stats.photoCount > 0 || post.stats.videoCount > 0) && (
          <div className="absolute bottom-2.5 right-2.5 z-10 flex items-center gap-2.5 px-2.5 py-1 rounded-full bg-[#d9264b] text-[11px] font-semibold text-white shadow-md leading-none">
            {post.stats.photoCount > 0 && (
              <span className="flex items-center gap-1">
                <Images className="w-3.5 h-3.5 shrink-0" />
                <span>{post.stats.photoCount}</span>
              </span>
            )}
            {post.stats.videoCount > 0 && (
              <span className="flex items-center gap-1">
                <PlayCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{post.stats.videoCount}</span>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Info Section */}
      <div className="p-3 flex flex-col flex-1 justify-between gap-2.5">
        <div className="space-y-1.5 min-w-0">
          {/* Single-line crisp title */}
          <h3 className="text-[13px] sm:text-sm font-bold text-white truncate group-hover:text-accent transition-colors font-display">
            {post.title}
          </h3>

          {/* Uploader & Date */}
          <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 min-w-0">
            <span className="flex items-center gap-1 min-w-0 truncate">
              <UserCircle className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span className="truncate">{post.uploader}</span>
            </span>
            <span className="text-zinc-600 shrink-0">•</span>
            <span className="flex items-center gap-1 shrink-0">
              <Calendar className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span>{formatDate(post.uploadDate)}</span>
            </span>
          </div>
        </div>

        {/* Scrollable Tags (no visible scrollbar): 3 tags + "+N" pill */}
        <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pt-0.5">
          {visibleTags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#1a1a1a] text-zinc-300 border border-[#2c2c2c] whitespace-nowrap shrink-0 leading-none"
            >
              <span className="text-zinc-400 mr-1">#</span>
              {tag}
            </span>
          ))}
          {remainingTags > 0 && (
            <span className="inline-flex items-center justify-center px-2 py-1 rounded-full text-[11px] font-semibold bg-[#241215] text-[#f43f5e] border border-[#6b1d2b] whitespace-nowrap shrink-0 leading-none">
              +{remainingTags}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
