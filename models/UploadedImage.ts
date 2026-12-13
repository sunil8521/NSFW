import mongoose, { Schema, type Model } from "mongoose";

export interface UploadedImageDocument {
  id: string;
  title: string;
  originalName: string;
  size?: number;
  mimeType?: string;
  code: string;
  pageUrl: string;
  directUrl: string;
  thumbnailUrl: string;
  alternateUrls?: Record<string, string>;
  createdAt: string;
}

const UploadedImageSchema = new Schema<UploadedImageDocument>(
  {
    id: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    originalName: { type: String, required: true },
    size: { type: Number },
    mimeType: { type: String },
    code: { type: String, required: true },
    pageUrl: { type: String, required: true },
    directUrl: { type: String, required: true },
    thumbnailUrl: { type: String, required: true },
    alternateUrls: { type: Schema.Types.Mixed },
    createdAt: { type: String, required: true },
  },
  {
    collection: "uploaded_images",
    versionKey: false,
  },
);

UploadedImageSchema.index({ createdAt: -1 });

export const UploadedImageModel: Model<UploadedImageDocument> =
  (mongoose.models.UploadedImage as Model<UploadedImageDocument> | undefined) ||
  mongoose.model<UploadedImageDocument>("UploadedImage", UploadedImageSchema);
