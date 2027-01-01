import { connectDb } from "@/lib/mongodb";
import { Project } from "@/models/Project";
import { apiError, apiOk, logError, parseJson, rateLimited, requireUser } from "@/lib/api";
import { serializeProject } from "@/lib/serialize";
import { firstIssue, objectIdSchema, projectUpdateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = rateLimited(`projects:get:${auth.userId}`, 180, 60_000);
  if (limited) return limited;
  const { id } = await ctx.params;
  if (!objectIdSchema.safeParse(id).success) return apiError(400, "Invalid project id.", "VALIDATION_ERROR");
  try {
    await connectDb();
    // Ownership is enforced in the query itself.
    const doc = await Project.findOne({ _id: id, userId: auth.userId }).lean();
    if (!doc) return apiError(404, "Project not found.", "NOT_FOUND");
    return apiOk({ project: serializeProject(doc as unknown as Record<string, unknown>) });
  } catch (err) {
    logError("projects:get", err);
    return apiError(503, "Cloud database is unavailable.", "DB_UNAVAILABLE");
  }
}

export async function PATCH(req: Request, ctx: Ctx) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = rateLimited(`projects:patch:${auth.userId}`, 240, 60_000);
  if (limited) return limited;
  const { id } = await ctx.params;
  if (!objectIdSchema.safeParse(id).success) return apiError(400, "Invalid project id.", "VALIDATION_ERROR");

  const parsed = projectUpdateSchema.safeParse(await parseJson(req));
  if (!parsed.success) return apiError(400, firstIssue(parsed.error), "VALIDATION_ERROR");
  const d = parsed.data;

  // Whitelist updatable fields. userId can never be changed by the client.
  const update: Record<string, unknown> = {};
  if (d.name !== undefined) update.name = d.name;
  if (d.description !== undefined) update.description = d.description;
  if (d.templateId !== undefined) update.templateId = d.templateId;
  if (d.aspectRatio !== undefined) update.aspectRatio = d.aspectRatio;
  if (d.duration !== undefined) update.duration = d.duration;
  if (d.fps !== undefined) update.fps = d.fps;
  if (d.canvas !== undefined) update.canvas = { width: d.canvas.width, height: d.canvas.height, background: d.canvas.background ?? {} };
  if (d.animationState !== undefined) update.animationState = d.animationState;
  if (d.layerState !== undefined) update.layerState = d.layerState;
  if (d.mediaReferences !== undefined) update.mediaReferences = d.mediaReferences;
  if (d.thumbnail !== undefined) update.thumbnail = d.thumbnail;
  if (d.folder !== undefined) update.folder = d.folder;
  if (d.favorite !== undefined) update.favorite = d.favorite;

  if (!Object.keys(update).length) return apiError(400, "No valid fields to update.", "VALIDATION_ERROR");

  try {
    await connectDb();
    const doc = await Project.findOneAndUpdate({ _id: id, userId: auth.userId }, { $set: update }, { new: true }).lean();
    if (!doc) return apiError(404, "Project not found.", "NOT_FOUND");
    return apiOk({ project: serializeProject(doc as unknown as Record<string, unknown>) });
  } catch (err) {
    logError("projects:patch", err);
    return apiError(503, "Cloud save failed. Your changes remain saved on this device.", "DB_UNAVAILABLE");
  }
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = rateLimited(`projects:delete:${auth.userId}`, 60, 60_000);
  if (limited) return limited;
  const { id } = await ctx.params;
  if (!objectIdSchema.safeParse(id).success) return apiError(400, "Invalid project id.", "VALIDATION_ERROR");
  try {
    await connectDb();
    const res = await Project.deleteOne({ _id: id, userId: auth.userId });
    if (res.deletedCount === 0) return apiError(404, "Project not found.", "NOT_FOUND");
    return apiOk({ ok: true });
  } catch (err) {
    logError("projects:delete", err);
    return apiError(503, "Cloud database is unavailable.", "DB_UNAVAILABLE");
  }
}
