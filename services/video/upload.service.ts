import crypto from "node:crypto";
import { createWriteStream } from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as NodeWebReadableStream } from "node:stream/web";
import { Types } from "mongoose";
import { dbService, type UploadedVideoItem } from "@/lib/db";
import { connectMongoose } from "@/lib/mongoose";
import {
  UploadedVideoModel,
  VideoUploadJobModel,
  type VideoUploadJobDocument,
} from "@/models";
import {
  buildVideoJobRetryClaimFilter,
  VIDEO_JOB_LEASE_MS,
} from "@/lib/validation";
import type { VideoFailureError, VideoProgressEvent } from "@/types/video.types";
import {
  sanitizeVideoError,
  VIDEO_ERRORS,
  VideoUploadError,
} from "./errors";
import { getStreamtapeFileInfo, uploadToStreamtape } from "./streamtape.service";
import {
  sanitizeVideoFilename,
  validateVideoFileHeaderOnDisk,
  validateVideoFileMeta,
} from "./validation";
import { getVidaraVideoInfo, uploadToVidara } from "./vidara.service";

async function streamFileToTempAndHash(file: File, tempPath: string) {
  const hash = crypto.createHash("sha256");
  const hasher = new Transform({
    transform(chunk, _encoding, callback) {
      hash.update(chunk);
      callback(null, chunk);
    },
  });

  const webStream = file.stream() as unknown as NodeWebReadableStream<Uint8Array>;
  await pipeline(
    Readable.fromWeb(webStream),
    hasher,
    createWriteStream(tempPath),
  );

  return hash.digest("hex");
}

function toFailureError(err: unknown): VideoFailureError {
  if (err instanceof VideoUploadError) {
    return {
      code: err.code,
      message: sanitizeVideoError(err),
      retryable: err.retryable,
      provider: err.provider,
    };
  }
  return {
    code: VIDEO_ERRORS.UNKNOWN_ERROR,
    message: sanitizeVideoError(err),
    retryable: true,
  };
}

async function persistPublishedVideo(
  job: VideoUploadJobDocument,
): Promise<UploadedVideoItem> {
  if (!job.streamtape?.fileId || !job.vidara?.filecode) {
    throw new VideoUploadError(
      "Missing Streamtape or Vidara upload reference.",
      VIDEO_ERRORS.VERIFICATION_FAILED,
      true,
    );
  }

  if (job.publishedVideo) {
    const existing = await UploadedVideoModel.findById(job.publishedVideo)
      .select("-_id")
      .lean<UploadedVideoItem | null>();
    if (existing) return existing;
  }

  let savedVideo: UploadedVideoItem;
  try {
    savedVideo = await dbService.createUploadedVideo({
      title: job.title,
      originalName: job.originalName,
      size: job.sizeBytes,
      streamtape: {
        fileId: job.streamtape.fileId,
        watchUrl: job.streamtape.watchUrl,
        embedUrl: job.streamtape.embedUrl,
      },
      vidara: {
        filecode: job.vidara.filecode,
        watchUrl: job.vidara.watchUrl,
        embedUrl: job.vidara.embedUrl,
      },
    });
  } catch (err) {
    throw new VideoUploadError(
      err instanceof Error ? err.message : "Failed to save video to database",
      VIDEO_ERRORS.DATABASE_ERROR,
      true,
    );
  }

  const docRef = await UploadedVideoModel.findOne({ id: savedVideo.id })
    .select("_id")
    .lean<{ _id: Types.ObjectId } | null>();

  await VideoUploadJobModel.updateOne(
    { _id: job._id },
    {
      $set: {
        status: "complete",
        publishedVideo: docRef?._id ?? null,
        errorCode: undefined,
        errorMessage: undefined,
        retryable: false,
        lockExpiresAt: null,
        updatedAt: new Date(),
      },
    },
  );

  return savedVideo;
}

