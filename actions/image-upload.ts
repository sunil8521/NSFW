"use server";

import { revalidatePath, updateTag } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { dbService } from "@/lib/db";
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

    const customTitle = (formData.get("title") as string | null)?.trim() || "";
    const thumbnailSize = normalizeThumbnailSize(
      formData.get("thumbnailSize") as string | null,
    );

    const inputs = await Promise.all(
      rawFiles.map(async (file) => ({
        buffer: Buffer.from(await file.arrayBuffer()),
        originalName: file.name,
        title: customTitle || file.name,
        thumbnailSize,
        userId: session.user.id,
      })),
    );

    const data = await uploadImagesBatch(inputs);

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
    const data = await verifyPendingJobs(jobIds);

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
  await requireAdmin();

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
    updateTag("admin-images");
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
