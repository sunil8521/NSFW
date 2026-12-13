import mongoose, { Schema, type Model, type Types } from "mongoose";
import type { PostStats, VideoLink } from "@/types/post";

export interface PostDocument {
  _id: Types.ObjectId;
  title: string;
  slug: string;
  description?: string;
  category: string;
  tags: string[];
  uploader: string;
  uploaderUser?: Types.ObjectId | { _id: Types.ObjectId; name?: string } | null;
  uploadDate: string;
  thumbnailUrl: string;
  images: string[];
  videoLinks: VideoLink[];
  stats: PostStats;
  createdAt?: string;
  updatedAt?: string;
}

const VideoLinkSchema = new Schema(
  {
    label: { type: String, required: true },
    url: { type: String, required: true },
    provider: { type: String, required: true },
  },
  { _id: false },
);

const PostStatsSchema = new Schema(
  {
    views: { type: Number, default: 0 },
    plays: { type: Number, default: 0 },
    likes: { type: Number, default: 0 },
    comments: { type: Number, default: 0 },
    photoCount: { type: Number, default: 0 },
    videoCount: { type: Number, default: 0 },
  },
  { _id: false },
);

const PostSchema = new Schema<PostDocument>(
  {
    title: { type: String, required: true },
    slug: { type: String, required: true },
    description: { type: String },
    category: { type: String, required: true },
    tags: { type: [String], default: [] },
    uploader: { type: String, required: true },
    uploaderUser: { type: Schema.Types.ObjectId, ref: "User" },
    uploadDate: { type: String, required: true },
    thumbnailUrl: { type: String, default: "" },
    images: { type: [String], default: [] },
    videoLinks: { type: [VideoLinkSchema], default: [] },
    stats: { type: PostStatsSchema, default: () => ({}) },
    createdAt: { type: String },
    updatedAt: { type: String },
  },
  {
    collection: "posts",
    versionKey: false,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

PostSchema.virtual("comments", {
  ref: "Comment",
  localField: "_id",
  foreignField: "post",
});

PostSchema.virtual("likes", {
  ref: "Like",
  localField: "_id",
  foreignField: "post",
});

PostSchema.virtual("saves", {
  ref: "SavedPost",
  localField: "_id",
  foreignField: "post",
});

PostSchema.index({ category: 1, uploadDate: -1 });
PostSchema.index({ tags: 1, uploadDate: -1 });
PostSchema.index({ uploaderUser: 1 });
PostSchema.index({ "stats.views": -1, uploadDate: -1 });
PostSchema.index({ "stats.likes": -1, uploadDate: -1 });
PostSchema.index({ uploadDate: -1 });
PostSchema.index({ title: "text", tags: "text", description: "text", category: "text" });

export const PostModel: Model<PostDocument> =
  (mongoose.models.Post as Model<PostDocument> | undefined) ||
  mongoose.model<PostDocument>("Post", PostSchema);
