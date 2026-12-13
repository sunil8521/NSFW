import mongoose, { Schema, type Model, type Types } from "mongoose";

export interface AdminAuditLogDocument {
  _id: Types.ObjectId;
  actor: Types.ObjectId;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt: Date;
}

const AdminAuditLogSchema = new Schema<AdminAuditLogDocument>(
  {
    actor: { type: Schema.Types.ObjectId, ref: "User", required: true },
    actorEmail: { type: String, required: true },
    action: { type: String, required: true },
    targetType: { type: String, required: true },
    targetId: { type: String, required: true },
    summary: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  {
    collection: "admin_audit_logs",
    versionKey: false,
  },
);

AdminAuditLogSchema.index({ createdAt: -1 });
AdminAuditLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7776000 }); // 90 days

export const AdminAuditLogModel: Model<AdminAuditLogDocument> =
  (mongoose.models.AdminAuditLog as Model<AdminAuditLogDocument> | undefined) ||
  mongoose.model<AdminAuditLogDocument>("AdminAuditLog", AdminAuditLogSchema);
