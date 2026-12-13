import mongoose, { Schema, type Model, type Types } from "mongoose";

export interface DailyMetricDocument {
  _id: Types.ObjectId;
  date: string; // YYYY-MM-DD (UTC)
  post: Types.ObjectId;
  views: number;
  plays: number;
}

const DailyMetricSchema = new Schema<DailyMetricDocument>(
  {
    date: { type: String, required: true },
    post: { type: Schema.Types.ObjectId, ref: "Post", required: true },
    views: { type: Number, default: 0 },
    plays: { type: Number, default: 0 },
  },
  {
    collection: "daily_metrics",
    versionKey: false,
  },
);

DailyMetricSchema.index({ date: 1, post: 1 }, { unique: true });
DailyMetricSchema.index({ date: -1 });

export const DailyMetricModel: Model<DailyMetricDocument> =
  (mongoose.models.DailyMetric as Model<DailyMetricDocument> | undefined) ||
  mongoose.model<DailyMetricDocument>("DailyMetric", DailyMetricSchema);
