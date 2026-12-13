import crypto from "node:crypto";
import { Types } from "mongoose";
import { connectMongoose } from "@/lib/mongoose";
import { ImageUploadJobModel, UploadedImageModel } from "@/models";
import type { UploadedImageItem } from "@/lib/db";
import type {
  ImageBatchUploadResponse,
  ImageUploadFailureItem,
  ImageUploadResultItem,
  ThumbnailSize,
  UploadErrorCode,
} from "@/types/image.types";
import {
  ImageUploadError,
  sanitizeErrorMessage,
  UPLOAD_ERRORS,
} from "./errors";
import { transferFileToStorage } from "./storage.service";
import { createUploadTicket, getUploadReceipt } from "./ticket.service";
import { checkAndFinalizeJobReceipt } from "./verification.service";
import { normalizeThumbnailSize, validateImageBuffer } from "./validation";

export interface UploadFileInput {
  buffer: Buffer;
  originalName: string;
  title?: string;
  thumbnailSize?: ThumbnailSize;
  userId?: string;
}

async function markJobFailed(
  jobId: Types.ObjectId,
  err: ImageUploadError,
) {
  await ImageUploadJobModel.updateOne(
    { _id: jobId },
    {
      $set: {
        status: "failed",
        errorCode: err.code,
        errorMessage: err.message,
        retryable: err.retryable,
        updatedAt: new Date(),
      },
    },
  );
}

function toFailureError(err: unknown): ImageUploadError {
  if (err instanceof ImageUploadError) return err;
  return new ImageUploadError(
    sanitizeErrorMessage(err),
    UPLOAD_ERRORS.UNKNOWN_ERROR,
    true,
  );
}

async function processSingleFileUpload(
  input: UploadFileInput,
): Promise<ImageUploadResultItem> {
  const { cleanName } = validateImageBuffer(input.buffer, input.originalName);
  const sha256 = crypto.createHash("sha256").update(input.buffer).digest("hex");
  const thumbnailSize = normalizeThumbnailSize(input.thumbnailSize);
  const title =
    (input.title || "").trim() ||
    cleanName.replace(/\.[^/.]+$/, "").replace(/[_-]+/g, " ");

  await connectMongoose();

  const createdBy =
    input.userId && /^[0-9a-fA-F]{24}$/.test(input.userId)
      ? new Types.ObjectId(input.userId)
      : null;

  const job = await ImageUploadJobModel.create({
    fileName: cleanName,
    originalName: input.originalName,
    title,
    sizeBytes: input.buffer.length,
    sha256,
    thumbnailSize,
    idempotencyKey: crypto.randomBytes(16).toString("hex"),
    status: "pending",
    attempts: 1,
    retryable: false,
    createdBy,
  });

  try {
    const receipt = await createUploadTicket({
      cleanName,
      sizeBytes: input.buffer.length,
      sha256,
      thumbnailSize,
      idempotencyKey: job.idempotencyKey,
    });

    job.ticketId = receipt.id;
    job.status = "ticket_created";
    job.updatedAt = new Date();
    await job.save();

    if (receipt.status === "pending" && receipt.transfer) {
      await ImageUploadJobModel.updateOne(
        { _id: job._id },
        { $set: { status: "uploading", updatedAt: new Date() } },
      );

      try {
        await transferFileToStorage(receipt.transfer, cleanName, input.buffer);
      } catch (transferErr) {
        // Network failure during transfer: inspect saved receipt before treating as failed
        const existingReceipt = await getUploadReceipt(receipt.id).catch(
          () => null,
        );
        if (
          existingReceipt &&
          (existingReceipt.status === "registered" ||
            existingReceipt.status === "complete")
        ) {
          job.status = "verifying";
          await job.save();
          const checked = await checkAndFinalizeJobReceipt(job, 2);
          return {
            jobId: job._id.toString(),
            fileName: cleanName,
            ...(checked.status === "complete"
              ? {
                  status: "complete" as const,
                  image: checked.image,
                  pageUrl: checked.pageUrl,
                }
              : { status: "verifying" as const, ticketId: checked.ticketId }),
          };
        }
        throw transferErr;
      }
    }

    const verified = await checkAndFinalizeJobReceipt(job, 4);
    return {
      jobId: job._id.toString(),
      fileName: cleanName,
      ...(verified.status === "complete"
        ? {
            status: "complete" as const,
            image: verified.image,
            pageUrl: verified.pageUrl,
          }
        : { status: "verifying" as const, ticketId: verified.ticketId }),
    };
  } catch (err) {
    const classified = toFailureError(err);
    await markJobFailed(job._id, classified);
    throw Object.assign(classified, { jobId: job._id.toString() });
  }
}

export async function uploadImagesBatch(
  files: UploadFileInput[],
): Promise<NonNullable<ImageBatchUploadResponse["data"]>> {
  const results: ImageUploadResultItem[] = [];
  const failures: ImageUploadFailureItem[] = [];

  await Promise.all(
    files.map(async (file) => {
      try {
        const result = await processSingleFileUpload(file);
        results.push(result);
      } catch (err) {
        const typed = toFailureError(err) as ImageUploadError & {
          jobId?: string;
        };
        failures.push({
          jobId: typed.jobId,
          fileName: file.originalName,
          status: "failed",
          error: {
            code: typed.code as UploadErrorCode,
            message: typed.message,
            retryable: typed.retryable,
          },
        });
      }
    }),
  );

  return { results, failures };
}

export async function verifyPendingJobs(
  jobIds: string[],
): Promise<NonNullable<ImageBatchUploadResponse["data"]>> {
  await connectMongoose();

  const results: ImageUploadResultItem[] = [];
  const failures: ImageUploadFailureItem[] = [];

  await Promise.all(
    jobIds.map(async (rawId) => {
      if (!/^[0-9a-fA-F]{24}$/.test(rawId)) return;

      const job = await ImageUploadJobModel.findById(rawId);
      if (!job) return;

      if (job.status === "complete" && job.publishedImage) {
        const existing = await UploadedImageModel.findById(job.publishedImage)
          .select("-_id")
          .lean<UploadedImageItem | null>();
        if (existing) {
          results.push({
            jobId: job._id.toString(),
            fileName: job.fileName,
            status: "complete",
            image: existing,
            pageUrl: existing.pageUrl,
          });
          return;
        }
      }

      if (job.status === "failed") {
        failures.push({
          jobId: job._id.toString(),
          fileName: job.fileName,
          status: "failed",
          error: {
            code: (job.errorCode || UPLOAD_ERRORS.UNKNOWN_ERROR) as UploadErrorCode,
            message: job.errorMessage || "Upload failed.",
            retryable: job.retryable,
          },
        });
        return;
      }

      try {
        const checked = await checkAndFinalizeJobReceipt(job, 1);
        results.push({
          jobId: job._id.toString(),
          fileName: job.fileName,
          ...(checked.status === "complete"
            ? {
                status: "complete" as const,
                image: checked.image,
                pageUrl: checked.pageUrl,
              }
            : { status: "verifying" as const, ticketId: checked.ticketId }),
        });
      } catch (err) {
        const typed = toFailureError(err);
        await markJobFailed(job._id, typed);
        failures.push({
          jobId: job._id.toString(),
          fileName: job.fileName,
          status: "failed",
          error: {
            code: typed.code,
            message: typed.message,
            retryable: typed.retryable,
          },
        });
      }
    }),
  );

  return { results, failures };
}
