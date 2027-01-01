import { connectDb } from "@/lib/mongodb";
import { Favorite } from "@/models/Template";
import { apiError, apiOk, logError, parseJson, rateLimited, requireUser } from "@/lib/api";
import { favoriteSchema, firstIssue } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = rateLimited(`favorites:get:${auth.userId}`, 120, 60_000);
  if (limited) return limited;
  try {
    await connectDb();
    const fav = await Favorite.findOne({ userId: auth.userId }).lean();
    return apiOk({ templateIds: fav?.templateIds ?? [] });
  } catch (err) {
    logError("favorites:get", err);
    return apiError(503, "Cloud database is unavailable.", "DB_UNAVAILABLE");
  }
}

export async function POST(req: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = rateLimited(`favorites:add:${auth.userId}`, 120, 60_000);
  if (limited) return limited;
  const parsed = favoriteSchema.safeParse(await parseJson(req));
  if (!parsed.success) return apiError(400, firstIssue(parsed.error), "VALIDATION_ERROR");
  try {
    await connectDb();
    const fav = await Favorite.findOneAndUpdate(
      { userId: auth.userId },
      { $addToSet: { templateIds: parsed.data.templateId }, $setOnInsert: { userId: auth.userId } },
      { upsert: true, new: true },
    ).lean();
    return apiOk({ templateIds: fav?.templateIds ?? [parsed.data.templateId] });
  } catch (err) {
    logError("favorites:add", err);
    return apiError(503, "Cloud database is unavailable.", "DB_UNAVAILABLE");
  }
}
