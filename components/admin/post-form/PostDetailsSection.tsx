"use client";

import type { FieldErrors, UseFormRegister } from "react-hook-form";
import { CATEGORIES, type PostFormValues } from "./types";

interface PostDetailsSectionProps {
  register: UseFormRegister<PostFormValues>;
  errors: FieldErrors<PostFormValues>;
}

export default function PostDetailsSection({
  register,
  errors,
}: PostDetailsSectionProps) {
  return (
    <div className="p-5 rounded-2xl bg-[#121212] border border-[#222] space-y-4">
      <h2 className="text-sm font-semibold text-zinc-200 uppercase tracking-wider font-display">
        Post Details
      </h2>

      {/* Title */}
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-zinc-300">
          Title <span className="text-accent">*</span>
        </label>
        <input
          type="text"
          placeholder="e.g. Gorgeous Desi Model Vacation Photoshoot"
          {...register("title", {
            required: "Title is required",
            validate: (v) => v.trim().length > 0 || "Title cannot be empty",
          })}
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#181818] border border-[#2b2b2b] text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-accent transition-colors"
        />
        {errors.title && (
          <p className="text-xs text-rose-400">{errors.title.message}</p>
        )}
      </div>

      {/* Category Dropdown */}
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-zinc-300">
          Category <span className="text-accent">*</span>
        </label>
        <select
          {...register("category", { required: "Category is required" })}
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#181818] border border-[#2b2b2b] text-sm text-white focus:outline-none focus:border-accent transition-colors capitalize"
        >
          {CATEGORIES.map((cat) => (
            <option key={cat.slug} value={cat.slug}>
              {cat.name}
            </option>
          ))}
        </select>
        {errors.category && (
          <p className="text-xs text-rose-400">{errors.category.message}</p>
        )}
      </div>

      {/* Description */}
      <div className="space-y-1.5">
        <label className="text-xs font-medium text-zinc-300">
          Description (Optional)
        </label>
        <textarea
          rows={3}
          placeholder="Brief description or model details..."
          {...register("description")}
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#181818] border border-[#2b2b2b] text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-accent transition-colors resize-none"
        />
      </div>
    </div>
  );
}
