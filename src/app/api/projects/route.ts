import { connectDb } from "@/lib/mongodb";
import { Project } from "@/models/Project";
import { apiError, apiOk, logError, parseJson, rateLimited, requireUser } from "@/lib/api";
import { projectSummary, serializeProject } from "@/lib/serialize";
import { firstIssue, projectCreateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = rateLimited(`projects:list:${auth.userId}`, 180, 60_000);
  if (limited) return limited;

  const url = new URL(req.url);
  const page = Math.max(1, Math.min(1000, Number(url.searchParams.get("page") ?? 1) || 1));
  const limit = Math.max(1, Math.min(50, Number(url.searchParams.get("limit") ?? 24) || 24));
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 80);
  const folder = (url.searchParams.get("folder") ?? "").trim().slice(0, 60);
  const sort = url.searchParams.get("sort") ?? "updated";
  const favorite = url.searchParams.get("favorite") === "1";

  const filter: Record<string, unknown> = { userId: auth.userId };
  if (q) {
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ name: rx }, { templateId: rx }];
  }
  if (folder) filter.folder = folder;
  if (favorite) filter.favorite = true;

  const sortSpec: Record<string, 1 | -1> =
    sort === "name" ? { name: 1 } : sort === "created" ? { createdAt: -1 } : { updatedAt: -1 };

  try {
    await connectDb();
    const [docs, total] = await Promise.all([
      Project.find(filter).sort(sortSpec).skip((page - 1) * limit).limit(limit).lean(),
      Project.countDocuments(filter),
    ]);
    return apiOk({
      projects: docs.map((d) => projectSummary(d as unknown as Record<string, unknown>)),
      total,
      page,
      limit,
    });
  } catch (err) {
    logError("projects:list", err);
    return apiError(503, "Cloud database is unavailable. Your local work is safe.", "DB_UNAVAILABLE");
  }
}

export async function POST(req: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = rateLimited(`projects:create:${auth.userId}`, 30, 60_000);
  if (limited) return limited;

  const parsed = projectCreateSchema.safeParse(await parseJson(req));
  if (!parsed.success) return apiError(400, firstIssue(parsed.error), "VALIDATION_ERROR");
  const data = parsed.data;

  try {
    await connectDb();
    const doc = await Project.create({
      userId: auth.userId,
      name: data.name,
      description: data.description ?? "",
      templateId: data.templateId,
      aspectRatio: data.aspectRatio,
      canvas: data.canvas ?? { width: 1920, height: 1080, background: (data.animationState as { background?: unknown } | undefined)?.background ?? {} },
      duration: data.duration,
      fps: data.fps,
      animationState: data.animationState ?? {},
      layerState: data.layerState ?? [],
      mediaReferences: data.mediaReferences ?? [],
      thumbnail: data.thumbnail ?? "",
      folder: data.folder ?? "",
      favorite: data.favorite ?? false,
    });
    return apiOk({ project: serializeProject(doc.toObject() as unknown as Record<string, unknown>) }, 201);
  } catch (err) {
    logError("projects:create", err);
    return apiError(503, "Cloud database is unavailable. Your project stays saved on this device.", "DB_UNAVAILABLE");
  }
}
