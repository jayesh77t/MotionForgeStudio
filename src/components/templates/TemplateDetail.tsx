"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Heart, Images, Pause, Play, SlidersHorizontal } from "lucide-react";
import type { TemplateSummary } from "@/engine/templates";
import { categoryName } from "@/engine/templates";
import { LivePreview } from "./LivePreview";
import { TemplateCard } from "./TemplateCard";
import { useFavorites } from "@/hooks/useFavorites";
import { Badge, Button, SectionTitle } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

export function TemplateDetail({ template, related }: { template: TemplateSummary; related: TemplateSummary[] }) {
  const router = useRouter();
  const [paused, setPaused] = React.useState(false);
  const { isFavorite, toggle } = useFavorites();
  const favorite = isFavorite(template.id);

  const use = () => router.push(`/editor?template=${encodeURIComponent(template.id)}`);

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Link href="/templates" className="inline-flex items-center gap-1.5 text-xs text-muted transition-colors hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" /> All templates
      </Link>

      <div className="mt-5 grid gap-8 lg:grid-cols-[1.45fr_1fr]">
        {/* Live preview */}
        <div>
          <div className="relative overflow-hidden rounded-2xl border border-line/70 bg-panel p-2">
            <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-base-2">
              <LivePreview templateId={template.id} paused={paused} />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/70 to-transparent px-3 pb-2.5 pt-10">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-white/90">
                  {paused ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3 fill-white" />} Live 3D preview
                </span>
                <span className="font-mono text-[10px] text-white/70">{template.slots} media slots</span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 px-1 pb-0.5 pt-2.5">
              <Button size="xs" variant="secondary" onClick={() => setPaused((p) => !p)}>
                {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                {paused ? "Play preview" : "Pause preview"}
              </Button>
              <span className="text-[11px] text-muted">Default settings render here. Open the editor to make it yours.</span>
            </div>
          </div>
        </div>

        {/* Info */}
        <div className="flex flex-col gap-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="accent">{categoryName(template.category)}</Badge>
              {template.isNew ? <Badge tone="new">New</Badge> : null}
              <span className="rounded-full border border-line/70 px-2 py-0.5 font-mono text-[10px] text-muted">{template.id}</span>
            </div>
            <h1 className="mt-3 font-geist text-3xl font-semibold tracking-tight text-ink">{template.name}</h1>
            <p className="mt-2.5 text-sm leading-relaxed text-muted">{template.description}</p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <Stat icon={<Images className="h-3.5 w-3.5" />} label="Media slots" value={template.minSlots === template.maxSlots ? String(template.slots) : `${template.minSlots}–${template.maxSlots}`} />
            <Stat icon={<SlidersHorizontal className="h-3.5 w-3.5" />} label="Controls" value={String(template.controls.length)} />
            <Stat icon={<Play className="h-3.5 w-3.5" />} label="Default length" value="8s" />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button size="md" onClick={use} className="flex-1">
              Use this template <ArrowRight className="h-4 w-4" />
            </Button>
            <Button
              size="md"
              variant={favorite ? "secondary" : "outline"}
              onClick={() => toggle(template.id)}
              aria-pressed={favorite}
              className={cn(favorite && "border-pink-400/40 text-pink-300")}
            >
              <Heart className={cn("h-4 w-4", favorite && "fill-pink-400 text-pink-400")} /> {favorite ? "Saved" : "Favorite"}
            </Button>
          </div>

          <div className="rounded-2xl border border-line/70 bg-panel/70 p-4">
            <SectionTitle>Configurable controls</SectionTitle>
            <div className="flex flex-col divide-y divide-line/50">
              {template.controls.map((c) => (
                <div key={c.key} className="flex items-center justify-between gap-3 py-2 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{c.label}</p>
                    <p className="font-mono text-[10px] text-muted/70">
                      {c.min}
                      {c.unit ?? ""} → {c.max}
                      {c.unit ?? ""} · step {c.step}
                      {c.unit ?? ""}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-md bg-white/[0.04] px-2 py-1 font-mono text-[11px] text-accent-2">
                    {c.default}
                    {c.unit ?? ""}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-line/70 bg-base-2/60 p-4 text-[11px] leading-relaxed text-muted">
            <p className="mb-1 font-semibold text-ink">What you can change in the editor</p>
            <p>
              Every control above, plus card padding. Add rounded corners, borders and shadows. Use any aspect ratio from 16:9 to 9:16. Add text and logo layers. Export to MP4 or WebM up to 8K.
            </p>
          </div>
        </div>
      </div>

      {related.length > 0 ? (
        <section className="mt-14">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-2">More like this</p>
              <h2 className="mt-1.5 font-geist text-xl font-semibold tracking-tight text-ink">From the same category</h2>
            </div>
            <Link href="/templates" className="inline-flex items-center gap-1 text-xs font-semibold text-accent-2 hover:text-white">
              All templates <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((t) => (
              <TemplateCard key={t.id} template={t} favorite={isFavorite(t.id)} onToggleFavorite={toggle} />
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line/70 bg-panel/70 px-3 py-2.5">
      <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-muted">
        {icon} {label}
      </span>
      <p className="mt-1 font-geist text-lg font-semibold text-ink">{value}</p>
    </div>
  );
}
