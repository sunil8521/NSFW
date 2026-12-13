"use server";

import { revalidatePath, updateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { dbService } from "@/lib/db";
import { recordAdminAuditLog } from "@/lib/db-helpers";
import {
  isSafeHttpsUrl,
  validatePostPayload,
} from "@/lib/validation";
import { resolveVideoThumbnailUrl } from "@/lib/video-thumbnail";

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

// ─── ADMIN DATA FETCHING ACTIONS (FOR TANSTACK QUERY) ─────────
export async function getAdminStatsAction() {
  await requireAdmin();
  return dbService.getAdminStats();
}

export async function getAdminPostsAction() {
  await requireAdmin();
  return dbService.getAllPosts();
}

export async function getPaginatedAdminPostsAction(params: {
  page?: number;
  pageSize?: number;
  query?: string;
  category?: string;
} = {}) {
  await requireAdmin();
  return dbService.getPaginatedAdminPosts(params);
}

export async function getRecentAuditLogsAction(limit = 12) {
  await requireAdmin();
  return dbService.getRecentAuditLogs(limit);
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
  const { explicitThumbnail, ...normalized } = validatePostPayload(input);

  // Thumbnail priority: explicit user choice -> 1st gallery image -> video host splash frame
  let thumbnailUrl = explicitThumbnail || normalized.images[0] || "";
  if (!thumbnailUrl && normalized.videoLinks.length > 0) {
    const resolved = await resolveVideoThumbnailUrl(normalized.videoLinks);
    thumbnailUrl = isSafeHttpsUrl(resolved) ? resolved : "";
  }

  return {
    ...normalized,
    thumbnailUrl,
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
  updateTag("admin-audit");
  updateTag(`post:${created.id}`);
  updateTag(`category:${normalized.category}`);

  await recordAdminAuditLog({
    actorId: session.user.id,
    actorEmail: session.user.email,
    action: "post.create",
    targetType: "post",
    targetId: created.id,
    summary: `Created post "${normalized.title}" (${normalized.category})`,
  });

  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/admin/posts");
  revalidatePath(`/category/${normalized.category}`);

  return { success: true, post: created };
}

export async function updatePostAction(id: string, input: AdminPostInput) {
  const session = await requireAdmin();
  const normalized = await validateAndNormalizePostInput(input);

  const updated = await dbService.updatePost(id, normalized);

  if (!updated) {
    throw new Error("Post not found");
  }

  // Next.js 16 cache invalidation
  updateTag("posts");
  updateTag("admin-posts");
  updateTag("admin-stats");
  updateTag("admin-audit");
  updateTag(`post:${id}`);
  updateTag(`category:${normalized.category}`);

  await recordAdminAuditLog({
    actorId: session.user.id,
    actorEmail: session.user.email,
    action: "post.update",
    targetType: "post",
    targetId: id,
    summary: `Updated post "${normalized.title}"`,
  });

  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/admin/posts");
  revalidatePath(`/post/${id}`);
  revalidatePath(`/category/${normalized.category}`);

  return { success: true, post: updated };
}

export async function deletePostAction(id: string) {
  const session = await requireAdmin();

  const success = await dbService.deletePost(id);
  if (!success) {
    throw new Error("Post could not be deleted or does not exist");
  }

  // Next.js 16 cache invalidation
  updateTag("posts");
  updateTag("admin-posts");
  updateTag("admin-stats");
  updateTag("admin-audit");
  updateTag(`post:${id}`);

  await recordAdminAuditLog({
    actorId: session.user.id,
    actorEmail: session.user.email,
    action: "post.delete",
    targetType: "post",
    targetId: id,
    summary: `Deleted post ${id}`,
  });

  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath("/admin/posts");

  return { success: true };
}
