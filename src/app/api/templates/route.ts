import { apiError, apiOk, logError, rateLimited } from "@/lib/api";
import { isDbConfigured, connectDb } from "@/lib/mongodb";
import { Template } from "@/models/Template";
import { TEMPLATE_CATEGORIES, TEMPLATES, allTemplateSummaries, getTemplate, summarize } from "@/engine/templates";
import { ASPECTS } from "@/lib/validation";

export const dynamic = "force-dynamic";

let seeded = false;

async function ensureSeeded(): Promise<boolean> {
  if (!isDbConfigured()) return false;
  try {
    await connectDb();
    if (!seeded) {
      const ops = TEMPLATES.map((t) => {
        const s = summarize(t);
        return {
          updateOne: {
            filter: { templateId: t.id },
            update: {
              $set: {
                name: t.name,
                category: t.category,
                description: t.description,
                thumbnail: `/api/templates/${t.id}`,
                mediaSlots: t.slots,
                supportedAspectRatios: [...ASPECTS],
                defaultSettings: s.defaultSettings,
                supportedControls: t.controls,
                version: 1,
                isActive: true,
              },
              $setOnInsert: { templateId: t.id },
            },
            upsert: true,
          },
        };
      });
      if (ops.length) await Template.bulkWrite(ops, { ordered: false });
      seeded = true;
    }
    return true;
  } catch (err) {
    logError("templates:seed", err);
    return false;
  }
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  const limited = rateLimited(`templates:${ip}`, 300, 60_000);
  if (limited) return limited;

  const category = url.searchParams.get("category");
  const q = (url.searchParams.get("q") ?? "").trim().toLowerCase().slice(0, 80);
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1) || 1);
  const limit = Math.max(1, Math.min(100, Number(url.searchParams.get("limit") ?? 100) || 100));

  const source = url.searchParams.get("source") === "db" ? "db" : "static";

  if (source === "db") {
    const ok = await ensureSeeded();
    if (ok) {
      try {
        const docs = await Template.find({ isActive: true }).sort({ category: 1, name: 1 }).lean();
        if (docs.length) {
          const items = docs.map((d) => ({
            id: d.templateId,
            name: d.name,
            category: d.category,
            description: d.description,
            slots: d.mediaSlots,
            controls: d.supportedControls,
            defaultSettings: d.defaultSettings,
          }));
          return apiOk({ templates: items, total: items.length, source: "db" });
        }
      } catch (err) {
        logError("templates:db", err);
      }
    }
  }

  let items = allTemplateSummaries();
  if (category) items = items.filter((t) => t.category === category);
  if (q) items = items.filter((t) => t.name.toLowerCase().includes(q) || t.description.toLowerCase().includes(q));
  const total = items.length;
  const paged = items.slice((page - 1) * limit, page * limit);
  // Seed the DB in the background when configured.
  void ensureSeeded();
  return apiOk({ templates: paged, total, page, limit, source: "static" });
}
