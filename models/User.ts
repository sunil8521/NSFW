import mongoose, { Schema, type Model, type Types } from "mongoose";

export interface UserDocument {
  _id: Types.ObjectId;
  name?: string;
  email: string;
  image?: string | null;
  emailVerified?: boolean;
  u?: number;
  banned?: boolean;
  banReason?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const UserSchema = new Schema<UserDocument>(
  {
    name: { type: String },
    email: { type: String, required: true },
    image: { type: String, default: null },
    emailVerified: { type: Boolean, default: false },
    u: { type: Number, default: 0 },
    banned: { type: Boolean, default: false },
    banReason: { type: String, default: null },
  },
  {
    collection: "user",
    versionKey: false,
  },
);

export const UserModel: Model<UserDocument> =
  (mongoose.models.User as Model<UserDocument> | undefined) ||
  mongoose.model<UserDocument>("User", UserSchema);
