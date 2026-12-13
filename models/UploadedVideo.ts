import mongoose, { Schema, type Model } from "mongoose";

export interface UploadedVideoDocument {
  id: string;
  title: string;
  originalName: string;
  size?: number;
  streamtape: {
    fileId: string;
    watchUrl: string;
    embedUrl: string;
  };
  vidara: {
    filecode: string;
    watchUrl: string;
    embedUrl: string;
  };
  createdAt: string;
}

const StreamtapeRefSchema = new Schema(
  {
    fileId: { type: String, default: "" },
    watchUrl: { type: String, default: "" },
    embedUrl: { type: String, default: "" },
  },
  { _id: false },
);

const VidaraRefSchema = new Schema(
  {
    filecode: { type: String, default: "" },
    watchUrl: { type: String, default: "" },
    embedUrl: { type: String, default: "" },
  },
  { _id: false },
);

const UploadedVideoSchema = new Schema<UploadedVideoDocument>(
  {
    id: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    originalName: { type: String, required: true },
    size: { type: Number },
    streamtape: { type: StreamtapeRefSchema, required: true },
    vidara: { type: VidaraRefSchema, required: true },
    createdAt: { type: String, required: true },
  },
  {
    collection: "uploaded_videos",
    versionKey: false,
  },
);

UploadedVideoSchema.index({ createdAt: -1 });

export const UploadedVideoModel: Model<UploadedVideoDocument> =
  (mongoose.models.UploadedVideo as Model<UploadedVideoDocument> | undefined) ||
  mongoose.model<UploadedVideoDocument>("UploadedVideo", UploadedVideoSchema);
