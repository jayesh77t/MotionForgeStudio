"use client";

import * as React from "react";
import { Film, Image as ImageIcon, Minus, Plus, Trash2, Upload, X } from "lucide-react";
import { getTemplate } from "@/engine/templates";
import { useEditorStore } from "@/stores/editor-store";
import { useMediaStore } from "@/stores/media-store";
import { formatBytes } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { Button, SectionTitle, Select, Slider, Spinner } from "@/components/ui/primitives";

export function MediaPanel() {
  const project = useEditorStore((s) => s.project);
  const metas = useMediaStore((s) => s.metas);
  const addFiles = useMediaStore((s) => s.addFiles);
  const update = useEditorStore((s) => s.update);
  const setSlotMedia = useEditorStore((s) => s.setSlotMedia);
  const updateSlotSettings = useEditorStore((s) => s.updateSlotSettings);
  const swapSlots = useEditorStore((s) => s.swapSlots);
  const setMediaCount = useEditorStore((s) => s.setMediaCount);
  const toast = useEditorStore((s) => s.toast);

  const [selectedSlot, setSelectedSlot] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  const [dragOver, setDragOver] = React.useState(false);
  const manyRef = React.useRef<HTMLInputElement | null>(null);
  const replaceRef = React.useRef<HTMLInputElement | null>(null);
  const dragSlot = React.useRef<number | null>(null);
  const dragCounter = React.useRef(0);

  if (!project) return null;
  const def = getTemplate(project.templateId);
  const metaMap = new Map(metas.map((m) => [m.id, m]));
  const usable = metas.filter((m) => m.kind !== "logo" && (m.mime.startsWith("image/") || m.mime.startsWith("video/")));
  const slot = project.slots.find((s) => s.index === selectedSlot) ?? project.slots[0];
  const filled = project.slots.filter((s) => s.mediaId).length;

  const fillEmpty = (ids: string[], replaceSlot?: number) => {
    if (!ids.length) return;
    update(
      (p) => {
        let queue = [...ids];
        if (replaceSlot !== undefined) {
          const s = p.slots.find((x) => x.index === replaceSlot);
          if (s && queue.length) s.mediaId = queue.shift()!;
        }
        for (const s of p.slots) {
          if (!queue.length) break;
          if (!s.mediaId) s.mediaId = queue.shift()!;
        }
        // Still remaining media: overwrite from the selected slot onward.
        let idx = replaceSlot ?? 0;
        while (queue.length) {
          const s = p.slots.find((x) => x.index === idx % p.slots.length);
          if (s) s.mediaId = queue.shift()!;
          idx++;
        }
      },
      "Upload media",
    );
  };

  const handleFiles = async (files: File[], replaceSlot?: number) => {
    if (!files.length) return;
    setBusy(true);
    try {
      const res = await addFiles(files, "card");
      for (const err of res.errors) toast(err, "error");
      if (res.added.length) {
        fillEmpty(res.added.map((m) => m.id), replaceSlot);
        toast(`${res.added.length} file${res.added.length > 1 ? "s" : ""} added to the timeline`, "success");
        if (replaceSlot !== undefined) setSelectedSlot(replaceSlot);
      }
    } finally {
      setBusy(false);
    }
  };

  // Paste image from clipboard while the Media tab is open.
  React.useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.files;
      if (!items || !items.length) return;
      const files = Array.from(items).filter((f) => f.type.startsWith("image/") || f.type.startsWith("video/"));
      if (files.length) {
        e.preventDefault();
        void handleFiles(files);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <div>
        <SectionTitle
          right={
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setMediaCount(project.slots.length - 1)}
                disabled={project.slots.length <= def.minSlots}
                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-line text-muted hover:text-ink disabled:opacity-35"
                aria-label="Fewer media slots"
              >
                <Minus className="h-3 w-3" />
              </button>
              <span className="w-10 text-center font-mono text-[11px] text-ink">{project.slots.length}</span>
              <button
                type="button"
                onClick={() => setMediaCount(project.slots.length + 1)}
                disabled={project.slots.length >= def.maxSlots}
                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-line text-muted hover:text-ink disabled:opacity-35"
                aria-label="More media slots"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          }
        >
          Media slots
        </SectionTitle>
        <p className="text-[11px] leading-relaxed text-muted">
          {filled} of {project.slots.length} filled · {def.name} supports {def.minSlots}–{def.maxSlots} slots. Files stay in this browser.
        </p>
      </div>

      <div
        onDragEnter={(e) => {
          e.preventDefault();
          dragCounter.current++;
          setDragOver(true);
        }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={(e) => {
          e.preventDefault();
          dragCounter.current--;
          if (dragCounter.current <= 0) {
            dragCounter.current = 0;
            setDragOver(false);
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          dragCounter.current = 0;
          setDragOver(false);
          const files = Array.from(e.dataTransfer.files ?? []);
          if (files.length) void handleFiles(files);
        }}
        className={cn(
          "rounded-xl border border-dashed p-2 transition-colors",
          dragOver ? "border-accent bg-accent/10" : "border-line/80",
        )}
      >
        <div className="grid grid-cols-3 gap-1.5">
          {project.slots.map((s) => {
            const meta = s.mediaId ? metaMap.get(s.mediaId) : undefined;
            const isSel = slot && s.index === slot.index;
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
                  e.stopPropagation();
                  e.preventDefault();
                  swapSlots(from, s.index);
                }}
                onClick={() => setSelectedSlot(s.index)}
                className={cn(
                  "group relative aspect-[16/10] cursor-pointer overflow-hidden rounded-lg border bg-base-2 transition-all",
                  isSel ? "border-accent ring-2 ring-accent/30" : "border-line/70 hover:border-line",
                )}
                title={meta ? `${meta.name} · ${meta.width}×${meta.height}` : `Slot ${s.index + 1} (empty)`}
              >
                {meta?.thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={meta.thumb} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
                ) : meta ? (
                  <div className="absolute inset-0 flex items-center justify-center gap-1 text-muted">
                    {meta.mime.startsWith("video/") ? <Film className="h-4 w-4" /> : <ImageIcon className="h-4 w-4" />}
                  </div>
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="font-mono text-[11px] text-muted/50">{String(s.index + 1).padStart(2, "0")}</span>
                  </div>
                )}
                <span className="absolute left-1 top-1 rounded bg-black/60 px-1 font-mono text-[9px] text-white/85">{s.index + 1}</span>
                {meta ? (
                  <button
                    type="button"
                    aria-label={`Remove media from slot ${s.index + 1}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSlotMedia(s.index, null);
                    }}
                    className="absolute right-1 top-1 hidden h-4 w-4 cursor-pointer items-center justify-center rounded bg-black/70 text-white/80 hover:text-white group-hover:flex"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                ) : null}
                {meta && meta.mime.startsWith("video/") ? (
                  <span className="absolute bottom-1 right-1 rounded bg-black/60 px-1 font-mono text-[9px] text-white/85">{meta.duration.toFixed(1)}s</span>
                ) : null}
              </div>
            );
          })}
        </div>
        <p className="mt-2 px-1 text-center text-[10px] text-muted/70">Drop images or videos here · drag a slot to reorder · click a slot to edit it</p>
      </div>

      <input
        ref={manyRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/avif,image/gif,video/mp4,video/webm,video/quicktime"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          void handleFiles(files);
        }}
      />
      <input
        ref={replaceRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif,image/gif,video/mp4,video/webm,video/quicktime"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) void handleFiles(files.slice(0, 1), slot?.index);
        }}
      />

      <div className="flex gap-2">
        <Button size="sm" onClick={() => manyRef.current?.click()} disabled={busy} className="flex-1">
          {busy ? <Spinner className="h-3.5 w-3.5" /> : <Upload className="h-3.5 w-3.5" />} Upload files
        </Button>
        <Button size="sm" variant="secondary" onClick={() => replaceRef.current?.click()} disabled={busy || !slot}>
          Replace slot {slot ? slot.index + 1 : ""}
        </Button>
      </div>

      {slot ? (
        <div className="rounded-xl border border-line/70 bg-base-2/60 p-3">
          <SectionTitle
            right={
              slot.mediaId ? (
                <button
                  type="button"
                  onClick={() => setSlotMedia(slot.index, null)}
                  className="inline-flex cursor-pointer items-center gap-1 text-[10px] text-muted hover:text-red-300"
                >
                  <Trash2 className="h-3 w-3" /> Remove
                </button>
              ) : null
            }
          >
            Slot {slot.index + 1} {slot.mediaId && metaMap.get(slot.mediaId) ? `· ${metaMap.get(slot.mediaId)!.name.slice(0, 18)}` : "· empty"}
          </SectionTitle>
          {slot.mediaId ? (
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center gap-2">
                <span className="w-14 shrink-0 text-[11px] text-muted">Fit</span>
                <Select
                  value={slot.fit ?? "cover"}
                  onChange={(e) => updateSlotSettings(slot.index, { fit: e.target.value as "cover" | "contain" | "fill" })}
                  className="h-7"
                  aria-label="Media fit"
                >
                  <option value="cover">Cover (crop)</option>
                  <option value="contain">Contain (letterbox)</option>
                  <option value="fill">Fill (stretch)</option>
                </Select>
              </div>
              <MiniSlider label="Zoom" value={slot.zoom ?? 1} min={0.5} max={2.5} step={0.01} onChange={(v) => updateSlotSettings(slot.index, { zoom: v })} />
              <MiniSlider label="Offset X" value={slot.offsetX ?? 0} min={-1} max={1} step={0.01} onChange={(v) => updateSlotSettings(slot.index, { offsetX: v })} />
              <MiniSlider label="Offset Y" value={slot.offsetY ?? 0} min={-1} max={1} step={0.01} onChange={(v) => updateSlotSettings(slot.index, { offsetY: v })} />
              <MiniSlider label="Rotation" value={slot.rotation ?? 0} min={-180} max={180} step={1} unit="°" onChange={(v) => updateSlotSettings(slot.index, { rotation: v })} />
              {(() => {
                const m = metaMap.get(slot.mediaId);
                return m ? (
                  <p className="pt-1 font-mono text-[10px] text-muted/70">
                    {m.name} · {m.width}×{m.height} · {formatBytes(m.size)}
                    {m.duration ? ` · ${m.duration.toFixed(1)}s` : ""}
                  </p>
                ) : (
                  <p className="pt-1 text-[10px] text-amber-300/80">This media file is not on this device anymore. Upload it again to restore it.</p>
                );
              })()}
            </div>
          ) : (
            <p className="text-[11px] text-muted">Select this slot and upload a file, or click a library item below.</p>
          )}
        </div>
      ) : null}

      <div>
        <SectionTitle>Media library ({usable.length})</SectionTitle>
        {usable.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line/80 px-3 py-4 text-center text-[11px] text-muted">
            No media on this device yet. Uploaded files are stored in your browser only.
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-1.5">
            {usable.map((m) => (
              <button
                key={m.id}
                type="button"
                title={`${m.name} — click to place in slot ${(slot?.index ?? 0) + 1}`}
                onClick={() => {
                  if (!slot) return;
                  setSlotMedia(slot.index, m.id);
                  const nextEmpty = project.slots.find((s) => s.index > slot.index && !s.mediaId);
                  setSelectedSlot(nextEmpty ? nextEmpty.index : slot.index);
                }}
                className="relative aspect-square cursor-pointer overflow-hidden rounded-lg border border-line/70 transition-all hover:border-accent/60 hover:brightness-110"
              >
                {m.thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.thumb} alt={m.name} className="absolute inset-0 h-full w-full object-cover" />
                ) : (
                  <span className="absolute inset-0 flex items-center justify-center text-[10px] text-muted">{m.mime.startsWith("video/") ? "Video" : "Image"}</span>
                )}
                {m.mime.startsWith("video/") ? <Film className="absolute left-1 top-1 h-3 w-3 text-white/90" /> : null}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function MiniSlider({ label, value, min, max, step, unit, onChange }: { label: string; value: number; min: number; max: number; step: number; unit?: string; onChange: (v: number) => void }) {
  return (
    <div>
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-muted">
          {label} {unit ? <span className="text-muted/60">{unit}</span> : null}
        </span>
        <span className="font-mono tabular-nums text-ink">{Number(value.toFixed(step >= 1 ? 0 : 2))}</span>
      </div>
      <Slider value={value} min={min} max={max} step={step} onChange={onChange} ariaLabel={label} />
    </div>
  );
}
