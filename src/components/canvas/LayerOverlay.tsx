"use client";

import * as React from "react";
import type { AnimationState, Layer, LogoLayer, TextLayer } from "@/types/animation";
import { evaluateTextAnim, mapTimelineTime } from "@/engine/animation/time";
import { createAnimator } from "@/engine/keyframes";
import { FONT_STACKS } from "@/engine/export/overlay2d";
import { useEditorStore } from "@/stores/editor-store";
import { getMediaBlob } from "@/stores/media-store";
import { cn } from "@/lib/utils";

function fontCss(family: string): string {
  return FONT_STACKS.find((f) => f.id === family)?.css ?? `'${family}', sans-serif`;
}

const VIDEO_RE = /^video\//;

function LogoView({
  layer,
  anim,
  time,
  width,
  selected,
  onPointerDown,
}: {
  layer: LogoLayer;
  anim: AnimationState;
  time: number;
  width: number;
  selected: boolean;
  onPointerDown: (e: React.PointerEvent, layer: Layer) => void;
}) {
  const [url, setUrl] = React.useState<string | null>(null);
  const [isVideo, setIsVideo] = React.useState(false);
  const [natural, setNatural] = React.useState<{ w: number; h: number }>({ w: 1, h: 1 });
  const mediaId = layer.mediaId;

  React.useEffect(() => {
    const blob = mediaId ? getMediaBlob(mediaId) : undefined;
    if (!blob) {
      setUrl(null);
      return;
    }
    setIsVideo(VIDEO_RE.test(blob.type));
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [mediaId]);

  const imgRef = React.useRef<HTMLImageElement | null>(null);
  React.useEffect(() => {
    const img = imgRef.current;
    if (!img) return;
    if (img.complete && img.naturalWidth) setNatural({ w: img.naturalWidth, h: img.naturalHeight });
  }, [url]);

  const val = createAnimator(anim.tracks, time);
  const t = `logo:${layer.id}`;
  const x = val(t, "x", layer.x);
  const y = val(t, "y", layer.y);
  const z = val(t, "z", layer.z);
  const rotX = val(t, "rotX", layer.rotX);
  const rotY = val(t, "rotY", layer.rotY);
  const rotZ = val(t, "rotZ", layer.rotZ);
  const scale = val(t, "scale", 1);
  const opacity = val(t, "opacity", layer.opacity);
  const widthPct = val(t, "width", layer.width);
  const persp = 1 + z * 0.05;
  const dw = (widthPct / 100) * width * scale;
  const dh = dw * (natural.h / Math.max(1, natural.w));

  if (!url) {
    return (
      <div
        onPointerDown={(e) => onPointerDown(e, layer)}
        className={cn(
          "absolute flex cursor-grab items-center justify-center rounded-lg border border-dashed border-white/40 bg-black/30 text-[11px] text-white/70 backdrop-blur-sm",
          selected && "ring-2 ring-accent",
        )}
        style={{ left: `calc(50% + ${x}%)`, top: `calc(50% + ${y}%)`, width: Math.max(80, dw), height: Math.max(48, dw * 0.5), transform: "translate(-50%,-50%)" }}
      >
        Logo layer — choose a file
      </div>
    );
  }

  return (
    <div
      onPointerDown={(e) => onPointerDown(e, layer)}
      className={cn("absolute cursor-grab active:cursor-grabbing", selected && "ring-2 ring-accent ring-offset-2 ring-offset-transparent")}
      style={{
        left: `calc(50% + ${x}%)`,
        top: `calc(50% + ${y}%)`,
        width: dw,
        opacity,
        transform: `translate(-50%,-50%) perspective(900px) rotateX(${rotX}deg) rotateY(${rotY}deg) rotateZ(${rotZ}deg) scale(${persp})`,
        filter: layer.shadow ? `drop-shadow(0 8px 18px rgba(0,0,0,0.5))` : undefined,
        touchAction: "none",
      }}
    >
      {isVideo ? (
        // eslint-disable-next-line jsx-a11y/media-has-caption
        <video src={url} muted loop autoPlay playsInline className="pointer-events-none block w-full" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={imgRef}
          src={url}
          alt={layer.name}
          draggable={false}
          onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth || 1, h: e.currentTarget.naturalHeight || 1 })}
          className="pointer-events-none block h-auto w-full select-none"
        />
      )}
    </div>
  );
}

