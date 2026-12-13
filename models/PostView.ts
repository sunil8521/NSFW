import mongoose, { Schema, type Model, type Types } from "mongoose";

export type PostMetricKind = "view" | "play";

export interface PostViewDocument {
  _id: Types.ObjectId;
  post: Types.ObjectId;
  visitorKey: string;
  kind: PostMetricKind;
  windowBucket: number;
  createdAt: Date;
}

const PostViewSchema = new Schema<PostViewDocument>(
  {
    post: { type: Schema.Types.ObjectId, ref: "Post", required: true },
    visitorKey: { type: String, required: true },
    kind: { type: String, enum: ["view", "play"], default: "view" },
    windowBucket: { type: Number, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  {
    collection: "post_views",
    versionKey: false,
  },
);

PostViewSchema.index(
  { post: 1, visitorKey: 1, kind: 1, windowBucket: 1 },
  { unique: true },
);
PostViewSchema.index({ createdAt: 1 }, { expireAfterSeconds: 21600 });

export const PostViewModel: Model<PostViewDocument> =
  (mongoose.models.PostView as Model<PostViewDocument> | undefined) ||
  mongoose.model<PostViewDocument>("PostView", PostViewSchema);
