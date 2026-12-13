import mongoose, { Schema, type Model, type Types } from "mongoose";

export interface RateLimitDocument {
  _id: Types.ObjectId;
  key: string;
  count: number;
  expiresAt: Date;
}

const RateLimitSchema = new Schema<RateLimitDocument>(
  {
    key: { type: String, required: true, unique: true },
    count: { type: Number, default: 1 },
    expiresAt: { type: Date, required: true },
  },
  {
    collection: "rate_limits",
    versionKey: false,
  },
);

RateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RateLimitModel: Model<RateLimitDocument> =
  (mongoose.models.RateLimit as Model<RateLimitDocument> | undefined) ||
  mongoose.model<RateLimitDocument>("RateLimit", RateLimitSchema);
