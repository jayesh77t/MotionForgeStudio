import mongoose, { Schema, type Model } from "mongoose";

export interface ProjectDoc {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  name: string;
  description: string;
  templateId: string;
  aspectRatio: string;
  canvas: { width: number; height: number; background: unknown };
  duration: number;
  fps: number;
  animationState: unknown;
  layerState: unknown[];
  mediaReferences: { slot: number; mediaId: string | null; name?: string; kind?: string }[];
  thumbnail: string;
  folder: string;
  favorite: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ProjectSchema = new Schema<ProjectDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120, default: "Untitled project" },
    description: { type: String, default: "", maxlength: 500 },
    templateId: { type: String, required: true, maxlength: 80, index: true },
    aspectRatio: { type: String, default: "16:9", maxlength: 10 },
    canvas: {
      width: { type: Number, default: 1920 },
      height: { type: Number, default: 1080 },
      background: { type: Schema.Types.Mixed, default: {} },
    },
    duration: { type: Number, default: 8, min: 1, max: 120 },
    fps: { type: Number, default: 30, min: 1, max: 120 },
    animationState: { type: Schema.Types.Mixed, default: {} },
    layerState: { type: [Schema.Types.Mixed], default: [] },
    mediaReferences: {
      type: [
        {
          _id: false,
          slot: Number,
          mediaId: String,
          name: String,
          kind: String,
        },
      ],
      default: [],
    },
    thumbnail: { type: String, default: "" },
    folder: { type: String, default: "", maxlength: 60 },
    favorite: { type: Boolean, default: false },
  },
  { timestamps: true, versionKey: false, minimize: false },
);

ProjectSchema.index({ userId: 1, updatedAt: -1 });
ProjectSchema.index({ userId: 1, folder: 1 });

export const Project: Model<ProjectDoc> = (mongoose.models.Project as Model<ProjectDoc>) ?? mongoose.model<ProjectDoc>("Project", ProjectSchema);
