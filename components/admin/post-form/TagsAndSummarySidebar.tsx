"use client";

import { useState } from "react";
import Image from "next/image";
import type { UseFormSetValue } from "react-hook-form";
import { Tag, AlertCircle, X, Star } from "lucide-react";
import { getSafeImageUrl } from "@/lib/utils";
import type { PostFormValues } from "./types";

interface TagsAndSummarySidebarProps {
  tags: string[];
  setValue: UseFormSetValue<PostFormValues>;
  thumbnailUrl: string;
  activeImageCount: number;
  activeVideoCount: number;
}

export default function TagsAndSummarySidebar({
  tags,
  setValue,
  thumbnailUrl,
  activeImageCount,
  activeVideoCount,
}: TagsAndSummarySidebarProps) {
  const [tagInput, setTagInput] = useState("");
  const [tagError, setTagError] = useState<string | null>(null);

  const handleAddTag = () => {
    const trimmed = tagInput.trim().toLowerCase().replace(/^[#\s]+/, "");
    if (!trimmed) return;

    if (tags.length >= 7) {
      setTagError("Maximum 7 tags allowed!");
      return;
    }

    if (tags.includes(trimmed)) {
      setTagError("Tag already added");
      return;
    }

    setValue("tags", [...tags, trimmed], { shouldDirty: true });
    setTagInput("");
    setTagError(null);
  };

  const handleRemoveTag = (index: number) => {
    setValue(
      "tags",
      tags.filter((_, i) => i !== index),
      { shouldDirty: true }
    );
    setTagError(null);
  };

  return (
    <div className="space-y-6">
      {/* Tags Section (Max 7 Tags Enforced) */}
      <div className="p-5 rounded-2xl bg-[#121212] border border-[#222] space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Tag className="w-4 h-4 text-accent" />
            <h2 className="text-sm font-semibold text-zinc-200 uppercase tracking-wider font-display">
              Tags <span className="text-accent">*</span>
            </h2>
          </div>
          <span
            className={`text-xs font-mono px-2 py-0.5 rounded-full ${
              tags.length === 0 || tags.length >= 7
                ? "bg-rose-500/20 text-rose-400 border border-rose-500/30"
                : "bg-[#1f1f1f] text-zinc-400"
            }`}
          >
            {tags.length}/7 {tags.length === 0 ? "(min 1)" : "max"}
          </span>
        </div>

        <p className="text-xs text-zinc-400">
          Add 1 to 7 keywords (at least 1 tag is required). Press Enter or click Add.
        </p>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={tagInput}
            disabled={tags.length >= 7}
            onChange={(e) => {
              setTagInput(e.target.value);
              if (tagError) setTagError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                handleAddTag();
              }
            }}
            placeholder={tags.length >= 7 ? "Max 7 reached" : "Type a tag..."}
            className="flex-1 px-3 py-2 rounded-xl bg-[#181818] border border-[#2b2b2b] text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-accent disabled:opacity-40"
          />
          <button
            type="button"
            onClick={handleAddTag}
            disabled={tags.length >= 7 || !tagInput.trim()}
            className="px-3 py-2 bg-accent/20 hover:bg-accent/30 text-accent border border-accent/30 text-xs font-semibold rounded-xl transition-colors disabled:opacity-40 cursor-pointer"
          >
            + Add
          </button>
        </div>

        {tagError && (
          <p className="text-[11px] text-rose-400 flex items-center gap-1">
            <AlertCircle className="w-3 h-3" />
            <span>{tagError}</span>
          </p>
        )}

        {/* Tag Chips List */}
        <div className="flex flex-wrap gap-1.5 pt-2">
          {tags.map((tag, idx) => (
            <span
              key={idx}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-[#1e1e1e] text-zinc-300 border border-[#303030]"
            >
              #{tag}
              <button
                type="button"
                onClick={() => handleRemoveTag(idx)}
                className="text-zinc-500 hover:text-rose-400 transition-colors ml-0.5 cursor-pointer"
                title="Remove tag"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          {tags.length === 0 && (
            <span className="text-xs text-zinc-500 italic">
              No tags added yet.
            </span>
          )}
        </div>
      </div>

      {/* Ready-to-Publish Summary */}
      <div className="p-5 rounded-2xl bg-[#121212] border border-[#222] space-y-3 text-xs">
        <h2 className="text-sm font-semibold text-zinc-200 uppercase tracking-wider font-display">
          Attach Summary
        </h2>

        {thumbnailUrl && thumbnailUrl.startsWith("http") && (
          <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#171717] border border-amber-500/25">
            <div className="relative w-12 h-14 rounded-lg overflow-hidden bg-black border border-[#333] shrink-0">
              <Image
                src={getSafeImageUrl(thumbnailUrl, true)}
                alt="Selected post thumbnail"
                fill
                unoptimized
                referrerPolicy="no-referrer"
                className="object-cover"
              />
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-1 text-[11px] font-semibold text-amber-400">
                <Star className="w-3 h-3 fill-current" />
                <span>Post Thumbnail</span>
              </div>
              <p className="text-[10px] text-zinc-400 font-mono truncate">
                {thumbnailUrl}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setValue("thumbnailUrl", "", { shouldDirty: true })
              }
              className="p-1 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer shrink-0"
              title="Clear thumbnail"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="space-y-2 text-zinc-400">
          <div className="flex items-center justify-between py-1.5 border-b border-[#1d1d1d]">
            <span>Thumbnail</span>
            <span
              className={
                thumbnailUrl
                  ? "text-emerald-400 font-semibold"
                  : activeImageCount > 0
                  ? "text-zinc-300 font-medium"
                  : activeVideoCount > 0
                ? "text-emerald-400 font-medium"
                : "text-rose-400 font-medium"
              }
            >
              {thumbnailUrl
                ? "Selected"
                : activeImageCount > 0
                ? "Auto (1st Image)"
                : activeVideoCount > 0
                ? "Auto (Video)"
                : "Needs Image/Video"}
            </span>
          </div>
          <div className="flex items-center justify-between py-1.5 border-b border-[#1d1d1d]">
            <span>Gallery Photos</span>
            <span className="text-white font-mono">{activeImageCount}</span>
          </div>
          <div className="flex items-center justify-between py-1.5 border-b border-[#1d1d1d]">
            <span>Video Streams</span>
            <span className="text-white font-mono">{activeVideoCount}</span>
          </div>
          <div className="flex items-center justify-between py-1.5">
            <span>Tags</span>
            <span
              className={`font-mono ${
                tags.length === 0 ? "text-rose-400" : "text-white"
              }`}
            >
              {tags.length}/7 {tags.length === 0 ? "(min 1)" : ""}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
