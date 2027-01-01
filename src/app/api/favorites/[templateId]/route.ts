import { connectDb } from "@/lib/mongodb";
import { Favorite } from "@/models/Template";
import { apiError, apiOk, logError, rateLimited, requireUser } from "@/lib/api";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ templateId: string }> };

export async function DELETE(_req: Request, ctx: Ctx) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = rateLimited(`favorites:remove:${auth.userId}`, 120, 60_000);
  if (limited) return limited;
  const { templateId } = await ctx.params;
  if (!/^[a-z0-9-]{1,80}$/i.test(templateId)) return apiError(400, "Invalid template id.", "VALIDATION_ERROR");
  try {
    await connectDb();
    const fav = await Favorite.findOneAndUpdate(
      { userId: auth.userId },
      { $pull: { templateIds: templateId } },
      { new: true },
    ).lean();
    return apiOk({ templateIds: fav?.templateIds ?? [] });
  } catch (err) {
    logError("favorites:remove", err);
    return apiError(503, "Cloud database is unavailable.", "DB_UNAVAILABLE");
  }
}
