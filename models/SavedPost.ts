import mongoose, { Schema, type Model, type Types } from "mongoose";

export interface SavedPostDocument {
  _id: Types.ObjectId;
  post: Types.ObjectId;
  user: Types.ObjectId;
  createdAt: string;
}

const SavedPostSchema = new Schema<SavedPostDocument>(
  {
    post: { type: Schema.Types.ObjectId, ref: "Post", required: true },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    createdAt: { type: String, required: true },
  },
  {
    collection: "saved_posts",
    versionKey: false,
  },
);

SavedPostSchema.index({ user: 1, post: 1 }, { unique: true });
SavedPostSchema.index({ user: 1, createdAt: -1 });
SavedPostSchema.index({ post: 1 });

export const SavedPostModel: Model<SavedPostDocument> =
  (mongoose.models.SavedPost as Model<SavedPostDocument> | undefined) ||
  mongoose.model<SavedPostDocument>("SavedPost", SavedPostSchema);
