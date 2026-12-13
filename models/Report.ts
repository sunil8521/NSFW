import mongoose, { Schema, type Model, type Types } from "mongoose";

export type ReportTargetType = "post" | "comment" | "dmca" | "takedown";
export type ReportStatus = "open" | "resolved" | "dismissed";

export interface ReportDocument {
  _id: Types.ObjectId;
  targetType: ReportTargetType;
  post?: Types.ObjectId | null;
  comment?: Types.ObjectId | null;
  reporterUser?: Types.ObjectId | null;
  reporterKey: string;
  contactEmail?: string;
  targetUrl?: string;
  reason: string;
  details?: string;
  status: ReportStatus;
  resolvedBy?: Types.ObjectId | null;
  adminNotes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const ReportSchema = new Schema<ReportDocument>(
  {
    targetType: {
      type: String,
      enum: ["post", "comment", "dmca", "takedown"],
      required: true,
    },
    post: { type: Schema.Types.ObjectId, ref: "Post", default: null },
    comment: { type: Schema.Types.ObjectId, ref: "Comment", default: null },
    reporterUser: { type: Schema.Types.ObjectId, ref: "User", default: null },
    reporterKey: { type: String, required: true },
    contactEmail: { type: String },
    targetUrl: { type: String },
    reason: { type: String, required: true },
    details: { type: String },
    status: {
      type: String,
      enum: ["open", "resolved", "dismissed"],
      default: "open",
    },
    resolvedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    adminNotes: { type: String },
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now },
  },
  {
    collection: "reports",
    versionKey: false,
  },
);

ReportSchema.index({ status: 1, createdAt: -1 });
ReportSchema.index({ targetType: 1, status: 1 });
ReportSchema.index(
  { reporterKey: 1, targetType: 1, post: 1, comment: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: "open",
      targetType: { $in: ["post", "comment"] },
    },
  },
);

export const ReportModel: Model<ReportDocument> =
  (mongoose.models.Report as Model<ReportDocument> | undefined) ||
  mongoose.model<ReportDocument>("Report", ReportSchema);
