import { connectDb } from "@/lib/mongodb";
import { ExportJob } from "@/models/Template";
import { apiError, apiOk, logError, parseJson, rateLimited, requireUser } from "@/lib/api";
import { exportUpdateSchema, firstIssue, objectIdSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: Ctx) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = rateLimited(`exports:patch:${auth.userId}`, 120, 60_000);
  if (limited) return limited;
  const { id } = await ctx.params;
  if (!objectIdSchema.safeParse(id).success) return apiError(400, "Invalid export id.", "VALIDATION_ERROR");
  const parsed = exportUpdateSchema.safeParse(await parseJson(req));
  if (!parsed.success) return apiError(400, firstIssue(parsed.error), "VALIDATION_ERROR");
  try {
    await connectDb();
    const doc = await ExportJob.findOneAndUpdate(
      { _id: id, userId: auth.userId },
      { $set: { status: parsed.data.status } },
      { new: true },
    ).lean();
    if (!doc) return apiError(404, "Export record not found.", "NOT_FOUND");
    return apiOk({ ok: true });
  } catch (err) {
    logError("exports:patch", err);
    return apiError(503, "Cloud database is unavailable.", "DB_UNAVAILABLE");
  }
}
