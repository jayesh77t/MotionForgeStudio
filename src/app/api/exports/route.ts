import { connectDb } from "@/lib/mongodb";
import { ExportJob } from "@/models/Template";
import { apiError, apiOk, logError, parseJson, rateLimited, requireUser } from "@/lib/api";
import { exportCreateSchema, firstIssue } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = rateLimited(`exports:list:${auth.userId}`, 120, 60_000);
  if (limited) return limited;
  const url = new URL(req.url);
  const limit = Math.max(1, Math.min(100, Number(url.searchParams.get("limit") ?? 30) || 30));
  try {
    await connectDb();
    const docs = await ExportJob.find({ userId: auth.userId }).sort({ createdAt: -1 }).limit(limit).lean();
    return apiOk({
      exports: docs.map((d) => ({
        _id: String(d._id),
        projectId: d.projectId ? String(d.projectId) : null,
        projectName: d.projectName,
        format: d.format,
        resolution: d.resolution,
        frameRate: d.frameRate,
        duration: d.duration,
        status: d.status,
        width: d.width,
        height: d.height,
        createdAt: d.createdAt,
      })),
    });
  } catch (err) {
    logError("exports:list", err);
    return apiError(503, "Cloud database is unavailable.", "DB_UNAVAILABLE");
  }
}

export async function POST(req: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = rateLimited(`exports:create:${auth.userId}`, 60, 60_000);
  if (limited) return limited;
  const parsed = exportCreateSchema.safeParse(await parseJson(req));
  if (!parsed.success) return apiError(400, firstIssue(parsed.error), "VALIDATION_ERROR");
  const d = parsed.data;
  try {
    await connectDb();
    const doc = await ExportJob.create({
      userId: auth.userId,
      projectId: d.projectId ?? null,
      projectName: d.projectName,
      format: d.format,
      resolution: d.resolution,
      frameRate: d.frameRate,
      duration: d.duration,
      status: d.status,
      width: d.width ?? 0,
      height: d.height ?? 0,
    });
    return apiOk({ export: { _id: String(doc._id) } }, 201);
  } catch (err) {
    logError("exports:create", err);
    return apiError(503, "Cloud database is unavailable. The export itself is not affected.", "DB_UNAVAILABLE");
  }
}
