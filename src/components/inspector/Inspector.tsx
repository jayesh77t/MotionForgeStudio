"use client";

import * as React from "react";
import {
  ChevronDown,
  Copy,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Minus,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import type { LogoLayer, TextAnimPreset, TextLayer } from "@/types/animation";
import type { TemplateDef } from "@/engine/templates/types";
import { getTemplate } from "@/engine/templates";
import { PADDING_CONTROL, defaultPadding } from "@/engine/universal";
import { ASPECT_RATIOS, FRAME_RATES } from "@/lib/aspect";
import { useEditorStore } from "@/stores/editor-store";
import { useMediaStore } from "@/stores/media-store";
import { FONT_STACKS } from "@/engine/export/overlay2d";
import { Select, Slider, Switch } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { KeyColor, KeySlider } from "./PropertyRow";
import { BackgroundPanel } from "@/components/editor/BackgroundPanel";

type PanelTab = "style" | "frame" | "media" | "timing" | "text" | "logo";

const PANEL_TABS: { id: PanelTab; label: string }[] = [
  { id: "style", label: "Style" },
  { id: "frame", label: "Frame" },
  { id: "media", label: "Media" },
  { id: "timing", label: "Timing" },
  { id: "text", label: "Text" },
  { id: "logo", label: "Logo" },
];

const TEXT_ANIMS: { id: TextAnimPreset; label: string }[] = [
  { id: "none", label: "None" },
  { id: "fadeIn", label: "Fade in" },
  { id: "fadeOut", label: "Fade out" },
  { id: "slideUp", label: "Slide up" },
  { id: "slideDown", label: "Slide down" },
  { id: "scaleReveal", label: "Scale reveal" },
  { id: "blurReveal", label: "Blur reveal" },
  { id: "typewriter", label: "Typewriter" },
  { id: "trackingReveal", label: "Tracking reveal" },
  { id: "pop", label: "Pop" },
];

function sampleSrc(i: number): string {
  return `/samples/sample-${String((i % 12) + 1).padStart(2, "0")}.jpg`;
}

/* ------------------------------------------------------------------ */
/* Right panel                                                         */
/* ------------------------------------------------------------------ */
export function Inspector() {
  const project = useEditorStore((s) => s.project);
  const selectedId = useEditorStore((s) => s.selectedLayerId);
  const [tab, setTab] = React.useState<PanelTab>("style");

  const layers = project?.animation.layers ?? [];
  const selected = layers.find((l) => l.id === selectedId) ?? null;

  // Jump to the matching tab when a layer gets selected on the canvas or layer list.
  React.useEffect(() => {
    if (!selectedId) return;
    const layer = useEditorStore.getState().project?.animation.layers.find((l) => l.id === selectedId);
    if (layer?.type === "text") setTab("text");
    else if (layer?.type === "logo") setTab("logo");
  }, [selectedId]);

  if (!project) return null;
  const def = getTemplate(project.templateId);
  const textCount = layers.filter((l) => l.type === "text").length;
  const hasLogo = layers.some((l) => l.type === "logo");

  const badges: Partial<Record<PanelTab, string | undefined>> = {
    frame: project.aspectRatio,
    media: String(project.slots.length),
    timing: `${project.animation.timing.duration}s`,
    text: textCount ? String(textCount) : undefined,
    logo: hasLogo ? "1" : undefined,
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-panel">
      {/* Sticky pill tabs */}
      <div className="sticky top-0 z-10 shrink-0 border-b border-line bg-panel px-3 py-2.5">
        <div className="flex gap-0.5 overflow-x-auto rounded-full bg-base-2 p-1 ring-1 ring-white/10 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {PANEL_TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                aria-pressed={active}
                className={cn(
                  "flex shrink-0 cursor-pointer items-center rounded-full px-3 py-1.5 text-[12px] transition-colors",
                  active ? "bg-white/12 text-white" : "text-muted hover:text-ink",
                )}
              >
                {t.label}
                {badges[t.id] ? (
                  <span className={cn("ml-1.5 tabular-nums text-[10px]", active ? "text-white/70" : "text-[#6e6e73]")}>{badges[t.id]}</span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pb-6" data-lenis-prevent>
        {tab === "style" ? <StyleTab /> : null}
        {tab === "frame" ? <FrameTab /> : null}
        {tab === "media" ? <MediaTab /> : null}
        {tab === "timing" ? <TimingTab /> : null}
        {tab === "text" ? <TextTab /> : null}
        {tab === "logo" ? <LogoTab /> : null}
      </div>

      {/* Keep the inspector aware of selection even when the tab changes */}
      <span className="sr-only" aria-live="polite">
        {selected ? `Selected layer ${selected.name}` : `${def.name} settings`}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Style tab                                                           */
/* ------------------------------------------------------------------ */
function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-line px-4 py-4">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h3 className="text-[11px] font-semibold uppercase tracking-widest text-[#6e6e73]">{title}</h3>
        {hint ? <span className="truncate text-[10px] text-[#6e6e73]">{hint}</span> : null}
      </div>
      {children}
    </section>
  );
}

const CARD_RATIOS: { value: string; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: "1:1", label: "1:1" },
  { value: "4:3", label: "4:3" },
  { value: "3:4", label: "3:4" },
  { value: "4:5", label: "4:5" },
  { value: "16:9", label: "16:9" },
  { value: "9:16", label: "9:16" },
];

function StyleTab() {
  const project = useEditorStore((s) => s.project);
  const resetTemplate = useEditorStore((s) => s.resetTemplate);
  if (!project) return null;
  const def = getTemplate(project.templateId);
  const anim = project.animation;
  const raw = anim.params as Record<string, number | string>;
  const setParam = (key: string, value: number | string) => useEditorStore.getState().setParam(key, value);

  const ratio = String(raw.cardAspect ?? "1:1");
  const isShadowKey = (k: string) => /^shadow/i.test(k);
  const isGlassKey = (k: string) => /^glass/i.test(k);
  const isCardKey = (k: string) =>
    /^(padding|cornerRadius|gap|inset|cardSize|overlap|width|height|spacing|zoom|rowGap|colGap|columns|rows|tileSize|cardWidth)/i.test(k);

  const controls = def.controls;
  const shadowControls = controls.filter((c) => isShadowKey(c.key));
  const glassControls = controls.filter((c) => isGlassKey(c.key));
  const cardControls = controls.filter(
    (c) => !isShadowKey(c.key) && !isGlassKey(c.key) && c.key !== "padding" && isCardKey(c.key),
  );
  const motionControls = controls.filter(
    (c) => !isShadowKey(c.key) && !isGlassKey(c.key) && c.key !== "padding" && !isCardKey(c.key),
  );
  const paddingControl = controls.find((c) => c.key === "padding") ?? {
    ...PADDING_CONTROL,
    default: defaultPadding(project.templateId),
  };
  const shadowOn = Number(raw.shadowEnabled ?? 0) === 1;
  const glassOn = Number(raw.glassEnabled ?? 0) === 1;

  const renderSlider = (c: TemplateDef["controls"][number]) => (
    <KeySlider
      key={c.key}
      label={c.label}
      value={Number(raw[c.key] ?? c.default)}
      min={c.min}
      max={c.max}
      step={c.step}
      unit={c.unit}
      target="param"
      property={c.key}
      trackLabel={c.label}
      onChange={(v) => setParam(c.key, v)}
      onReset={() => useEditorStore.getState().setParams({ [c.key]: c.default }, `Reset ${c.label}`)}
    />
  );

  return (
    <div>
      <Section title="Card ratio" hint="Card shape">
        <div className="grid grid-cols-4 gap-1 rounded-lg bg-base-2 p-1">
          {CARD_RATIOS.map((r) => {
            const active = ratio === r.value;
            return (
              <button
                key={r.value}
                type="button"
                onClick={() => setParam("cardAspect", r.value)}
                aria-pressed={active}
                className={cn(
                  "cursor-pointer rounded-md px-1 py-1.5 text-[11px] font-medium transition-colors",
                  active ? "bg-white/12 text-white ring-1 ring-white/10" : "text-muted hover:text-ink",
                )}
              >
                {r.label}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Background">
        <BackgroundPanel />
      </Section>

      <Section title="Card">
        <div className="flex flex-col gap-3">
          {renderSlider(paddingControl)}
          {cardControls.map(renderSlider)}
        </div>
      </Section>

      {shadowControls.length ? (
        <Section title="Shadow">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs text-muted">Enable shadow</span>
            <Switch checked={shadowOn} onChange={(v) => setParam("shadowEnabled", v ? 1 : 0)} ariaLabel="Enable shadow" />
          </div>
          <div className="flex flex-col gap-3">{shadowControls.map(renderSlider)}</div>
        </Section>
      ) : null}

      {glassControls.length ? (
        <Section title="Glass edges">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs text-muted">Enable glass edges</span>
            <Switch checked={glassOn} onChange={(v) => setParam("glassEnabled", v ? 1 : 0)} ariaLabel="Enable glass edges" />
          </div>
          <div className="flex flex-col gap-3">{glassControls.map(renderSlider)}</div>
        </Section>
      ) : null}

      {motionControls.length ? (
        <Section title="Motion">
          <div className="flex flex-col gap-3">{motionControls.map(renderSlider)}</div>
        </Section>
      ) : null}

      <div className="px-4 pt-4">
        <button
          type="button"
          onClick={resetTemplate}
          className="w-full cursor-pointer rounded-full border border-line bg-base-2 px-2.5 py-2 text-[11px] font-medium text-muted transition-colors hover:bg-white/10 hover:text-ink"
        >
          Reset settings
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Frame tab                                                           */
/* ------------------------------------------------------------------ */
function FrameTab() {
  const project = useEditorStore((s) => s.project);
  if (!project) return null;
  return (
    <div className="px-4 py-4">
      <div className="grid grid-cols-6 gap-1 rounded-lg bg-base-2 p-1">
        {ASPECT_RATIOS.map((a) => {
          const ratio = a.w / a.h;
          const w = ratio >= 1 ? 22 : 22 * ratio;
          const h = ratio >= 1 ? 22 / ratio : 22;
          const active = project.aspectRatio === a.id;
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => useEditorStore.getState().setAspect(a.id)}
              title={`${a.label} — ${a.hint}`}
              aria-pressed={active}
              className={cn(
                "flex cursor-pointer flex-col items-center gap-1.5 rounded-md py-2 transition-colors",
                active ? "bg-panel text-white ring-1 ring-white/10" : "text-[#6e6e73] hover:text-ink",
              )}
            >
              <span className="flex h-[22px] items-center">
                <span className="block rounded-[3px] border border-current" style={{ width: w, height: h }} />
              </span>
              <span className="text-[10px] font-medium">{a.id}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1.5">
          <span className="text-xs text-muted">Width</span>
          <CanvasDimensionInput which="width" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-xs text-muted">Height</span>
          <CanvasDimensionInput which="height" />
        </label>
      </div>

      <div className="mt-4 flex flex-col gap-1.5">
        <span className="text-xs text-muted">Frame rate</span>
        <Select value={String(project.fps)} onChange={(e) => useEditorStore.getState().setFps(Number(e.target.value))} aria-label="Frame rate" className="h-9 rounded-md border-line bg-base-2">
          {FRAME_RATES.map((f) => (
            <option key={f} value={f}>
              {f} fps
            </option>
          ))}
          {!FRAME_RATES.includes(project.fps as (typeof FRAME_RATES)[number]) ? <option value={project.fps}>{project.fps} fps</option> : null}
        </Select>
      </div>
    </div>
  );
}

function CanvasDimensionInput({ which }: { which: "width" | "height" }) {
  const project = useEditorStore((s) => s.project);
  const setCanvasSize = useEditorStore((s) => s.setCanvasSize);
  const value = project ? project[which] : 1920;
  const [draft, setDraft] = React.useState<string | null>(null);
  const commit = (raw: string) => {
    const n = Number(raw);
    setDraft(null);
    if (!Number.isFinite(n) || !project) return;
    if (which === "width") setCanvasSize(n, project.height);
    else setCanvasSize(project.width, n);
  };
  return (
    <input
      type="number"
      value={draft ?? String(value)}
      onFocus={(e) => {
        setDraft(String(value));
        e.currentTarget.select();
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={(e) => commit(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
      }}
      className="h-9 w-full rounded-md border border-line bg-base-2 px-2.5 font-mono text-xs text-ink outline-none focus:border-accent"
      aria-label={which === "width" ? "Canvas width" : "Canvas height"}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Media tab                                                           */
/* ------------------------------------------------------------------ */
function MediaTab() {
  const project = useEditorStore((s) => s.project);
  const metas = useMediaStore((s) => s.metas);
  const addFiles = useMediaStore((s) => s.addFiles);
  const setMediaCount = useEditorStore((s) => s.setMediaCount);
  const setSlotMedia = useEditorStore((s) => s.setSlotMedia);
  const updateSlotSettings = useEditorStore((s) => s.updateSlotSettings);
  const swapSlots = useEditorStore((s) => s.swapSlots);
  const toast = useEditorStore((s) => s.toast);
  const [selectedSlot, setSelectedSlot] = React.useState(0);
  const [clearOpen, setClearOpen] = React.useState(false);
  const dragSlot = React.useRef<number | null>(null);
  const inputs = React.useRef<Record<number, HTMLInputElement | null>>({});
  const [busySlot, setBusySlot] = React.useState<number | null>(null);

  if (!project) return null;
  const def = getTemplate(project.templateId);
  const metaMap = new Map(metas.map((m) => [m.id, m]));
  const usable = metas.filter((m) => m.kind !== "logo" && (m.mime.startsWith("image/") || m.mime.startsWith("video/")));
  const slot = project.slots.find((s) => s.index === selectedSlot) ?? project.slots[0];
  const slotMeta = slot?.mediaId ? metaMap.get(slot.mediaId) : undefined;

  const uploadToSlot = async (index: number, files: File[]) => {
    if (!files.length) return;
    setBusySlot(index);
    try {
      const res = await addFiles(files.slice(0, 1), "card");
      for (const err of res.errors) toast(err, "error");
      const meta = res.added[0];
      if (meta) {
        setSlotMedia(index, meta.id);
        setSelectedSlot(index);
        toast("Media added to the slot", "success");
      }
    } finally {
      setBusySlot(null);
    }
  };

  const clearAll = () => {
    for (const s of project.slots) setSlotMedia(s.index, null);
    setClearOpen(false);
  };

  return (
    <div className="px-4 py-4">
      {/* Number of images */}
      <div className="mb-2 flex items-center justify-between rounded-md border border-line bg-panel px-2.5 py-1.5">
        <span className="text-xs text-muted">Number of images</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMediaCount(project.slots.length - 1)}
            disabled={project.slots.length <= def.minSlots}
            title="Fewer images"
            aria-label="Fewer images"
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded bg-base-2 text-ink transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Minus className="h-3 w-3" />
          </button>
          <span className="min-w-4 text-center tabular-nums text-xs text-ink">{project.slots.length}</span>
          <button
            type="button"
            onClick={() => setMediaCount(project.slots.length + 1)}
            disabled={project.slots.length >= def.maxSlots}
            title="More images"
            aria-label="More images"
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded bg-base-2 text-ink transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Slot list */}
      <div className="flex flex-col gap-1.5">
        {project.slots.map((s) => {
          const meta = s.mediaId ? metaMap.get(s.mediaId) : undefined;
          const selected = slot && s.index === slot.index;
          const isVideo = meta?.mime.startsWith("video/");
          return (
            <div
              key={s.index}
              draggable
              onDragStart={(e) => {
                dragSlot.current = s.index;
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/x-slot", String(s.index));
              }}
              onDragOver={(e) => {
                if (dragSlot.current !== null) e.preventDefault();
              }}
              onDrop={(e) => {
                const from = dragSlot.current;
                dragSlot.current = null;
                if (from === null || from === s.index) return;
                e.preventDefault();
                swapSlots(from, s.index);
              }}
              onClick={() => setSelectedSlot(s.index)}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-md p-1.5 transition-colors",
                selected ? "bg-base-2 ring-1 ring-white/10" : "hover:bg-base-2/60",
              )}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  inputs.current[s.index]?.click();
                }}
                title={meta ? "Replace media" : "Add image or video"}
                aria-label={`Slot ${s.index + 1}: ${meta ? "replace media" : "add image or video"}`}
                className="relative h-[52px] w-[74px] shrink-0 cursor-pointer overflow-hidden rounded-md bg-base-2 ring-1 ring-line"
              >
                {meta?.thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={meta.thumb} alt="" className="h-full w-full object-cover" draggable={false} />
                ) : meta ? (
                  <span className="flex h-full w-full items-center justify-center text-muted">
                    {isVideo ? <Film className="h-4 w-4" /> : <ImageIcon className="h-4 w-4" />}
                  </span>
                ) : (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={sampleSrc(s.index)} alt="" className="h-full w-full object-cover opacity-55" draggable={false} />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/30 text-base text-white/85">+</span>
                  </>
                )}
                {isVideo ? <span className="absolute bottom-0.5 right-0.5 rounded bg-black/70 px-1 text-[9px] font-semibold text-white">VID</span> : null}
                {busySlot === s.index ? <span className="absolute inset-0 flex items-center justify-center bg-black/60 text-[10px] text-white">…</span> : null}
              </button>

              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium text-ink">Slot {s.index + 1}</div>
                <div className="truncate text-[11px] text-[#6e6e73]">
                  {busySlot === s.index ? "Uploading…" : meta ? (isVideo ? "Video set" : "Image set") : "Drop or click to add"}
                </div>
              </div>

              {meta ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSlotMedia(s.index, null);
                  }}
                  title="Clear slot"
                  aria-label={`Clear slot ${s.index + 1}`}
                  className="cursor-pointer rounded-md px-2 py-1 text-xs text-[#6e6e73] transition-colors hover:bg-base-2 hover:text-ink"
                >
                  ✕
                </button>
              ) : null}

              <input
                ref={(el) => {
                  inputs.current[s.index] = el;
                }}
                type="file"
                accept="image/*,video/*"
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  e.target.value = "";
                  void uploadToSlot(s.index, files);
                }}
              />
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => setClearOpen(true)}
        className="mt-3 w-full cursor-pointer rounded-full border border-line bg-base-2 px-2.5 py-1.5 text-[11px] font-medium text-muted transition-colors hover:bg-white/10 hover:text-ink"
      >
        Clear images
      </button>

      {clearOpen ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Clear all images">
          <div className="w-full max-w-sm rounded-2xl border border-line bg-panel p-5 shadow-2xl">
            <p className="mb-2 text-sm font-semibold text-ink">Clear all images?</p>
            <p className="mb-5 text-xs leading-relaxed text-muted">This removes every uploaded image from all slots. This can&apos;t be undone.</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setClearOpen(false)} className="cursor-pointer rounded-lg px-4 py-2 text-sm text-muted hover:bg-base-2">
                Cancel
              </button>
              <button type="button" onClick={clearAll} className="cursor-pointer rounded-lg bg-danger px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90">
                Clear images
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Selected slot settings */}
      {slot ? (
        <div className="mt-4 border-t border-line pt-4">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-[#6e6e73]">Slot {slot.index + 1} fit</p>
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center gap-2">
              <span className="w-14 shrink-0 text-xs text-muted">Fit</span>
              <Select
                value={slot.fit ?? "cover"}
                onChange={(e) => updateSlotSettings(slot.index, { fit: e.target.value as "cover" | "contain" | "fill" })}
                className="h-8 rounded-md border-line bg-base-2 text-xs"
                aria-label="Media fit"
              >
                <option value="cover">Cover (crop)</option>
                <option value="contain">Contain (letterbox)</option>
                <option value="fill">Fill (stretch)</option>
              </Select>
            </div>
            <KeySlider label="Zoom" value={slot.zoom ?? 1} min={0.5} max={2.5} step={0.01} allowKeyframe={false} onChange={(v) => updateSlotSettings(slot.index, { zoom: v })} />
            <KeySlider label="Offset X" value={slot.offsetX ?? 0} min={-1} max={1} step={0.01} allowKeyframe={false} onChange={(v) => updateSlotSettings(slot.index, { offsetX: v })} />
            <KeySlider label="Offset Y" value={slot.offsetY ?? 0} min={-1} max={1} step={0.01} allowKeyframe={false} onChange={(v) => updateSlotSettings(slot.index, { offsetY: v })} />
            <KeySlider label="Rotation" value={slot.rotation ?? 0} min={-180} max={180} step={1} unit="°" allowKeyframe={false} onChange={(v) => updateSlotSettings(slot.index, { rotation: v })} />
          </div>
          {slotMeta ? (
            <p className="pt-2 font-mono text-[10px] text-[#6e6e73]">
              {slotMeta.name} · {slotMeta.width}×{slotMeta.height}
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Media library */}
      {usable.length > 0 ? (
        <div className="mt-4 border-t border-line pt-4">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-[#6e6e73]">Library</p>
          <div className="grid grid-cols-4 gap-1.5">
            {usable.map((m) => (
              <button
                key={m.id}
                type="button"
                title={`${m.name} — place in slot ${(slot?.index ?? 0) + 1}`}
                onClick={() => {
                  if (!slot) return;
                  setSlotMedia(slot.index, m.id);
                  const nextEmpty = project.slots.find((s) => s.index > slot.index && !s.mediaId);
                  setSelectedSlot(nextEmpty ? nextEmpty.index : slot.index);
                }}
                className="relative aspect-square cursor-pointer overflow-hidden rounded-md border border-line bg-base-2 transition-all hover:border-white/40"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {m.thumb ? <img src={m.thumb} alt={m.name} className="absolute inset-0 h-full w-full object-cover" /> : <span className="absolute inset-0 flex items-center justify-center text-[10px] text-muted">File</span>}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Timing tab                                                          */
/* ------------------------------------------------------------------ */
function TimingTab() {
  const project = useEditorStore((s) => s.project);
  const setTiming = useEditorStore((s) => s.setTiming);
  if (!project) return null;
  const anim = project.animation;
  const duration = anim.timing.duration;
  return (
    <div className="px-4 py-3">
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <span className="text-xs text-muted">Loop duration</span>
        <span className="tabular-nums text-[11px] text-muted">{duration}s</span>
      </div>
      <div className="mb-2 flex rounded-md bg-base-2 p-1">
        {[5, 10, 15, 20, 30].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setTiming({ duration: d }, "Change duration")}
            aria-pressed={Math.abs(duration - d) < 0.01}
            className={cn(
              "flex-1 cursor-pointer rounded-md px-2.5 py-1 text-[11px] transition-colors",
              Math.abs(duration - d) < 0.01 ? "bg-white/12 text-white" : "text-muted hover:text-ink",
            )}
          >
            {d}s
          </button>
        ))}
      </div>
      <Slider value={duration} min={2} max={40} step={1} onChange={(v) => setTiming({ duration: v }, "Change duration")} ariaLabel="Loop duration" />

      <div className="mt-4 flex flex-col gap-3 border-t border-line pt-4">
        <KeySlider label="Animation speed" value={anim.timing.speed} min={0.25} max={3} step={0.05} unit="×" allowKeyframe={false} onChange={(v) => setTiming({ speed: v }, "Change speed")} />
        <KeySlider label="Start delay" value={anim.timing.startDelay} min={0} max={3} step={0.05} unit="s" allowKeyframe={false} onChange={(v) => setTiming({ startDelay: v }, "Change start delay")} />
        <div>
          <span className="mb-1.5 block text-xs text-muted">Loop mode</span>
          <div className="flex rounded-md bg-base-2 p-1">
            {(["repeat", "pingpong"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setTiming({ loop: m }, "Change loop mode")}
                aria-pressed={anim.timing.loop === m}
                className={cn(
                  "flex-1 cursor-pointer rounded-md px-2.5 py-1 text-[11px] transition-colors",
                  anim.timing.loop === m ? "bg-white/12 text-white" : "text-muted hover:text-ink",
                )}
              >
                {m === "repeat" ? "Repeat" : "Ping-pong"}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between py-1">
          <span className="text-xs text-muted">Reverse playback</span>
          <Switch checked={anim.timing.reverse} onChange={(v) => setTiming({ reverse: v }, "Toggle reverse")} ariaLabel="Reverse playback" />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Text tab                                                            */
/* ------------------------------------------------------------------ */
function TextTab() {
  const project = useEditorStore((s) => s.project);
  const selectedId = useEditorStore((s) => s.selectedLayerId);
  const addTextLayer = useEditorStore((s) => s.addTextLayer);
  if (!project) return null;
  const texts = project.animation.layers.filter((l): l is TextLayer => l.type === "text");

  return (
    <div className="px-4 py-3">
      {texts.map((t) => (
        <TextCard key={t.id} layer={t} selected={selectedId === t.id} />
      ))}
      <button
        type="button"
        onClick={() => addTextLayer()}
        className={cn(
          "w-full cursor-pointer rounded-full border border-line bg-base-2 px-2.5 py-1.5 text-[11px] font-medium text-muted transition-colors hover:bg-white/10 hover:text-ink",
          texts.length > 0 && "mt-3",
        )}
      >
        + Add text
      </button>
      {texts.length === 0 ? <p className="mt-3 text-[11px] leading-relaxed text-[#6e6e73]">Add a headline, caption or call to action. Text layers animate with presets.</p> : null}
    </div>
  );
}

function TextCard({ layer, selected }: { layer: TextLayer; selected: boolean }) {
  const selectLayer = useEditorStore((s) => s.selectLayer);
  const updateLayer = useEditorStore((s) => s.updateLayer);
  const duplicateLayer = useEditorStore((s) => s.duplicateLayer);
  const removeLayer = useEditorStore((s) => s.removeLayer);
  const [open, setOpen] = React.useState(selected);
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const ref = React.useRef<HTMLDivElement | null>(null);
  const set = (patch: Partial<TextLayer>, label: string) => updateLayer(layer.id, patch, label);
  const t = `text:${layer.id}`;

  React.useEffect(() => {
    if (selected) {
      setOpen(true);
      ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [selected]);

  return (
    <div
      ref={ref}
      onClick={() => selectLayer(layer.id)}
      className={cn(
        "mb-2 rounded-md border transition-colors",
        selected ? "border-muted" : "border-line",
        !layer.visible && "opacity-50",
      )}
    >
      <div className="flex items-center gap-2 px-2.5 py-1.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setOpen((o) => !o);
          }}
          aria-expanded={open}
          aria-label={open ? "Collapse text settings" : "Expand text settings"}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left text-xs text-ink"
        >
          <ChevronDown className={cn("h-2.5 w-2.5 shrink-0 text-[#6e6e73] transition-transform", open && "rotate-180")} />
          <span className="truncate">{layer.text.trim().split("\n")[0] || "Empty text"}</span>
        </button>
        <button
          type="button"
          title={layer.visible ? "Hide" : "Show"}
          aria-label={layer.visible ? "Hide text" : "Show text"}
          onClick={(e) => {
            e.stopPropagation();
            set({ visible: !layer.visible }, "Toggle text visibility");
          }}
          className={cn("cursor-pointer transition-colors", layer.visible ? "text-muted hover:text-white" : "text-[#6e6e73] hover:text-muted")}
        >
          {layer.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
        </button>
        <button
          type="button"
          title="Duplicate"
          aria-label="Duplicate text layer"
          onClick={(e) => {
            e.stopPropagation();
            duplicateLayer(layer.id);
          }}
          className="cursor-pointer text-[#6e6e73] transition-colors hover:text-white"
        >
          <Copy className="h-3 w-3" />
        </button>
        <button
          type="button"
          title="Delete"
          aria-label="Delete text layer"
          onClick={(e) => {
            e.stopPropagation();
            setConfirmDelete(true);
          }}
          className="cursor-pointer text-[#6e6e73] transition-colors hover:text-danger"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>

      {confirmDelete ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Delete this text">
          <div className="w-full max-w-sm rounded-2xl border border-line bg-panel p-5 shadow-2xl">
            <p className="mb-2 text-sm font-semibold text-ink">Delete this text?</p>
            <p className="mb-5 text-xs leading-relaxed text-muted">The text layer will be removed.</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmDelete(false)} className="cursor-pointer rounded-lg px-4 py-2 text-sm text-muted hover:bg-base-2">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => removeLayer(layer.id)}
                className="cursor-pointer rounded-lg bg-danger px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {open ? (
        <div className="flex flex-col gap-2.5 border-t border-line px-3 pb-3 pt-2.5">
          <textarea
            value={layer.text}
            onChange={(e) => set({ text: e.target.value }, "Edit text")}
            rows={2}
            aria-label="Text content"
            className="w-full resize-y rounded-md border border-line bg-base-2 px-2.5 py-1.5 text-xs text-ink outline-none focus:border-accent"
          />
          <div className="grid grid-cols-2 gap-2">
            <Select value={layer.fontFamily} onChange={(e) => set({ fontFamily: e.target.value }, "Change font")} aria-label="Font family" className="h-8 rounded-md border-line bg-base-2 text-xs">
              {FONT_STACKS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </Select>
            <Select value={String(layer.fontWeight)} onChange={(e) => set({ fontWeight: Number(e.target.value) }, "Change font weight")} aria-label="Font weight" className="h-8 rounded-md border-line bg-base-2 text-xs">
              {[300, 400, 500, 600, 700, 800, 900].map((w) => (
                <option key={w} value={w}>
                  Weight {w}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <span className="mb-1 block text-xs text-muted">Alignment</span>
            <div className="flex rounded-md bg-base-2 p-1">
              {(["left", "center", "right"] as const).map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => set({ align: a }, "Change alignment")}
                  aria-pressed={layer.align === a}
                  className={cn(
                    "flex-1 cursor-pointer rounded-md px-2 py-1 text-[11px] capitalize transition-colors",
                    layer.align === a ? "bg-white/12 text-white" : "text-muted hover:text-ink",
                  )}
                >
                  {a}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <KeyColor label="Colour" value={layer.color} onChange={(v) => set({ color: v }, "Change text colour")} target={t} property="color" />
            </div>
          </div>
          <KeySlider label="Size" value={layer.fontSize} min={8} max={300} step={1} unit="px" target={t} property="fontSize" onChange={(v) => set({ fontSize: v }, "Change font size")} />
          <KeySlider label="Opacity" value={layer.opacity} min={0} max={1} step={0.01} target={t} property="opacity" onChange={(v) => set({ opacity: v }, "Change text opacity")} />
          <KeySlider label="Line height" value={layer.lineHeight} min={0.8} max={2.4} step={0.01} allowKeyframe={false} onChange={(v) => set({ lineHeight: v }, "Change line height")} />
          <KeySlider label="Letter spacing" value={layer.letterSpacing} min={-10} max={40} step={0.5} unit="px" allowKeyframe={false} onChange={(v) => set({ letterSpacing: v }, "Change letter spacing")} />
          <KeySlider label="Rotation" value={layer.rotZ} min={-180} max={180} step={1} unit="°" target={t} property="rotZ" onChange={(v) => set({ rotZ: v }, "Rotate text")} />
          <KeySlider label="Position X" value={layer.x} min={-60} max={60} step={0.5} unit="%" target={t} property="x" onChange={(v) => set({ x: v }, "Move text")} />
          <KeySlider label="Position Y" value={layer.y} min={-60} max={60} step={0.5} unit="%" target={t} property="y" onChange={(v) => set({ y: v }, "Move text")} />
          <KeySlider label="Scale" value={layer.scale} min={0.2} max={4} step={0.01} target={t} property="scale" onChange={(v) => set({ scale: v }, "Scale text")} />
          <div>
            <span className="mb-1 block text-xs text-muted">Animation</span>
            <Select value={layer.anim} onChange={(e) => set({ anim: e.target.value as TextAnimPreset }, "Change text animation")} aria-label="Text animation preset" className="h-8 rounded-md border-line bg-base-2 text-xs">
              {TEXT_ANIMS.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </Select>
          </div>
          <KeySlider label="Animation duration" value={layer.animDuration} min={0.2} max={4} step={0.05} unit="s" allowKeyframe={false} onChange={(v) => set({ animDuration: v }, "Change text animation duration")} />
          <KeySlider label="Animation delay" value={layer.animDelay} min={0} max={4} step={0.05} unit="s" allowKeyframe={false} onChange={(v) => set({ animDelay: v }, "Change text animation delay")} />
          <div className="flex items-center justify-between py-1">
            <span className="text-xs text-muted">Text background</span>
            <Switch
              checked={layer.background !== "none"}
              onChange={(v) => set({ background: v ? (layer.background !== "none" ? layer.background : "#09090d") : "none" }, "Toggle text background")}
              ariaLabel="Text background"
            />
          </div>
          {layer.background !== "none" ? (
            <>
              <KeyColor label="Background colour" value={layer.background} onChange={(v) => set({ background: v }, "Change text background")} allowKeyframe={false} />
              <KeySlider label="Background opacity" value={layer.backgroundOpacity} min={0} max={1} step={0.01} allowKeyframe={false} onChange={(v) => set({ backgroundOpacity: v }, "Change text background opacity")} />
            </>
          ) : null}
          <div className="flex items-center justify-between py-1">
            <span className="text-xs text-muted">Text shadow</span>
            <Switch checked={layer.shadow} onChange={(v) => set({ shadow: v }, "Toggle text shadow")} ariaLabel="Text shadow" />
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Logo tab                                                            */
/* ------------------------------------------------------------------ */
function LogoTab() {
  const project = useEditorStore((s) => s.project);
  const metas = useMediaStore((s) => s.metas);
  const addFiles = useMediaStore((s) => s.addFiles);
  const addLogoLayer = useEditorStore((s) => s.addLogoLayer);
  const updateLayer = useEditorStore((s) => s.updateLayer);
  const removeLayer = useEditorStore((s) => s.removeLayer);
  const selectLayer = useEditorStore((s) => s.selectLayer);
  const toast = useEditorStore((s) => s.toast);
  const fileRef = React.useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = React.useState(false);

  if (!project) return null;
  const logo = project.animation.layers.find((l): l is LogoLayer => l.type === "logo");
  const logos = metas.filter((m) => m.kind === "logo" || m.mime === "image/svg+xml" || m.mime === "image/png" || m.mime === "image/webp");
  const t = logo ? `logo:${logo.id}` : "";

  const handleLogo = async (files: File[]) => {
    setError(null);
    const file = files[0];
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) {
      setError("Please choose a PNG, JPG, WebP, or SVG file.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Image is over 5 MB. Pick a smaller file.");
      return;
    }
    setBusy(true);
    try {
      const res = await addFiles([file], "logo");
      for (const e of res.errors) toast(e, "error");
      const meta = res.added[0];
      if (meta) {
        if (logo) updateLayer(logo.id, { mediaId: meta.id }, "Replace logo");
        else {
          const id = addLogoLayer(meta.id);
          selectLayer(id);
        }
        toast("Logo ready", "success");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="px-4 py-3">
      <div className="mb-2 flex items-center gap-2">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={busy}
          className="flex-1 cursor-pointer rounded-full border border-line bg-base-2 px-2.5 py-1.5 text-[11px] font-medium text-muted transition-colors hover:bg-white/10 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
        >
          {busy ? "Uploading…" : logo ? "Replace" : "Upload logo (max 5 MB)"}
        </button>
        {logo ? (
          <>
            <button
              type="button"
              onClick={() => updateLayer(logo.id, { visible: !logo.visible }, "Toggle logo visibility")}
              title={logo.visible ? "Hide" : "Show"}
              aria-label={logo.visible ? "Hide logo" : "Show logo"}
              className={cn("cursor-pointer rounded-md bg-base-2 p-1.5 transition-colors hover:bg-white/10", logo.visible ? "text-muted hover:text-white" : "text-[#6e6e73]")}
            >
              {logo.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              title="Delete the logo"
              aria-label="Delete logo"
              className="cursor-pointer rounded-md bg-base-2 p-1.5 text-[#6e6e73] transition-colors hover:bg-white/10 hover:text-danger"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </>
        ) : null}
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            void handleLogo(files);
          }}
        />
      </div>
      {error ? <p className="mt-1.5 text-[11px] text-red-400">{error}</p> : null}

      {logo ? (
        <div className="mt-3 flex flex-col gap-2.5 border-t border-line pt-3">
          <KeySlider label="Size" value={logo.width} min={2} max={90} step={0.5} unit="%" target={t} property="width" onChange={(v) => updateLayer(logo.id, { width: v }, "Resize logo")} />
          <KeySlider label="Opacity" value={logo.opacity} min={0} max={1} step={0.01} target={t} property="opacity" onChange={(v) => updateLayer(logo.id, { opacity: v }, "Change logo opacity")} />
          <KeySlider label="Rotation" value={logo.rotZ} min={-180} max={180} step={1} unit="°" target={t} property="rotZ" onChange={(v) => updateLayer(logo.id, { rotZ: v }, "Rotate logo")} />
          <KeySlider label="Position X" value={logo.x} min={-60} max={60} step={0.5} unit="%" target={t} property="x" onChange={(v) => updateLayer(logo.id, { x: v }, "Move logo")} />
          <KeySlider label="Position Y" value={logo.y} min={-60} max={60} step={0.5} unit="%" target={t} property="y" onChange={(v) => updateLayer(logo.id, { y: v }, "Move logo")} />
          <div className="flex items-center justify-between py-1">
            <span className="text-xs text-muted">Shadow</span>
            <Switch checked={logo.shadow} onChange={(v) => updateLayer(logo.id, { shadow: v }, "Toggle logo shadow")} ariaLabel="Logo shadow" />
          </div>
          {logo.shadow ? <KeySlider label="Shadow blur" value={logo.shadowBlur} min={0} max={80} step={1} unit="px" allowKeyframe={false} onChange={(v) => updateLayer(logo.id, { shadowBlur: v }, "Change shadow blur")} /> : null}
        </div>
      ) : (
        <p className="mt-2 text-[11px] leading-relaxed text-[#6e6e73]">Logos use transparency. SVG files are sanitised before use. PNG, JPG, WebP or SVG up to 5 MB.</p>
      )}

      {logos.length > 0 ? (
        <div className="mt-4 border-t border-line pt-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-[#6e6e73]">Logo library</p>
          <div className="grid grid-cols-4 gap-1.5">
            {logos.map((m) => (
              <button
                key={m.id}
                type="button"
                title={m.name}
                onClick={() => {
                  if (logo) updateLayer(logo.id, { mediaId: m.id }, "Replace logo");
                  else {
                    const id = addLogoLayer(m.id);
                    selectLayer(id);
                  }
                }}
                className={cn(
                  "relative aspect-square cursor-pointer overflow-hidden rounded-md border bg-base-2 transition-all hover:border-white/40",
                  logo?.mediaId === m.id ? "border-white/40" : "border-line",
                )}
              >
                {m.thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.thumb} alt={m.name} className="absolute inset-0 h-full w-full object-contain p-1" />
                ) : (
                  <span className="absolute inset-0 p-1 text-center text-[10px] text-muted">{m.name.slice(0, 12)}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {confirmDelete && logo ? (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Delete the logo">
          <div className="w-full max-w-sm rounded-2xl border border-line bg-panel p-5 shadow-2xl">
            <p className="mb-2 text-sm font-semibold text-ink">Delete the logo?</p>
            <p className="mb-5 text-xs leading-relaxed text-muted">The logo layer will be removed.</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmDelete(false)} className="cursor-pointer rounded-lg px-4 py-2 text-sm text-muted hover:bg-base-2">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => removeLayer(logo.id)}
                className="cursor-pointer rounded-lg bg-danger px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
