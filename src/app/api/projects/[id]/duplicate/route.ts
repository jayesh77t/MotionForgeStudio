import { connectDb } from "@/lib/mongodb";
import { Project } from "@/models/Project";
import { apiError, apiOk, logError, rateLimited, requireUser } from "@/lib/api";
import { serializeProject } from "@/lib/serialize";
import { objectIdSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: Request, ctx: Ctx) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = rateLimited(`projects:dup:${auth.userId}`, 30, 60_000);
  if (limited) return limited;
  const { id } = await ctx.params;
  if (!objectIdSchema.safeParse(id).success) return apiError(400, "Invalid project id.", "VALIDATION_ERROR");
  try {
    await connectDb();
    const src = await Project.findOne({ _id: id, userId: auth.userId }).lean();
    if (!src) return apiError(404, "Project not found.", "NOT_FOUND");
    const s = src as unknown as Record<string, unknown>;
    const copy = await Project.create({
      userId: auth.userId,
      name: `${String(s.name).slice(0, 110)} (copy)`,
      description: s.description ?? "",
      templateId: s.templateId,
      aspectRatio: s.aspectRatio,
      canvas: s.canvas,
      duration: s.duration,
      fps: s.fps,
      animationState: s.animationState,
      layerState: s.layerState ?? [],
      mediaReferences: s.mediaReferences ?? [],
      thumbnail: s.thumbnail ?? "",
      folder: s.folder ?? "",
      favorite: false,
    });
    return apiOk({ project: serializeProject(copy.toObject() as unknown as Record<string, unknown>) }, 201);
  } catch (err) {
    logError("projects:dup", err);
    return apiError(503, "Cloud database is unavailable.", "DB_UNAVAILABLE");
  }
}
