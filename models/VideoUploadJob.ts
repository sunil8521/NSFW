import mongoose, { Schema, type Model, type Types } from "mongoose";
import type { VideoErrorCode, VideoUploadJobStatus } from "@/types/video.types";

export interface VideoUploadJobDocument {
  _id: Types.ObjectId;
  title: string;
  originalName: string;
  sizeBytes: number;
  sha256: string;
  status: VideoUploadJobStatus;
  attempts: number;
  streamtape?: {
    fileId: string;
    watchUrl: string;
    embedUrl: string;
  } | null;
  vidara?: {
    filecode: string;
    watchUrl: string;
    embedUrl: string;
  } | null;
  errorCode?: VideoErrorCode;
  errorMessage?: string;
  retryable: boolean;
  lockExpiresAt?: Date | null;
  publishedVideo?: Types.ObjectId | null;
  createdBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const StreamtapePartialSchema = new Schema(
  {
    fileId: { type: String, required: true },
    watchUrl: { type: String, required: true },
    embedUrl: { type: String, required: true },
  },
  { _id: false },
);

const VidaraPartialSchema = new Schema(
  {
    filecode: { type: String, required: true },
    watchUrl: { type: String, required: true },
    embedUrl: { type: String, required: true },
  },
  { _id: false },
);

const VideoUploadJobSchema = new Schema<VideoUploadJobDocument>(
  {
    title: { type: String, required: true },
    originalName: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    sha256: { type: String, required: true },
    status: {
      type: String,
      enum: ["pending", "uploading", "verifying", "complete", "failed", "retrying"],
      default: "pending",
    },
    attempts: { type: Number, default: 1 },
    streamtape: { type: StreamtapePartialSchema, default: null },
    vidara: { type: VidaraPartialSchema, default: null },
    errorCode: { type: String },
    errorMessage: { type: String },
    retryable: { type: Boolean, default: false },
    lockExpiresAt: { type: Date, default: null },
    publishedVideo: { type: Schema.Types.ObjectId, ref: "UploadedVideo" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  {
    collection: "video_upload_jobs",
    versionKey: false,
  },
);

VideoUploadJobSchema.index({ status: 1, lockExpiresAt: 1 });
VideoUploadJobSchema.index({ status: 1, createdAt: -1 });
VideoUploadJobSchema.index({ sha256: 1 });
VideoUploadJobSchema.index({ createdAt: 1 }, { expireAfterSeconds: 2592000 });

export const VideoUploadJobModel: Model<VideoUploadJobDocument> =
  (mongoose.models.VideoUploadJob as Model<VideoUploadJobDocument> | undefined) ||
  mongoose.model<VideoUploadJobDocument>("VideoUploadJob", VideoUploadJobSchema);
