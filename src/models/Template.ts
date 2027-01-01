import mongoose, { Schema, type Model } from "mongoose";

export interface TemplateDoc {
  _id: mongoose.Types.ObjectId;
  templateId: string;
  name: string;
  category: string;
  description: string;
  thumbnail: string;
  mediaSlots: number;
  supportedAspectRatios: string[];
  defaultSettings: Record<string, number>;
  supportedControls: { key: string; label: string; min: number; max: number; step: number; default: number; unit?: string }[];
  version: number;
  isActive: boolean;
}

const TemplateSchema = new Schema<TemplateDoc>(
  {
    templateId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    category: { type: String, required: true, index: true },
    description: { type: String, default: "" },
    thumbnail: { type: String, default: "" },
    mediaSlots: { type: Number, default: 8 },
    supportedAspectRatios: { type: [String], default: ["16:9", "4:3", "1:1", "4:5", "3:4", "9:16"] },
    defaultSettings: { type: Schema.Types.Mixed, default: {} },
    // Runtime value is a Mixed array; the cast only satisfies the strict TS type for the schema field.
    supportedControls: { type: [Schema.Types.Mixed] as unknown as typeof Schema.Types.Mixed, default: [] },
    version: { type: Number, default: 1 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, versionKey: false },
);

export const Template: Model<TemplateDoc> = (mongoose.models.Template as Model<TemplateDoc>) ?? mongoose.model<TemplateDoc>("Template", TemplateSchema);

export interface FavoriteDoc {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  templateIds: string[];
  updatedAt: Date;
}

const FavoriteSchema = new Schema<FavoriteDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
    templateIds: { type: [String], default: [] },
  },
  { timestamps: true, versionKey: false },
);

export const Favorite: Model<FavoriteDoc> = (mongoose.models.Favorite as Model<FavoriteDoc>) ?? mongoose.model<FavoriteDoc>("Favorite", FavoriteSchema);

export interface ExportDoc {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId | null;
  projectName: string;
  format: string;
  resolution: string;
  frameRate: number;
  duration: number;
  status: "pending" | "completed" | "failed" | "cancelled";
  width: number;
  height: number;
  createdAt: Date;
  updatedAt: Date;
}

const ExportSchema = new Schema<ExportDoc>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: "Project", default: null },
    projectName: { type: String, default: "Untitled project", maxlength: 120 },
    format: { type: String, enum: ["mp4", "webm"], required: true },
    resolution: { type: String, required: true, maxlength: 10 },
    frameRate: { type: Number, required: true },
    duration: { type: Number, required: true },
    status: { type: String, enum: ["pending", "completed", "failed", "cancelled"], default: "completed" },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
  },
  { timestamps: true, versionKey: false },
);

ExportSchema.index({ userId: 1, createdAt: -1 });

export const ExportJob: Model<ExportDoc> = (mongoose.models.Export as Model<ExportDoc>) ?? mongoose.model<ExportDoc>("Export", ExportSchema);
