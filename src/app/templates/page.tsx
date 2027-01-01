import type { Metadata } from "next";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { TemplateGallery } from "@/components/templates/TemplateGallery";

export const metadata: Metadata = {
  title: "Templates — MotionForge Studio",
  description: "Browse 74 procedural 3D motion templates across 9 categories. Hover any card for a live preview.",
};

export default function TemplatesPage() {
  return (
    <div className="min-h-screen bg-base">
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-8 max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-2">Template library</p>
          <h1 className="mt-2 font-geist text-3xl font-semibold tracking-tight text-ink sm:text-4xl">74 motion templates. One editor.</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Each template is a real 3D scene with its own motion logic and its own set of controls. Click a card to open it in the editor. Hover to watch it move.
          </p>
        </div>
        <TemplateGallery />
      </main>
      <SiteFooter />
    </div>
  );
}
