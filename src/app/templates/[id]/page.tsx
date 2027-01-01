import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { TemplateDetail } from "@/components/templates/TemplateDetail";
import { TEMPLATES, TEMPLATE_MAP, allTemplateSummaries, summarize } from "@/engine/templates";

export function generateStaticParams() {
  return TEMPLATES.map((t) => ({ id: t.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const def = TEMPLATE_MAP.get(id);
  if (!def) return { title: "Template not found — MotionForge Studio" };
  return {
    title: `${def.name} — MotionForge Studio`,
    description: def.description,
  };
}

export default async function TemplateDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const def = TEMPLATE_MAP.get(id);
  if (!def) notFound();
  const template = summarize(def);
  const related = allTemplateSummaries()
    .filter((t) => t.category === def.category && t.id !== def.id)
    .slice(0, 4);

  return (
    <div className="min-h-screen bg-base">
      <SiteHeader />
      <TemplateDetail template={template} related={related} />
      <SiteFooter />
    </div>
  );
}
