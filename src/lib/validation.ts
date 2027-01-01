import { z } from "zod";

export const objectIdSchema = z.string().regex(/^[a-f0-9]{24}$/i, "Invalid id");

export const ASPECTS = ["16:9", "4:3", "1:1", "4:5", "3:4", "9:16"] as const;
export const RESOLUTION_IDS = ["720p", "1080p", "2K", "4K", "8K"] as const;
export const FRAME_RATES = [24, 25, 30, 50, 60] as const;

export const aspectRatioSchema = z.enum(ASPECTS);
export const resolutionSchema = z.enum(RESOLUTION_IDS);
export const frameRateSchema = z.union([z.literal(24), z.literal(25), z.literal(30), z.literal(50), z.literal(60)]);

const MAX_STATE_BYTES = 500_000;

const mediaRefSchema = z.object({
  slot: z.number().int().min(0).max(200),
  mediaId: z.string().max(100).nullable(),
  name: z.string().max(255).optional(),
  kind: z.string().max(20).optional(),
});

export const projectCreateSchema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(120).default("Untitled project"),
    description: z.string().max(500).optional(),
    templateId: z.string().min(1).max(80),
    aspectRatio: aspectRatioSchema.default("16:9"),
    duration: z.number().min(1).max(120).default(8),
    fps: z.number().int().min(1).max(120).default(30),
    canvas: z
      .object({
        width: z.number().int().min(16).max(7680),
        height: z.number().int().min(16).max(7680),
        background: z.unknown().optional(),
      })
      .optional(),
    animationState: z.unknown().optional(),
    layerState: z.array(z.unknown()).max(200).optional(),
    mediaReferences: z.array(mediaRefSchema).max(200).optional(),
    thumbnail: z.string().max(MAX_STATE_BYTES).optional(),
    folder: z.string().max(60).optional(),
    favorite: z.boolean().optional(),
    clientId: z.string().max(100).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.animationState !== undefined) {
      try {
        if (JSON.stringify(val.animationState).length > MAX_STATE_BYTES) {
          ctx.addIssue({ code: z.ZodIssueCode.too_big, maximum: MAX_STATE_BYTES, type: "string", inclusive: true, message: "Project data is too large", path: ["animationState"] });
        }
      } catch {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Project data is not serialisable", path: ["animationState"] });
      }
    }
  });

export const projectUpdateSchema = projectCreateSchema.innerType().partial();

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  preferences: z
    .object({
      theme: z.enum(["dark", "system"]).optional(),
      defaultAspectRatio: aspectRatioSchema.optional(),
      defaultFrameRate: z.number().int().min(1).max(120).optional(),
      defaultResolution: resolutionSchema.optional(),
      autosave: z.boolean().optional(),
    })
    .optional(),
});

export const exportCreateSchema = z.object({
  projectId: objectIdSchema.nullable().optional(),
  projectName: z.string().trim().max(120).default("Untitled project"),
  format: z.enum(["mp4", "webm"]),
  resolution: resolutionSchema,
  frameRate: frameRateSchema,
  duration: z.number().min(0.1).max(300),
  width: z.number().int().min(16).max(7680).optional(),
  height: z.number().int().min(16).max(7680).optional(),
  status: z.enum(["pending", "completed", "failed", "cancelled"]).default("completed"),
});

export const exportUpdateSchema = z.object({
  status: z.enum(["pending", "completed", "failed", "cancelled"]),
});

export const favoriteSchema = z.object({
  templateId: z.string().min(1).max(80),
});

export function firstIssue(err: z.ZodError): string {
  const i = err.issues[0];
  return i ? `${i.path.join(".") || "input"}: ${i.message}` : "Invalid input";
}
