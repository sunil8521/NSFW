import mongoose, { Schema, type Model, type Types } from "mongoose";

export interface PopulatedUserRef {
  _id: Types.ObjectId;
  name?: string;
  image?: string | null;
}

export interface CommentDocument {
  _id: Types.ObjectId;
  post: Types.ObjectId;
  user: Types.ObjectId | PopulatedUserRef;
  content: string;
  createdAt: string;
}

const CommentSchema = new Schema<CommentDocument>(
  {
    post: { type: Schema.Types.ObjectId, ref: "Post", required: true },
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    content: { type: String, required: true },
    createdAt: { type: String, required: true },
  },
  {
    collection: "comments",
    versionKey: false,
  },
);

CommentSchema.index({ post: 1, createdAt: -1 });
CommentSchema.index({ user: 1 });

export const CommentModel: Model<CommentDocument> =
  (mongoose.models.Comment as Model<CommentDocument> | undefined) ||
  mongoose.model<CommentDocument>("Comment", CommentSchema);
