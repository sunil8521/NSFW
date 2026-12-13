import mongoose, { Schema, type Model, type Types } from "mongoose";

export interface PostViewDocument {
  _id: Types.ObjectId;
  post: Types.ObjectId;
  visitorKey: string;
  createdAt: Date;
}

const PostViewSchema = new Schema<PostViewDocument>(
  {
    post: { type: Schema.Types.ObjectId, ref: "Post", required: true },
    visitorKey: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  {
    collection: "post_views",
    versionKey: false,
  },
);

PostViewSchema.index({ post: 1, visitorKey: 1 }, { unique: true });
PostViewSchema.index({ createdAt: 1 }, { expireAfterSeconds: 21600 });

export const PostViewModel: Model<PostViewDocument> =
  (mongoose.models.PostView as Model<PostViewDocument> | undefined) ||
  mongoose.model<PostViewDocument>("PostView", PostViewSchema);
