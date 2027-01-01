import { NextResponse } from "next/server";
import { connectDb } from "@/lib/mongodb";
import { User } from "@/models/User";
import { Project } from "@/models/Project";
import { ExportJob, Favorite } from "@/models/Template";
import { apiError, apiOk, logError, parseJson, rateLimited, requireUser } from "@/lib/api";
import { firstIssue, profileUpdateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = rateLimited(`profile:get:${auth.userId}`, 120, 60_000);
  if (limited) return limited;
  try {
    await connectDb();
    const user = await User.findById(auth.userId).select("name email image preferences createdAt").lean();
    if (!user) return apiError(404, "Account not found. Sign in again.", "NOT_FOUND");
    return apiOk({ profile: { ...user, _id: String(user._id) } });
  } catch (err) {
    logError("profile:get", err);
    return apiError(500, "Could not load your profile.", "SERVER_ERROR");
  }
}

export async function PATCH(req: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = rateLimited(`profile:patch:${auth.userId}`, 30, 60_000);
  if (limited) return limited;
  const body = await parseJson(req);
  const parsed = profileUpdateSchema.safeParse(body);
  if (!parsed.success) return apiError(400, firstIssue(parsed.error), "VALIDATION_ERROR");
  try {
    await connectDb();
    const update: Record<string, unknown> = {};
    if (parsed.data.name !== undefined) update.name = parsed.data.name;
    if (parsed.data.preferences) {
      for (const [k, v] of Object.entries(parsed.data.preferences)) {
        if (v !== undefined) update[`preferences.${k}`] = v;
      }
    }
    const user = await User.findOneAndUpdate({ _id: auth.userId }, { $set: update }, { new: true })
      .select("name email image preferences createdAt")
      .lean();
    if (!user) return apiError(404, "Account not found.", "NOT_FOUND");
    return apiOk({ profile: { ...user, _id: String(user._id) } });
  } catch (err) {
    logError("profile:patch", err);
    return apiError(500, "Could not save your profile.", "SERVER_ERROR");
  }
}

/** Account deletion: removes the user record and all cloud data owned by the user. */
export async function DELETE() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;
  const limited = rateLimited(`profile:delete:${auth.userId}`, 5, 60_000);
  if (limited) return limited;
  try {
    await connectDb();
    await Promise.all([
      Project.deleteMany({ userId: auth.userId }),
      ExportJob.deleteMany({ userId: auth.userId }),
      Favorite.deleteMany({ userId: auth.userId }),
      User.deleteOne({ _id: auth.userId }),
    ]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    logError("profile:delete", err);
    return apiError(500, "Could not delete the account. Try again.", "SERVER_ERROR");
  }
}
