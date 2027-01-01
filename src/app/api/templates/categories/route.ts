import { apiOk, rateLimited } from "@/lib/api";
import { TEMPLATE_CATEGORIES, TEMPLATES } from "@/engine/templates";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const limited = rateLimited(`template-cats:${ip}`, 120, 60_000);
  if (limited) return limited;
  const categories = TEMPLATE_CATEGORIES.map((c) => ({
    ...c,
    templateCount: TEMPLATES.filter((t) => t.category === c.id).length,
  }));
  return apiOk({ categories });
}
