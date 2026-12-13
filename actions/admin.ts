"use server";

import { revalidatePath, updateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { dbService } from "@/lib/db";
import { resolveVideoThumbnailUrl } from "@/lib/video-thumbnail";
import type { VideoLink } from "@/types/post";

export interface AdminPostInput {
  title: string;
  category: string;
  tags: string[];
  thumbnailUrl?: string;
  imageLinks: string[];
  videoLinks: {
    label: string;
    url: string;
    provider: string;
  }[];
  description?: string;
  uploader?: string;
  uploadDate?: string;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 50);
}

// ─── ADMIN DATA FETCHING ACTIONS (FOR TANSTACK QUERY) ─────────
export async function getAdminStatsAction() {
  await requireAdmin();
  return dbService.getAdminStats();
}

export async function getAdminPostsAction() {
  await requireAdmin();
  return dbService.getAllPosts();
}

export async function getAdminVideosAction() {
  await requireAdmin();
  return dbService.getUploadedVideos();
}

export async function getAdminImagesAction() {
  await requireAdmin();
  return dbService.getUploadedImages();
}

async function validateAndNormalizePostInput(input: AdminPostInput) {
  const title = input.title?.trim();
  if (!title) {
    throw new Error("Title is required");
  }

  const category = input.category?.trim();
  if (!category) {
    throw new Error("Category is required");
  }

  const validTags = (input.tags || [])
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
  if (validTags.length === 0) {
    throw new Error("At least 1 tag is required");
  }
  if (validTags.length > 7) {
    throw new Error("Maximum 7 tags are allowed");
  }

  const rawImages = (input.imageLinks || [])
    .map((url) => url.trim())
    .filter((url) => url.length > 0);
  const validVideoLinks: VideoLink[] = (input.videoLinks || [])
    .filter((v) => v.url && v.url.trim().length > 0)
    .map((v, i) => ({
      label: v.label?.trim() || `Server ${i + 1}`,
      url: v.url.trim(),
      provider: v.provider?.trim() || "streamtape",
    }));

  if (rawImages.length === 0 && validVideoLinks.length === 0) {
    throw new Error("Please provide at least one image or video");
  }

  // Thumbnail priority: explicit user choice -> 1st gallery image -> video host splash frame
  const explicitThumbnail = input.thumbnailUrl?.trim() || "";
  let thumbnailUrl = explicitThumbnail || rawImages[0] || "";
  if (!thumbnailUrl && validVideoLinks.length > 0) {
    thumbnailUrl = await resolveVideoThumbnailUrl(validVideoLinks);
  }

  return {
    title,
    slug: slugify(title),
    description: input.description?.trim() || "",
    category,
    tags: validTags,
    thumbnailUrl,
    images: rawImages,
    videoLinks: validVideoLinks,
  };
}

// ─── ADMIN MUTATIONS ──────────────────────────────────────────
export async function createPostAction(input: AdminPostInput) {
  const session = await requireAdmin();
  const normalized = await validateAndNormalizePostInput(input);

  // Auto defaults strictly from authenticated admin session & server timestamp
  const uploader =
    session.user.name ||
    session.user.email.split("@")[0];
  const uploadDate = new Date().toISOString();

  const created = await dbService.createPost({
    ...normalized,
    uploader,
    uploaderUser: session.user.id,
    uploadDate,
    stats: {
      views: 0,
      likes: 0,
      comments: 0,
      photoCount: normalized.images.length,
      videoCount: normalized.videoLinks.length,
    },
  });

  // Next.js 16 cache invalidation (read-your-own-writes)
  updateTag("posts");
  updateTag("admin-posts");
  updateTag("admin-stats");
  updateTag(`post:${created.id}`);
  updateTag(`category:${normalized.category}`);

  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/admin/posts");
  revalidatePath(`/category/${normalized.category}`);

  return { success: true, post: created };
}

export async function updatePostAction(id: string, input: AdminPostInput) {
  await requireAdmin();
  const normalized = await validateAndNormalizePostInput(input);

  const updated = await dbService.updatePost(id, normalized);

  if (!updated) {
    throw new Error("Post not found");
  }

  // Next.js 16 cache invalidation
  updateTag("posts");
  updateTag("admin-posts");
  updateTag("admin-stats");
  updateTag(`post:${id}`);
  updateTag(`category:${normalized.category}`);

  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/admin/posts");
  revalidatePath(`/post/${id}`);
  revalidatePath(`/category/${normalized.category}`);

  return { success: true, post: updated };
}

export async function deletePostAction(id: string) {
  await requireAdmin();

  const success = await dbService.deletePost(id);
  if (!success) {
    throw new Error("Post could not be deleted or does not exist");
  }

  // Next.js 16 cache invalidation
  updateTag("posts");
  updateTag("admin-posts");
  updateTag("admin-stats");
  updateTag(`post:${id}`);

  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/admin/posts");

  return { success: true };
}