export async function uploadVideoWithTracking({
  file,
  customTitle,
  jobId,
  userId,
  onProgress,
  signal,
}: {
  file: File | null;
  customTitle?: string;
  jobId?: string;
  userId?: string;
  onProgress: (evt: VideoProgressEvent) => void;
  signal?: AbortSignal;
}): Promise<{ savedVideo: UploadedVideoItem; jobId: string }> {
  validateVideoFileMeta(file);
  const validFile = file!;
  const videoTitle =
    customTitle?.trim() || validFile.name.replace(/\.[^/.]+$/, "");
  const safeUploadName = sanitizeVideoFilename(validFile.name, videoTitle);

  const tempFilePath = path.join(
    os.tmpdir(),
    `upload_${Date.now()}_${safeUploadName}`,
  );

  await connectMongoose();

  let job: VideoUploadJobDocument | null = null;
  if (jobId) {
    if (!/^[0-9a-fA-F]{24}$/.test(jobId)) {
      throw new VideoUploadError(
        "Invalid retry job identifier.",
        VIDEO_ERRORS.INVALID_FILE,
        false,
      );
    }
    job = await VideoUploadJobModel.findById(jobId);
    if (!job) {
      throw new VideoUploadError(
        "Upload job was not found or expired.",
        VIDEO_ERRORS.INVALID_FILE,
        false,
      );
    }
  }

  try {
    onProgress({
      stage: "preparing",
      percent: 5,
      message: `Streaming ${validFile.name} (${(validFile.size / (1024 * 1024)).toFixed(1)} MB)...`,
      jobId: job?._id.toString(),
    });

    const sha256 = await streamFileToTempAndHash(validFile, tempFilePath);
    await validateVideoFileHeaderOnDisk(tempFilePath, validFile.type);

    const createdBy =
      userId && /^[0-9a-fA-F]{24}$/.test(userId)
        ? new Types.ObjectId(userId)
        : null;

    const leaseUntil = new Date(Date.now() + VIDEO_JOB_LEASE_MS);

    if (!job) {
      const created = await VideoUploadJobModel.create({
        title: videoTitle,
        originalName: validFile.name,
        sizeBytes: validFile.size,
        sha256,
        status: "uploading",
        attempts: 1,
        retryable: false,
        lockExpiresAt: leaseUntil,
        createdBy,
      });
      job = created;
    } else {
      if (job.sha256 !== sha256) {
        throw new VideoUploadError(
          "Selected file does not match the original failed upload job.",
          VIDEO_ERRORS.INVALID_FILE,
          false,
        );
      }

      if (job.status === "complete" && job.publishedVideo) {
        const savedVideo = await persistPublishedVideo(job);
        return { savedVideo, jobId: job._id.toString() };
      }

      const lockedJob = await VideoUploadJobModel.findOneAndUpdate(
        buildVideoJobRetryClaimFilter(job._id, sha256, new Date(), VIDEO_JOB_LEASE_MS),
        {
          $set: {
            status: "retrying",
            errorCode: undefined,
            errorMessage: undefined,
            retryable: false,
            lockExpiresAt: leaseUntil,
            updatedAt: new Date(),
          },
          $inc: { attempts: 1 },
        },
        { new: true },
      );

      if (!lockedJob) {
        throw new VideoUploadError(
          "This upload job is actively running on another request or finalized.",
          VIDEO_ERRORS.TRANSFER_FAILED,
          false,
        );
      }
      job = lockedJob;
    }

    const activeJobId = job._id.toString();
    let stPercent = job.streamtape?.fileId ? 100 : 0;
    let vdPercent = job.vidara?.filecode ? 100 : 0;

    const emitProgress = (message: string) => {
      const avg = (stPercent + vdPercent) / 2;
      onProgress({
        stage: "uploading",
        percent: Math.min(92, Math.round(12 + avg * 0.8)),
        streamtapePercent: Math.round(stPercent),
        vidaraPercent: Math.round(vdPercent),
        jobId: activeJobId,
        message,
      });
    };

    emitProgress(
      stPercent === 100 || vdPercent === 100
        ? "Resuming incomplete host transfer..."
        : "Uploading to Streamtape and Vidara...",
    );

    const stTask = job.streamtape?.fileId
      ? Promise.resolve(job.streamtape)
      : uploadToStreamtape({
          filePath: tempFilePath,
          uploadFilename: safeUploadName,
          sha256,
          signal,
          onProgress: (p) => {
            stPercent = p;
            emitProgress(
              `Uploading (Streamtape: ${Math.round(stPercent)}% | Vidara: ${Math.round(vdPercent)}%)`,
            );
          },
        }).then(async (stRef) => {
          // Persist partial progress immediately so retries never duplicate Streamtape
          await VideoUploadJobModel.updateOne(
            { _id: job!._id },
            {
              $set: {
                streamtape: stRef,
                lockExpiresAt: new Date(Date.now() + VIDEO_JOB_LEASE_MS),
                updatedAt: new Date(),
              },
            },
          );
          job!.streamtape = stRef;
          return stRef;
        });

    const vdTask = job.vidara?.filecode
      ? Promise.resolve(job.vidara)
      : uploadToVidara({
          filePath: tempFilePath,
          uploadFilename: safeUploadName,
          signal,
          onProgress: (p) => {
            vdPercent = p;
            emitProgress(
              `Uploading (Streamtape: ${Math.round(stPercent)}% | Vidara: ${Math.round(vdPercent)}%)`,
            );
          },
        }).then(async (vdRef) => {
          // Persist partial progress immediately so retries never duplicate Vidara
          await VideoUploadJobModel.updateOne(
            { _id: job!._id },
            {
              $set: {
                vidara: vdRef,
                lockExpiresAt: new Date(Date.now() + VIDEO_JOB_LEASE_MS),
                updatedAt: new Date(),
              },
            },
          );
          job!.vidara = vdRef;
          return vdRef;
        });

    const settled = await Promise.allSettled([stTask, vdTask]);
    const firstFailure = settled.find((r) => r.status === "rejected");
    if (firstFailure && firstFailure.status === "rejected") {
      throw firstFailure.reason;
    }

    onProgress({
      stage: "verifying",
      percent: 94,
      streamtapePercent: 100,
      vidaraPercent: 100,
      jobId: activeJobId,
      message: "Verifying video status on Streamtape and Vidara...",
    });

    await VideoUploadJobModel.updateOne(
      { _id: job._id },
      {
        $set: {
          status: "verifying",
          lockExpiresAt: new Date(Date.now() + VIDEO_JOB_LEASE_MS),
          updatedAt: new Date(),
        },
      },
    );

    const [stCheck, vdCheck] = await Promise.allSettled([
      getStreamtapeFileInfo(job.streamtape!.fileId),
      getVidaraVideoInfo(job.vidara!.filecode),
    ]);

    if (stCheck.status === "rejected") {
      throw new VideoUploadError(
        `Streamtape verification failed: ${sanitizeVideoError(stCheck.reason)}`,
        VIDEO_ERRORS.VERIFICATION_FAILED,
        true,
        undefined,
        "streamtape",
      );
    }

    if (vdCheck.status === "rejected") {
      throw new VideoUploadError(
        `Vidara verification failed: ${sanitizeVideoError(vdCheck.reason)}`,
        VIDEO_ERRORS.VERIFICATION_FAILED,
        true,
        undefined,
        "vidara",
      );
    }

    const stInfo = stCheck.value;
    const vdInfo = vdCheck.value;

    if (stInfo && typeof stInfo.status === "number" && stInfo.status >= 400) {
      throw new VideoUploadError(
        `Streamtape reported file error status ${stInfo.status}`,
        VIDEO_ERRORS.VERIFICATION_FAILED,
        false,
        stInfo.status,
        "streamtape",
      );
    }

    if (
      vdInfo?.status === "blocked" ||
      vdInfo?.status === "error" ||
      vdInfo?.status === "deleted"
    ) {
      throw new VideoUploadError(
        `Vidara rejected video (status: ${vdInfo.status})`,
        VIDEO_ERRORS.VERIFICATION_FAILED,
        false,
        403,
        "vidara",
      );
    }

    onProgress({
      stage: "saving",
      percent: 97,
      streamtapePercent: 100,
      vidaraPercent: 100,
      jobId: activeJobId,
      message: "Saving published video to database...",
    });

    const savedVideo = await persistPublishedVideo(job);
    return { savedVideo, jobId: activeJobId };
  } catch (err) {
    const failure = toFailureError(err);
    if (job) {
      await VideoUploadJobModel.updateOne(
        { _id: job._id },
        {
          $set: {
            status: "failed",
            errorCode: failure.code,
            errorMessage: failure.message,
            retryable: failure.retryable,
            lockExpiresAt: null,
            updatedAt: new Date(),
          },
        },
      ).catch(() => null);
    }
    throw Object.assign(
      err instanceof Error ? err : new Error(failure.message),
      { failure, jobId: job?._id.toString() },
    );
  } finally {
    await fs.unlink(tempFilePath).catch(() => null);
  }
}
