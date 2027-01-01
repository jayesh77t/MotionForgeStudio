"use client";

import * as React from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { TEMPLATE_CATEGORIES, allTemplateSummaries, type TemplateSummary } from "@/engine/templates";
import { useFavorites } from "@/hooks/useFavorites";
import { cn } from "@/lib/utils";
import { TemplateCard } from "./TemplateCard";

export interface TemplateGalleryProps {
  templates?: TemplateSummary[];
  onUse?: (id: string) => void;
  activeId?: string;
  compact?: boolean;
  showCategoryFilter?: boolean;
  liveOnHover?: boolean;
}

export function TemplateGallery({ templates, onUse, activeId, compact = false, showCategoryFilter = true, liveOnHover = true }: TemplateGalleryProps) {
  const all = React.useMemo(() => templates ?? allTemplateSummaries(), [templates]);
  const [category, setCategory] = React.useState<string>("all");
  const [query, setQuery] = React.useState("");
  const [onlyFavorites, setOnlyFavorites] = React.useState(false);
  const { isFavorite, toggle } = useFavorites();

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((t) => {
      if (category !== "all" && t.category !== category) return false;
      if (onlyFavorites && !isFavorite(t.id)) return false;
      if (q && !t.name.toLowerCase().includes(q) && !t.description.toLowerCase().includes(q) && !t.categoryName.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [all, category, query, onlyFavorites, isFavorite]);

  const categories = TEMPLATE_CATEGORIES.filter((c) => all.some((t) => t.category === c.id));

  return (
    <div>
      {showCategoryFilter ? (
        <div className="mb-5 flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search templates…"
                className="h-9 w-full rounded-xl border border-line/80 bg-panel pl-9 pr-3 text-xs text-ink placeholder:text-muted/60 outline-none focus:border-accent/60 focus:ring-2 focus:ring-accent/20"
                aria-label="Search templates"
              />
            </div>
            <button
              type="button"
              onClick={() => setOnlyFavorites((v) => !v)}
              className={cn(
                "inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors",
                onlyFavorites ? "border-pink-400/50 bg-pink-400/10 text-pink-300" : "border-line/80 bg-panel text-muted hover:text-ink",
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" /> Favorites
            </button>
            <span className="ml-auto text-[11px] text-muted">
              {filtered.length} of {all.length} templates
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <CategoryChip label="All" count={all.length} active={category === "all"} onClick={() => setCategory("all")} />
            {categories.map((c) => (
              <CategoryChip
                key={c.id}
                label={c.name}
                count={all.filter((t) => t.category === c.id).length}
                active={category === c.id}
                onClick={() => setCategory(c.id)}
              />
            ))}
          </div>
        </div>
      ) : null}

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line px-6 py-14 text-center">
          <p className="text-sm font-medium text-ink">No templates match your filters</p>
          <p className="mt-1 text-xs text-muted">Try another category or clear the search.</p>
        </div>
      ) : (
        <div className={cn("grid gap-4", compact ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4")}>
          {filtered.map((t) => (
            <TemplateCard
              key={t.id}
              template={t}
              onUse={onUse}
              active={activeId === t.id}
              favorite={isFavorite(t.id)}
              onToggleFavorite={toggle}
              liveOnHover={liveOnHover}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function CategoryChip({ label, count, active, onClick }: { label: string; count: number; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-all",
        active ? "border-accent/60 bg-accent/15 text-white" : "border-line/70 bg-panel/60 text-muted hover:border-line hover:text-ink",
      )}
    >
      {label}
      <span className={cn("font-mono text-[10px]", active ? "text-accent-2" : "text-muted/60")}>{count}</span>
    </button>
  );
}
