"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Heart, Images, Play } from "lucide-react";
import type { TemplateSummary } from "@/engine/templates";
import { categoryName } from "@/engine/templates";
import { renderTemplateThumbnail, cachedTemplateThumbnail } from "@/engine/thumbnail";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/primitives";
import { LivePreview } from "./LivePreview";

export interface TemplateCardProps {
  template: TemplateSummary;
  onUse?: (id: string) => void;
  favorite?: boolean;
  onToggleFavorite?: (id: string) => void;
  liveOnHover?: boolean;
  active?: boolean;
  className?: string;
}

export function TemplateCard({ template, onUse, favorite, onToggleFavorite, liveOnHover = true, active, className }: TemplateCardProps) {
  const router = useRouter();
  const [thumb, setThumb] = React.useState<string | null>(() => cachedTemplateThumbnail(template.id));
  const [hovered, setHovered] = React.useState(false);
  const [visible, setVisible] = React.useState(false);
  const ref = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const el = ref.current;
    if (!el || visible) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "200px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);

  React.useEffect(() => {
    if (!visible || thumb) return;
    let cancelled = false;
    renderTemplateThumbnail(template.id)
      .then((data) => {
        if (!cancelled) setThumb(data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [visible, thumb, template.id]);

  const use = () => {
    if (onUse) onUse(template.id);
    else router.push(`/editor?template=${encodeURIComponent(template.id)}`);
  };

  return (
    <div
      ref={ref}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-2xl border bg-panel/90 transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-[0_18px_50px_-24px_rgba(0,0,0,0.9)]",
        active ? "border-accent/70 ring-2 ring-accent/30" : "border-line/70",
        className,
      )}
      onMouseEnter={() => liveOnHover && setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        onClick={use}
        className="relative block aspect-video w-full cursor-pointer overflow-hidden bg-base-2 text-left"
        aria-label={`Use template ${template.name}`}
      >
        {thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={thumb}
            alt=""
            className={cn("absolute inset-0 h-full w-full object-cover transition-all duration-500", hovered ? "scale-105 opacity-0" : "opacity-100 group-hover:scale-[1.03]")}
            draggable={false}
          />
        ) : (
          <div className="mf-shimmer absolute inset-0 flex items-center justify-center bg-base-2">
            <span className="text-[11px] text-muted/60">Rendering preview…</span>
          </div>
        )}
        {hovered && liveOnHover ? (
          <div className="absolute inset-0">
            <LivePreview templateId={template.id} />
          </div>
        ) : null}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-black/70 to-transparent px-3 pb-2 pt-8 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-white">
            <Play className="h-3 w-3 fill-white" /> Live preview
          </span>
          <span className="text-[11px] font-medium text-white/90">Click to use</span>
        </div>
        {template.isNew ? <Badge tone="new" className="absolute left-2.5 top-2.5 shadow-lg">New</Badge> : null}
      </button>

      {onToggleFavorite ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(template.id);
          }}
          aria-label={favorite ? "Remove from favorites" : "Add to favorites"}
          aria-pressed={favorite}
          className={cn(
            "absolute right-2.5 top-2.5 flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/10 bg-black/45 backdrop-blur transition-all hover:scale-110",
            favorite ? "text-pink-400" : "text-white/70 hover:text-white",
          )}
        >
          <Heart className={cn("h-3.5 w-3.5", favorite && "fill-pink-400")} />
        </button>
      ) : null}

      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="truncate text-[13px] font-semibold tracking-tight text-ink">{template.name}</h3>
          <span className="shrink-0 rounded-md bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-medium text-muted">{categoryName(template.category)}</span>
        </div>
        <p className="line-clamp-2 text-[11px] leading-relaxed text-muted">{template.description}</p>
        <div className="mt-auto flex items-center justify-between pt-1.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-muted">
            <Images className="h-3.5 w-3.5" /> {template.slots} slots
          </span>
          {onUse ? (
            <button
              type="button"
              onClick={use}
              className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-accent-2 transition-colors hover:text-white"
            >
              Use <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          ) : (
            <Link
              href={`/templates/${template.id}`}
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-accent-2 transition-colors hover:text-white"
            >
              Details <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
