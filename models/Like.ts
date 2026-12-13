import mongoose, { Schema, type Model, type Types } from "mongoose";

export interface LikeDocument {
  _id: Types.ObjectId;
  post: Types.ObjectId;
  user: Types.ObjectId;
  createdAt: string;
}

const LikeSchema = new Schema<LikeDocument>(
  {
    post: { type: Schema.Types.ObjectId, ref: "Post", required: true },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    createdAt: { type: String, required: true },
  },
  {
    collection: "likes",
    versionKey: false,
  },
);

LikeSchema.index({ user: 1, post: 1 }, { unique: true });
LikeSchema.index({ post: 1 });

export const LikeModel: Model<LikeDocument> =
  (mongoose.models.Like as Model<LikeDocument> | undefined) ||
  mongoose.model<LikeDocument>("Like", LikeSchema);
