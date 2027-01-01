import mongoose, { Schema, type Model } from "mongoose";

export interface UserDoc {
  _id: mongoose.Types.ObjectId;
  googleId: string;
  name: string;
  email: string;
  image: string;
  preferences: {
    theme: string;
    defaultAspectRatio: string;
    defaultFrameRate: number;
    defaultResolution: string;
    autosave: boolean;
  };
  createdAt: Date;
  updatedAt: Date;
}

const PreferencesSchema = new Schema(
  {
    theme: { type: String, enum: ["dark", "system"], default: "dark" },
    defaultAspectRatio: { type: String, default: "16:9" },
    defaultFrameRate: { type: Number, default: 30 },
    defaultResolution: { type: String, default: "1080p" },
    autosave: { type: Boolean, default: true },
  },
  { _id: false },
);

const UserSchema = new Schema<UserDoc>(
  {
    googleId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, maxlength: 120, default: "" },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    image: { type: String, default: "", maxlength: 2000 },
    preferences: { type: PreferencesSchema, default: () => ({}) },
  },
  { timestamps: true, versionKey: false },
);

export const User: Model<UserDoc> = (mongoose.models.User as Model<UserDoc>) ?? mongoose.model<UserDoc>("User", UserSchema);
