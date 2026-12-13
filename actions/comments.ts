"use server";

import { headers } from "next/headers";
import { revalidatePath, updateTag } from "next/cache";
import { auth } from "@/lib/auth";
import { dbService, type CommentItem, type PaginatedCommentsResult } from "@/lib/db";
import { checkRateLimit } from "@/lib/db-helpers";
import { getSafeDisplayName } from "@/lib/alias-generator";

const MAX_COMMENT_LENGTH = 1000;

export interface CommentActionResult {
  success: boolean;
  comment?: CommentItem;
  error?: string;
}

export async function getCommentsAction(postId: string): Promise<CommentItem[]> {
  if (!postId) return [];
  return dbService.getCommentsForPost(postId, 20);
}

export async function getCommentsPageAction(
  postId: string,
  page = 1,
): Promise<PaginatedCommentsResult> {
  if (!postId) return { comments: [], total: 0, hasMore: false };
  return dbService.getPaginatedCommentsForPost(postId, page, 20);
}

export async function addCommentAction(
  postId: string,
  content: string,
): Promise<CommentActionResult> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) {
    return {
      success: false,
      error: "Unauthorized. Please sign in with Google to comment.",
    };
  }

  if ((session.user as { banned?: boolean }).banned) {
    return {
      success: false,
      error: "Your account is restricted from commenting.",
    };
  }

  const trimmed = (content || "").trim();
  if (!postId || !trimmed) {
    return {
      success: false,
      error: "Post ID and comment content are required.",
    };
  }

  if (trimmed.length > MAX_COMMENT_LENGTH) {
    return {
      success: false,
      error: `Comment cannot exceed ${MAX_COMMENT_LENGTH} characters.`,
    };
  }

  try {
    const rate = await checkRateLimit(`comment:${session.user.id}`, 5, 60);
    if (!rate.allowed) {
      return {
        success: false,
        error: "You are commenting too quickly. Please wait a minute.",
      };
    }

    const comment = await dbService.addComment(
      postId,
      session.user.id,
      getSafeDisplayName(session.user),
      null,
      trimmed,
    );

    updateTag(`comments-${postId}`);
    updateTag(`post:${postId}`);
    revalidatePath(`/post/${postId}`);

    return { success: true, comment };
  } catch (err: unknown) {
    console.error("addCommentAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to add comment.",
    };
  }
}

export async function deleteCommentAction(
  commentId: string,
  postId: string,
): Promise<{ success: boolean; error?: string }> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user) {
    return { success: false, error: "Unauthorized" };
  }

  if (!commentId) {
    return { success: false, error: "Comment ID is required." };
  }

  try {
    const deleted = await dbService.deleteComment(commentId, session.user.id);
    if (!deleted) {
      return {
        success: false,
        error: "Comment not found or unauthorized to delete.",
      };
    }

    if (postId) {
      updateTag(`comments-${postId}`);
      updateTag(`post:${postId}`);
      revalidatePath(`/post/${postId}`);
    }

    return { success: true };
  } catch (err: unknown) {
    console.error("deleteCommentAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to delete comment.",
    };
  }
}
