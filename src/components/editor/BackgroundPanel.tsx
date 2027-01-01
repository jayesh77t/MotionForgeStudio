"use client";

import * as React from "react";
import { ImagePlus, Trash2, Upload } from "lucide-react";
import type { BackgroundMode } from "@/types/animation";
import { BACKGROUND_PRESETS } from "@/engine/defaults";
import { useEditorStore } from "@/stores/editor-store";
import { useMediaStore } from "@/stores/media-store";
import { cn } from "@/lib/utils";
import { Button, SectionTitle, Select } from "@/components/ui/primitives";
import { KeyColor, KeySlider } from "@/components/inspector/PropertyRow";

export function BackgroundPanel() {
  const project = useEditorStore((s) => s.project);
  const setBackground = useEditorStore((s) => s.setBackground);
  const toast = useEditorStore((s) => s.toast);
  const metas = useMediaStore((s) => s.metas);
  const addFiles = useMediaStore((s) => s.addFiles);
  const fileRef = React.useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = React.useState(false);
  if (!project) return null;
  const bg = project.animation.background;
  const images = metas.filter((m) => m.mime.startsWith("image/"));

  const modes: { id: BackgroundMode; label: string }[] = [
    { id: "solid", label: "Solid" },
    { id: "gradient", label: "Gradient" },
    { id: "image", label: "Image" },
  ];

  const upload = async (files: File[]) => {
    if (!files.length) return;
    setBusy(true);
    try {
      const res = await addFiles([files[0]], "background");
      for (const e of res.errors) toast(e, "error");
      if (res.added[0]) {
        setBackground({ imageId: res.added[0].id, mode: "image" }, "Set background image");
        toast("Background image set", "success");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <SectionTitle>Background mode</SectionTitle>
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-line/80 bg-base-2 p-1">
          {modes.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setBackground({ mode: m.id }, "Change background mode")}
              className={cn(
                "h-7 cursor-pointer rounded-lg text-[11px] font-medium transition-all",
                bg.mode === m.id ? "bg-white/12 text-white" : "text-muted hover:text-ink",
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {bg.mode === "solid" ? (
        <KeyColor label="Color" value={bg.color} onChange={(v) => setBackground({ color: v })} target="bg" property="color" trackLabel="Background color" />
      ) : null}

      {bg.mode === "gradient" ? (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            <KeyColor label="Stop 1" value={bg.color} onChange={(v) => setBackground({ color: v })} allowKeyframe={false} />
            <KeyColor label="Stop 2" value={bg.color2} onChange={(v) => setBackground({ color2: v })} allowKeyframe={false} />
          </div>
          <div className="flex items-center gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-[11px] text-muted">
              <input
                type="checkbox"
                checked={!!bg.color3}
                onChange={(e) => setBackground({ color3: e.target.checked ? "#38bdf8" : undefined })}
                className="accent-accent"
              />
              Third stop
            </label>
            {bg.color3 ? <KeyColor label="Stop 3" value={bg.color3} onChange={(v) => setBackground({ color3: v })} allowKeyframe={false} /> : null}
          </div>
          <div className="flex items-center gap-2">
            <span className="w-14 shrink-0 text-[11px] text-muted">Type</span>
            <Select value={bg.gradientType} onChange={(e) => setBackground({ gradientType: e.target.value as "linear" | "radial" })} className="h-7" aria-label="Gradient type">
              <option value="linear">Linear</option>
              <option value="radial">Radial</option>
            </Select>
          </div>
          {bg.gradientType === "linear" ? (
            <KeySlider label="Angle" value={bg.angle} min={0} max={360} step={1} unit="°" onChange={(v) => setBackground({ angle: v })} allowKeyframe={false} />
          ) : null}
        </div>
      ) : null}

      {bg.mode === "image" ? (
        <div className="flex flex-col gap-3">
          <div className="flex gap-2">
            <Button size="sm" onClick={() => fileRef.current?.click()} disabled={busy} className="flex-1">
              <Upload className="h-3.5 w-3.5" /> Upload image
            </Button>
            {bg.imageId ? (
              <Button size="sm" variant="secondary" onClick={() => setBackground({ imageId: null }, "Remove background image")}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            ) : null}
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
            className="hidden"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = "";
              void upload(files);
            }}
          />
          {bg.imageId ? (
            <>
              <div className="flex items-center gap-2">
                <span className="w-14 shrink-0 text-[11px] text-muted">Fit</span>
                <Select value={bg.fit} onChange={(e) => setBackground({ fit: e.target.value as "cover" | "contain" })} className="h-7" aria-label="Background image fit">
                  <option value="cover">Cover</option>
                  <option value="contain">Contain</option>
                </Select>
              </div>
              <KeySlider label="Blur" value={bg.blur} min={0} max={40} step={0.5} unit="px" onChange={(v) => setBackground({ blur: v })} allowKeyframe={false} />
              <KeySlider label="Scale" value={bg.scale} min={0.5} max={2.5} step={0.01} onChange={(v) => setBackground({ scale: v })} allowKeyframe={false} />
              <KeySlider label="Position X" value={bg.x} min={-1} max={1} step={0.01} onChange={(v) => setBackground({ x: v })} allowKeyframe={false} />
              <KeySlider label="Position Y" value={bg.y} min={-1} max={1} step={0.01} onChange={(v) => setBackground({ y: v })} allowKeyframe={false} />
            </>
          ) : (
            <p className="text-[11px] leading-relaxed text-muted">Upload a background image or pick one below.</p>
          )}
          {images.length ? (
            <div className="grid grid-cols-4 gap-1.5">
              {images.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  title={m.name}
                  onClick={() => setBackground({ imageId: m.id }, "Set background image")}
                  className={cn(
                    "relative aspect-square cursor-pointer overflow-hidden rounded-lg border transition-all hover:brightness-110",
                    bg.imageId === m.id ? "border-accent ring-2 ring-accent/30" : "border-line/70",
                  )}
                >
                  {m.thumb ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.thumb} alt={m.name} className="absolute inset-0 h-full w-full object-cover" />
                  ) : (
                    <ImagePlus className="absolute inset-0 m-auto h-4 w-4 text-muted" />
                  )}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      <KeySlider label="Opacity" value={bg.opacity} min={0} max={1} step={0.01} onChange={(v) => setBackground({ opacity: v })} allowKeyframe={false} />

      <div>
        <SectionTitle>Presets</SectionTitle>
        <div className="grid grid-cols-4 gap-1.5">
          {BACKGROUND_PRESETS.map((preset) => {
            const p = preset.bg;
            const swatch =
              p.mode === "gradient"
                ? `linear-gradient(${p.angle ?? 135}deg, ${p.color}, ${p.color2}${p.color3 ? `, ${p.color3}` : ""})`
                : (p.color ?? "#09090d");
            return (
              <button
                key={preset.name}
                type="button"
                title={preset.name}
                aria-label={`Apply background preset ${preset.name}`}
                onClick={() => setBackground({ ...p, imageId: bg.imageId }, `Background preset ${preset.name}`)}
                className="group relative aspect-square cursor-pointer overflow-hidden rounded-lg border border-line/70 transition-transform hover:scale-[1.04]"
                style={{ background: swatch }}
              >
                <span className="absolute inset-x-0 bottom-0 bg-black/55 px-1 py-0.5 text-[9px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
                  {preset.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex items-center gap-1.5 text-[10px] text-muted/70">
        <span>Background colours accept HEX.</span>
      </div>
    </div>
  );
}
