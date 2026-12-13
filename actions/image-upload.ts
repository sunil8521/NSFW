"use server";

import { revalidatePath, updateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { dbService } from "@/lib/db";
import { recordAdminAuditLog } from "@/lib/db-helpers";
import {
  ImageUploadError,
  sanitizeErrorMessage,
  UPLOAD_ERRORS,
} from "@/services/imagetwist/errors";
import { deleteRemoteImage } from "@/services/imagetwist/ticket.service";
import {
  uploadImagesBatch,
  verifyPendingJobs,
} from "@/services/imagetwist/upload.service";
import { normalizeThumbnailSize } from "@/services/imagetwist/validation";
import type { ImageBatchUploadResponse } from "@/types/image.types";

const MAX_FILES_PER_BATCH = 5;
const MAX_BATCH_BYTES = 20 * 1024 * 1024;
const MAX_VERIFY_JOB_IDS = 25;

/**
 * Server Action: Upload one or more images via ImageTwist services and return per-file outcomes.
 */
export async function uploadImageAction(
  formData: FormData,
): Promise<ImageBatchUploadResponse> {
  let session;
  try {
    session = await requireAdmin();
  } catch {
    return {
      success: false,
      error: {
        code: UPLOAD_ERRORS.UNAUTHORIZED,
        message: "Admin authentication is required to upload images.",
        retryable: false,
      },
    };
  }

  try {
    const rawFiles = [
      ...formData.getAll("files"),
      ...(formData.getAll("files").length === 0 ? formData.getAll("file") : []),
    ].filter((entry): entry is File => entry instanceof File);

    if (rawFiles.length === 0) {
      return {
        success: false,
        error: {
          code: UPLOAD_ERRORS.NO_FILES,
          message: "Please select at least one image.",
          retryable: false,
        },
      };
    }

    if (rawFiles.length > MAX_FILES_PER_BATCH) {
      return {
        success: false,
        error: {
          code: UPLOAD_ERRORS.FILE_TOO_LARGE,
          message: `Maximum ${MAX_FILES_PER_BATCH} images per upload batch.`,
          retryable: false,
        },
      };
    }

    const totalBatchBytes = rawFiles.reduce((acc, f) => acc + f.size, 0);
    if (totalBatchBytes > MAX_BATCH_BYTES) {
      return {
        success: false,
        error: {
          code: UPLOAD_ERRORS.FILE_TOO_LARGE,
          message: "Total image batch exceeds 20 MB limit.",
          retryable: false,
        },
      };
    }

    const customTitle = (formData.get("title") as string | null)?.trim() || "";
    const thumbnailSize = normalizeThumbnailSize(
      formData.get("thumbnailSize") as string | null,
    );

    const tasks = rawFiles.map((file) => ({
      originalName: file.name,
      load: async () => ({
        buffer: Buffer.from(await file.arrayBuffer()),
        originalName: file.name,
        title: customTitle || file.name,
        thumbnailSize,
        userId: session.user.id,
      }),
    }));

    const data = await uploadImagesBatch(tasks, 3);

    if (data.results.some((r) => r.status === "complete")) {
      updateTag("admin-images");
      revalidatePath("/admin/posts/new");
    }

    return { success: true, data };
  } catch (err) {
    console.error("uploadImageAction error:", sanitizeErrorMessage(err));

    if (err instanceof ImageUploadError) {
      return {
        success: false,
        error: {
          code: err.code,
          message: err.message,
          retryable: err.retryable,
        },
      };
    }

    return {
      success: false,
      error: {
        code: UPLOAD_ERRORS.UNKNOWN_ERROR,
        message: "Something went wrong while uploading images.",
        retryable: true,
      },
    };
  }
}

/**
 * Server Action: Check publication status for jobs that returned `verifying` (ImageTwist `registered`).
 */
export async function verifyImageJobsAction(
  jobIds: string[],
): Promise<ImageBatchUploadResponse> {
  try {
    await requireAdmin();
  } catch {
    return {
      success: false,
      error: {
        code: UPLOAD_ERRORS.UNAUTHORIZED,
        message: "Admin authentication required.",
        retryable: false,
      },
    };
  }

  try {
    const uniqueIds = Array.from(new Set(jobIds)).slice(0, MAX_VERIFY_JOB_IDS);
    const data = await verifyPendingJobs(uniqueIds, 3);

    if (data.results.some((r) => r.status === "complete")) {
      updateTag("admin-images");
      revalidatePath("/admin/posts/new");
    }

    return { success: true, data };
  } catch (err) {
    console.error("verifyImageJobsAction error:", sanitizeErrorMessage(err));
    return {
      success: false,
      error: {
        code: UPLOAD_ERRORS.VERIFICATION_FAILED,
        message: "Failed to verify image upload status.",
        retryable: true,
      },
    };
  }
}

/**
 * Server Action: Delete an image from ImageTwist first, then delete record from DB.
 */
export async function deleteUploadedImageAction(
  id: string,
  deleteFromHost = true,
): Promise<{ success: boolean; remoteNote?: string; error?: string }> {
  const session = await requireAdmin();

  if (!id) {
    return { success: false, error: "Missing image id" };
  }

  try {
    const image = await dbService.getUploadedImageById(id);
    let remoteNote: string | undefined;

    if (deleteFromHost && image?.code) {
      const remoteRes = await deleteRemoteImage(image.code);
      remoteNote = remoteRes.note;
    }

    const deleted = await dbService.deleteUploadedImage(id);
    if (deleted) {
      await recordAdminAuditLog({
        actorId: session.user.id,
        actorEmail: session.user.email,
        action: "image.delete",
        targetType: "image",
        targetId: id,
        summary: `Deleted uploaded image "${image?.title || id}"`,
      });
    }
    updateTag("admin-images");
    updateTag("admin-audit");
    revalidatePath("/admin/posts/new");
    return { success: deleted, remoteNote };
  } catch (err) {
    console.error("deleteUploadedImageAction error:", sanitizeErrorMessage(err));
    return {
      success: false,
      error: sanitizeErrorMessage(err) || "Failed to delete image record.",
    };
  }
}
