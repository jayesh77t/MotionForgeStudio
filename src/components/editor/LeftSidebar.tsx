"use client";

import * as React from "react";
import { ChevronDown, Eye, EyeOff, Image as ImageIcon, Type } from "lucide-react";
import { TEMPLATE_CATEGORIES, allTemplateSummaries, getTemplate, type TemplateSummary } from "@/engine/templates";
import { renderTemplateThumbnail, cachedTemplateThumbnail } from "@/engine/thumbnail";
import { useEditorStore } from "@/stores/editor-store";
import { cn } from "@/lib/utils";

type LeftTab = "templates" | "layers";

export function LeftSidebar() {
  const activeTab = useEditorStore((s) => s.activeTab);
  const setTab = useEditorStore((s) => s.setTab);
  const project = useEditorStore((s) => s.project);
  const tab: LeftTab = activeTab === "layers" ? "layers" : "templates";

  return (
    <div className="flex h-full min-h-0 flex-col bg-panel">
      <div className="shrink-0 px-3 pt-3">
        <div className="flex rounded-full bg-white/[0.04] p-1 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]">
          {(["templates", "layers"] as LeftTab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              aria-pressed={tab === t}
              className={cn(
                "flex-1 cursor-pointer rounded-full px-2.5 py-1 text-[12px] font-medium capitalize transition-colors",
                tab === t ? "bg-white/12 text-white" : "text-muted hover:text-ink",
              )}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto" data-lenis-prevent>
        {tab === "templates" ? <TemplatesPanel activeId={project?.templateId} /> : <LayersPanel />}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Templates list                                                      */
/* ------------------------------------------------------------------ */
function TemplateThumb({ id }: { id: string }) {
  const [thumb, setThumb] = React.useState<string | null>(() => cachedTemplateThumbnail(id));
  const ref = React.useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = React.useState(false);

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
      { rootMargin: "160px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);

  React.useEffect(() => {
    if (!visible || thumb) return;
    let cancelled = false;
    renderTemplateThumbnail(id)
      .then((data) => {
        if (!cancelled) setThumb(data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [visible, thumb, id]);

  return (
    <div ref={ref} className="h-9 w-16 shrink-0 overflow-hidden rounded-lg bg-white/[0.04] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]">
      {thumb ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={thumb} alt="" className="h-full w-full object-cover" draggable={false} />
      ) : (
        <div className="mf-shimmer h-full w-full" />
      )}
    </div>
  );
}

function TemplatesPanel({ activeId }: { activeId?: string }) {
  const applyTemplate = useEditorStore((s) => s.applyTemplate);
  const all = React.useMemo(() => allTemplateSummaries(), []);
  const [query, setQuery] = React.useState("");
  const [collapsed, setCollapsed] = React.useState<Record<string, boolean>>({});

  const q = query.trim().toLowerCase();
  const filtered = q ? all.filter((t) => t.name.toLowerCase().includes(q) || t.categoryName.toLowerCase().includes(q)) : all;
  const groups = TEMPLATE_CATEGORIES.map((c) => ({ category: c, items: filtered.filter((t) => t.category === c.id) })).filter((g) => g.items.length > 0);

  return (
    <div className="flex flex-col p-2">
      <div className="mb-2 px-1">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search templates"
          aria-label="Search templates"
          className="h-8 w-full rounded-full border-0 bg-white/[0.04] px-3 text-xs text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)] placeholder:text-white/35 outline-none focus:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.35)]"
        />
      </div>
      {groups.length === 0 ? (
        <p className="px-2 py-6 text-center text-[11px] text-[#6e6e73]">No templates match your search.</p>
      ) : (
        groups.map(({ category, items }) => {
          const open = !collapsed[category.id];
          return (
            <div key={category.id} className="mb-1">
              <button
                type="button"
                onClick={() => setCollapsed((c) => ({ ...c, [category.id]: !!open }))}
                aria-expanded={open}
                className="flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-[10px] font-medium uppercase tracking-widest text-[#6e6e73] transition-colors hover:text-muted"
              >
                <ChevronDown className={cn("h-3 w-3 transition-transform", !open && "-rotate-90")} />
                <span className="truncate">{category.name}</span>
                <span className="ml-auto tabular-nums">{items.length}</span>
              </button>
              {open ? (
                <div className="mt-0.5 flex flex-col gap-0.5">
                  {items.map((t) => (
                    <TemplateRow key={t.id} template={t} active={activeId === t.id} onUse={() => applyTemplate(t.id)} />
                  ))}
                </div>
              ) : null}
            </div>
          );
        })
      )}
    </div>
  );
}

function TemplateRow({ template, active, onUse }: { template: TemplateSummary; active: boolean; onUse: () => void }) {
  return (
    <button
      type="button"
      onClick={onUse}
      title={template.description}
      className={cn(
        "flex w-full cursor-pointer items-center gap-2.5 rounded-md p-1.5 text-left transition-colors",
        active ? "bg-white/10 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.16)]" : "text-ink hover:bg-white/[0.04]",
      )}
    >
      <TemplateThumb id={template.id} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-xs font-medium">{template.name}</span>
          {template.isNew ? <span className="shrink-0 rounded-full bg-white px-1.5 py-px text-[9px] font-semibold uppercase leading-none text-black">New</span> : null}
        </span>
        <span className="mt-0.5 block truncate text-[10px] text-[#6e6e73]">{template.slots} slots</span>
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Layers list                                                         */
/* ------------------------------------------------------------------ */
function LayersPanel() {
  const project = useEditorStore((s) => s.project);
  const selectedId = useEditorStore((s) => s.selectedLayerId);
  const selectLayer = useEditorStore((s) => s.selectLayer);
  const updateLayer = useEditorStore((s) => s.updateLayer);
  if (!project) return null;
  const def = getTemplate(project.templateId);
  const layers = [...project.animation.layers].reverse();

  return (
    <div className="flex flex-col p-2">
      <div className="flex h-8 items-center gap-2 rounded-md px-2 text-xs text-ink">
        <span className="h-3 w-3 shrink-0 rounded-sm border border-[#6e6e73]" />
        <span className="min-w-0 flex-1 truncate" title="Active template animation">
          {def.name}
        </span>
      </div>

      {layers.length === 0 ? (
        <p className="mt-2 px-2 text-[11px] leading-relaxed text-[#6e6e73]">
          Text and logo layers appear here. Add text or a logo from the Properties panel on the right.
        </p>
      ) : (
        layers.map((layer) => {
          const selected = selectedId === layer.id;
          const label = layer.type === "text" ? layer.text.trim().split("\n")[0] || "Empty text" : layer.name;
          return (
            <div
              key={layer.id}
              role="button"
              tabIndex={0}
              onClick={() => selectLayer(layer.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  selectLayer(layer.id);
                }
              }}
              className={cn(
                "group flex h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-xs outline-none transition-colors",
                selected ? "bg-white/12 text-white" : "text-ink hover:bg-base-2",
              )}
            >
              <span className={cn("shrink-0", layer.visible ? "text-muted" : "text-[#6e6e73]")}>
                {layer.type === "text" ? <Type className="h-3.5 w-3.5" /> : <ImageIcon className="h-3.5 w-3.5" />}
              </span>
              <span className={cn("min-w-0 flex-1 truncate", !layer.visible && "text-[#6e6e73]")}>{label}</span>
              <button
                type="button"
                title={layer.visible ? "Hide" : "Show"}
                aria-label={layer.visible ? "Hide layer" : "Show layer"}
                onClick={(e) => {
                  e.stopPropagation();
                  updateLayer(layer.id, { visible: !layer.visible }, "Toggle layer visibility");
                }}
                className={cn(
                  "flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded text-muted hover:text-white",
                  layer.visible && "opacity-0 group-hover:opacity-100",
                )}
              >
                {layer.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              </button>
            </div>
          );
        })
      )}

      <p className="mt-3 px-2 text-[10px] leading-relaxed text-[#6e6e73]">
        {layers.length} layer{layers.length === 1 ? "" : "s"} · media cards come from the template slots.
      </p>
    </div>
  );
}

export const SIDEBAR_TABS = [{ id: "templates", label: "Templates" }, { id: "layers", label: "Layers" }];
