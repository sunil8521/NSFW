import mongoose, { Schema, type Model, type Types } from "mongoose";
import type { ThumbnailSize, UploadErrorCode, UploadJobStatus } from "@/types/image.types";

export interface ImageUploadJobDocument {
  _id: Types.ObjectId;
  fileName: string;
  originalName: string;
  title: string;
  sizeBytes: number;
  sha256: string;
  thumbnailSize: ThumbnailSize;
  idempotencyKey: string;
  ticketId?: string;
  status: UploadJobStatus;
  attempts: number;
  errorCode?: UploadErrorCode;
  errorMessage?: string;
  retryable: boolean;
  publishedImage?: Types.ObjectId | null;
  createdBy?: Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const ImageUploadJobSchema = new Schema<ImageUploadJobDocument>(
  {
    fileName: { type: String, required: true },
    originalName: { type: String, required: true },
    title: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    sha256: { type: String, required: true },
    thumbnailSize: { type: String, default: "500x500" },
    idempotencyKey: { type: String, required: true, unique: true },
    ticketId: { type: String },
    status: {
      type: String,
      enum: [
        "pending",
        "ticket_created",
        "uploading",
        "verifying",
        "complete",
        "failed",
        "retrying",
      ],
      default: "pending",
    },
    attempts: { type: Number, default: 1 },
    errorCode: { type: String },
    errorMessage: { type: String },
    retryable: { type: Boolean, default: false },
    publishedImage: { type: Schema.Types.ObjectId, ref: "UploadedImage" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  {
    collection: "image_upload_jobs",
    versionKey: false,
  },
);

ImageUploadJobSchema.index({ status: 1, createdAt: -1 });
ImageUploadJobSchema.index({ ticketId: 1 });
// Prune finished/old upload job logs automatically after 30 days
ImageUploadJobSchema.index({ createdAt: 1 }, { expireAfterSeconds: 2592000 });

export const ImageUploadJobModel: Model<ImageUploadJobDocument> =
  (mongoose.models.ImageUploadJob as Model<ImageUploadJobDocument> | undefined) ||
  mongoose.model<ImageUploadJobDocument>("ImageUploadJob", ImageUploadJobSchema);