function TextView({
  layer,
  anim,
  time,
  unit,
  selected,
  onPointerDown,
}: {
  layer: TextLayer;
  anim: AnimationState;
  time: number;
  unit: number;
  selected: boolean;
  onPointerDown: (e: React.PointerEvent, layer: Layer) => void;
}) {
  const val = createAnimator(anim.tracks, time);
  const t = `text:${layer.id}`;
  const x = val(t, "x", layer.x);
  const y = val(t, "y", layer.y);
  const z = val(t, "z", layer.z);
  const rotX = val(t, "rotX", layer.rotX);
  const rotY = val(t, "rotY", layer.rotY);
  const rotZ = val(t, "rotZ", layer.rotZ);
  const scale = val(t, "scale", layer.scale);
  const opacity = val(t, "opacity", layer.opacity);
  const fontSize = val(t, "fontSize", layer.fontSize);
  const color = val(t, "color", layer.color);

  const timing = anim.timing;
  const u = mapTimelineTime(time, timing).u;
  const a = evaluateTextAnim(layer.anim, u, timing.duration, layer.animDuration, layer.animDelay);
  const full = layer.text || " ";
  const chars = Math.max(0, Math.min(full.length, Math.ceil(full.length * a.reveal)));
  const shown = a.reveal >= 1 ? full : full.slice(0, chars);
  if (!shown) return null;
  const fontPx = Math.max(4, fontSize * unit);
  const persp = 1 + z * 0.05;
  const hasBg = layer.background !== "none" && layer.backgroundOpacity > 0;

  return (
    <div
      onPointerDown={(e) => onPointerDown(e, layer)}
      className={cn("absolute cursor-grab whitespace-pre-wrap active:cursor-grabbing", selected && "outline-2 outline-offset-4 outline-accent")}
      style={{
        left: `calc(50% + ${x}%)`,
        top: `calc(50% + ${y}%)`,
        color,
        fontFamily: fontCss(layer.fontFamily),
        fontSize: fontPx,
        fontWeight: layer.fontWeight,
        lineHeight: layer.lineHeight,
        letterSpacing: layer.letterSpacing * unit + a.letterSpacingAdd * fontPx,
        textAlign: layer.align,
        padding: hasBg ? `${layer.paddingY * unit}px ${layer.paddingX * unit}px` : undefined,
        background: hasBg ? layer.background : undefined,
        borderRadius: hasBg ? 14 * unit : undefined,
        textShadow: layer.shadow ? `0 ${6 * unit}px ${layer.shadowBlur * unit}px rgba(0,0,0,0.55)` : undefined,
        opacity: opacity * a.opacity,
        filter: a.blur > 0.01 ? `blur(${a.blur * unit}px)` : undefined,
        transform: `translate(-50%,-50%) translateY(${a.translateY * unit}px) perspective(900px) rotateX(${rotX}deg) rotateY(${rotY}deg) rotateZ(${rotZ}deg) scale(${scale * a.scale * persp})`,
        transformOrigin: "center center",
        userSelect: "none",
        touchAction: "none",
        maxWidth: "92%",
      }}
    >
      {hasBg ? (
        <span className="absolute inset-0 -z-10 rounded-[inherit]" style={{ background: layer.background, opacity: layer.backgroundOpacity }} aria-hidden />
      ) : null}
      {shown}
    </div>
  );
}

export function LayerOverlay({ anim, time, width, height }: { anim: AnimationState; time: number; width: number; height: number }) {
  const selectLayer = useEditorStore((s) => s.selectLayer);
  const updateLayer = useEditorStore((s) => s.updateLayer);
  const selectedId = useEditorStore((s) => s.selectedLayerId);
  const unit = Math.min(width, height) / 1080;
  const dragRef = React.useRef<{ id: string; startX: number; startY: number; origX: number; origY: number; type: Layer["type"]; active: boolean } | null>(null);

  const onPointerDown = (e: React.PointerEvent, layer: Layer) => {
    e.stopPropagation();
    selectLayer(layer.id);
    dragRef.current = { id: layer.id, startX: e.clientX, startY: e.clientY, origX: layer.x, origY: layer.y, type: layer.type, active: true };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = ((e.clientX - d.startX) / Math.max(1, width)) * 100;
    const dy = ((e.clientY - d.startY) / Math.max(1, height)) * 100;
    if (Math.abs(dx) + Math.abs(dy) < 0.05) return;
    updateLayer(d.id, { x: Math.round((d.origX + dx) * 10) / 10, y: Math.round((d.origY + dy) * 10) / 10 }, "Move layer");
  };
  const onPointerUp = () => {
    dragRef.current = null;
  };

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
      {anim.layers.map((layer) => {
        if (!layer.visible) return null;
        const shared = {
          anim,
          time,
          selected: selectedId === layer.id,
          onPointerDown: layer.locked ? () => undefined : onPointerDown,
        };
        return layer.type === "text" ? (
          <div key={layer.id} className={cn("pointer-events-auto absolute inset-0", layer.locked && "pointer-events-none")} style={{ transform: "translateZ(0)" }}>
            <TextView {...shared} layer={layer} unit={unit} />
          </div>
        ) : (
          <LogoView key={layer.id} {...shared} layer={layer} width={width} />
        );
      })}
    </div>
  );
}
