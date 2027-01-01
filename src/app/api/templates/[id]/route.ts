import { apiError, apiOk, rateLimited } from "@/lib/api";
import { TEMPLATE_MAP, summarize } from "@/engine/templates";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const limited = rateLimited(`template:${ip}`, 300, 60_000);
  if (limited) return limited;
  const { id } = await ctx.params;
  const def = TEMPLATE_MAP.get(id);
  if (!def) return apiError(404, "Template not found.", "NOT_FOUND");
  return apiOk({ template: summarize(def) });
}
