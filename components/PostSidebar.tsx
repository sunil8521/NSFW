"use client";

import { useState } from "react";
import type { Post } from "@/types/post";
import { formatViews, formatDate } from "@/lib/utils";
import {
  Play,
  Images,
  Eye,
  UserCircle,
  Share2,
  Flag,
  Code,
  Check,
} from "lucide-react";
import { TagPill } from "./TagPill";
import SaveButton from "./SaveButton";
import LikeButton from "./LikeButton";

export default function PostSidebar({ post }: { post: Post }) {
  const [copiedType, setCopiedType] = useState<"share" | "embed" | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2500);
  };

  const handleShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: post.title,
          url,
        });
        return;
      } catch {
        // User cancelled or share failed, fallback to clipboard
      }
    }

    if (typeof navigator !== "undefined" && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(url);
        setCopiedType("share");
        showToast("Link copied to clipboard!");
        setTimeout(() => setCopiedType(null), 2000);
      } catch {
        showToast("Failed to copy link");
      }
    }
  };

  const handleCopyEmbed = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    const embedCode = `<iframe src="${url}" width="640" height="360" frameborder="0" allowfullscreen></iframe>`;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(embedCode);
        setCopiedType("embed");
        showToast("Embed code copied!");
        setTimeout(() => setCopiedType(null), 2000);
      } catch {
        showToast("Failed to copy embed code");
      }
    }
  };

  const handleReport = () => {
    showToast("Report submitted for review");
  };

  return (
    <div className="space-y-3 lg:sticky lg:top-20 relative">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="absolute -top-10 left-1/2 -translate-x-1/2 px-3.5 py-1.5 bg-zinc-900 border border-zinc-700 text-white text-xs font-medium rounded-full shadow-xl whitespace-nowrap z-30 animate-in fade-in slide-in-from-bottom-2 duration-200">
          {toastMessage}
        </div>
      )}

      {/* Top Info Card: Title, Tags, Stats, Uploader */}
      <div className="rounded-2xl bg-[#141414] border border-[#242424] p-4 sm:p-5 space-y-4 shadow-xl">
        {/* Title */}
        <h1 className="text-base sm:text-lg font-bold text-white leading-snug tracking-tight font-display">
          {post.title}
        </h1>

        {/* Tags directly below title */}
        {post.tags && post.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {post.tags.map((tag) => (
              <TagPill key={tag} tag={tag} />
            ))}
          </div>
        )}

        {/* Divider */}
        <div className="h-px bg-[#242424]" />

        {/* Stats & Uploader */}
        <div className="space-y-2.5 text-xs text-zinc-400">
          {/* Media counts + Views */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            {post.stats.videoCount > 0 && (
              <span className="flex items-center gap-1.5">
                <Play className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                <strong className="text-white font-semibold">
                  {post.stats.videoCount}
                </strong>
                <span>{post.stats.videoCount === 1 ? "Video" : "Videos"}</span>
              </span>
            )}
            {post.stats.photoCount > 0 && (
              <span className="flex items-center gap-1.5">
                <Images className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                <strong className="text-white font-semibold">
                  {post.stats.photoCount}
                </strong>
                <span>{post.stats.photoCount === 1 ? "Photo" : "Photos"}</span>
              </span>
            )}
            {(post.stats.videoCount > 0 || post.stats.photoCount > 0) && (
              <span className="text-zinc-700">|</span>
            )}
            <span className="flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <strong className="text-white font-semibold">
                {formatViews(post.stats.views)}
              </strong>
              <span>Views</span>
            </span>
          </div>

          {/* Uploader line */}
          <div className="flex items-center gap-2 min-w-0">
            <UserCircle className="w-4 h-4 text-zinc-400 shrink-0" />
            <p className="truncate">
              <span>Uploaded {formatDate(post.uploadDate)} by </span>
              <span className="font-semibold text-rose-400">
                {post.uploader || "Admin"}
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Action Bar Card: Like Pill + Save + Share + Report + Embed */}
      <div className="rounded-2xl bg-[#141414] border border-[#242424] p-2.5 sm:p-3 flex items-center gap-1.5 shadow-xl">
        <div className="flex-1 min-w-0">
          <LikeButton postId={post.id} initialLikes={post.stats.likes} />
        </div>

        <SaveButton postId={post.id} variant="compact" />

        <button
          type="button"
          onClick={handleShare}
          className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-[#1b1b1b] hover:bg-[#242424] text-zinc-300 hover:text-white border border-[#2c2c2c] flex items-center justify-center transition-colors cursor-pointer"
          aria-label="Share"
          title="Share post"
        >
          {copiedType === "share" ? (
            <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" />
          ) : (
            <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          )}
        </button>

        <button
          type="button"
          onClick={handleReport}
          className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-[#1b1b1b] hover:bg-[#242424] text-zinc-300 hover:text-rose-400 border border-[#2c2c2c] flex items-center justify-center transition-colors cursor-pointer"
          aria-label="Report"
          title="Report content"
        >
          <Flag className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </button>

        <button
          type="button"
          onClick={handleCopyEmbed}
          className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-[#1b1b1b] hover:bg-[#242424] text-zinc-300 hover:text-white border border-[#2c2c2c] flex items-center justify-center transition-colors cursor-pointer"
          aria-label="Copy Embed Code"
          title="Copy embed code"
        >
          {copiedType === "embed" ? (
            <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400" />
          ) : (
            <Code className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          )}
        </button>
      </div>
    </div>
  );
}
