import type { AnimationState, LogoLayer, TextLayer } from "@/types/animation";
import { evaluateTextAnim, mapTimelineTime } from "../animation/time";
import { createAnimator } from "../keyframes";

export type OverlayElement = HTMLImageElement | HTMLVideoElement;

export const FONT_STACKS: { id: string; label: string; css: string }[] = [
  { id: "Inter", label: "Inter", css: "'Inter', system-ui, sans-serif" },
  { id: "Geist", label: "Geist", css: "'Geist', 'Inter', sans-serif" },
  { id: "JetBrains Mono", label: "JetBrains Mono", css: "'JetBrains Mono', ui-monospace, monospace" },
  { id: "Georgia", label: "Georgia", css: "Georgia, 'Times New Roman', serif" },
  { id: "Arial", label: "Arial", css: "Arial, Helvetica, sans-serif" },
  { id: "Impact", label: "Impact", css: "Impact, 'Arial Black', sans-serif" },
];

function fontCss(family: string): string {
  return FONT_STACKS.find((f) => f.id === family)?.css ?? `'${family.replace(/[^a-zA-Z0-9 _-]/g, "")}', sans-serif`;
}

function hexToRgba(hex: string, alpha: number): string {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (h.length !== 6) return `rgba(0,0,0,${alpha})`;
  const n = parseInt(h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function measureLines(ctx: CanvasRenderingContext2D, lines: string[]): number {
  let m = 0;
  for (const l of lines) m = Math.max(m, ctx.measureText(l).width);
  return m;
}

function drawTextLayer(
  ctx: CanvasRenderingContext2D,
  layer: TextLayer,
  anim: AnimationState,
  time: number,
  w: number,
  h: number,
  unit: number,
): void {
  const val = createAnimator(anim.tracks, time);
  const target = `text:${layer.id}`;
  const x = val(target, "x", layer.x);
  const y = val(target, "y", layer.y);
  const z = val(target, "z", layer.z);
  const rotX = val(target, "rotX", layer.rotX);
  const rotY = val(target, "rotY", layer.rotY);
  const rotZ = val(target, "rotZ", layer.rotZ);
  const scale = val(target, "scale", layer.scale);
  const opacity = val(target, "opacity", layer.opacity);
  const fontSize = val(target, "fontSize", layer.fontSize);
  const color = val(target, "color", layer.color);

  const timing = anim.timing;
  const u = mapTimelineTime(time, timing).u;
  const a = evaluateTextAnim(layer.anim, u, timing.duration, layer.animDuration, layer.animDelay);

  const fullText = layer.text || " ";
  const chars = Math.max(0, Math.min(fullText.length, Math.ceil(fullText.length * a.reveal)));
  const shown = a.reveal >= 1 ? fullText : fullText.slice(0, chars);
  if (!shown) return;

  const fontPx = Math.max(4, fontSize * unit);
  const px = w / 2 + (x / 100) * w + a.translateX * unit;
  const py = h / 2 + (y / 100) * h + a.translateY * unit;

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate((rotZ * Math.PI) / 180);
  const persp = 1 + z * 0.05;
  const sx = Math.cos((rotY * Math.PI) / 180) * scale * a.scale * persp;
  const sy = Math.cos((rotX * Math.PI) / 180) * scale * a.scale * persp;
  ctx.scale(Math.abs(sx) < 0.001 ? 0.001 : sx, Math.abs(sy) < 0.001 ? 0.001 : sy);
  ctx.globalAlpha = Math.max(0, Math.min(1, opacity * a.opacity));
  ctx.font = `${layer.fontWeight} ${fontPx}px ${fontCss(layer.fontFamily)}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = layer.align;
  const spacing = layer.letterSpacing * unit + a.letterSpacingAdd * fontPx;
  try {
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${spacing}px`;
  } catch {
    /* letterSpacing is optional */
  }
  if (a.blur > 0.01) ctx.filter = `blur(${a.blur * unit}px)`;

  const lines = shown.split("\n");
  const lineH = fontPx * layer.lineHeight;
  const totalH = lineH * lines.length;

  if (layer.background !== "none" && layer.backgroundOpacity > 0) {
    const tw = measureLines(ctx, lines);
    const padX = layer.paddingX * unit;
    const padY = layer.paddingY * unit;
    const bx = layer.align === "left" ? -padX : layer.align === "right" ? -tw - padX : -tw / 2 - padX;
    const by = -totalH / 2 - padY;
    ctx.save();
    ctx.filter = "none";
    const prevAlpha = ctx.globalAlpha;
    ctx.globalAlpha = prevAlpha * layer.backgroundOpacity;
    ctx.fillStyle = layer.background;
    const r = Math.min(18 * unit, (totalH + padY * 2) / 2);
    ctx.beginPath();
    ctx.roundRect(bx, by, tw + padX * 2, totalH + padY * 2, r);
    ctx.fill();
    ctx.restore();
  }

  if (layer.shadow) {
    ctx.shadowColor = "rgba(0,0,0,0.55)";
    ctx.shadowBlur = layer.shadowBlur * unit;
    ctx.shadowOffsetY = 6 * unit;
  }
  ctx.fillStyle = color;
  const anchorX = layer.align === "left" ? -measureLines(ctx, lines) / 2 : layer.align === "right" ? measureLines(ctx, lines) / 2 : 0;
  for (let i = 0; i < lines.length; i++) {
    const ly = -totalH / 2 + lineH * (i + 0.5);
    // Align block relative to the layer anchor.
    let tx = anchorX;
    if (layer.align === "left") tx = -measureLines(ctx, lines) / 2;
    else if (layer.align === "right") tx = measureLines(ctx, lines) / 2;
    else tx = 0;
    ctx.fillText(lines[i], tx, ly);
  }
  ctx.restore();
}

function drawLogoLayer(
  ctx: CanvasRenderingContext2D,
  layer: LogoLayer,
  anim: AnimationState,
  time: number,
  w: number,
  h: number,
  unit: number,
  elements: Record<string, OverlayElement>,
): void {
  const el = layer.mediaId ? elements[layer.mediaId] : null;
  if (!el) return;
  const iw = el instanceof HTMLVideoElement ? el.videoWidth : el.naturalWidth;
  const ih = el instanceof HTMLVideoElement ? el.videoHeight : el.naturalHeight;
  if (!iw || !ih) return;
  const val = createAnimator(anim.tracks, time);
  const target = `logo:${layer.id}`;
  const x = val(target, "x", layer.x);
  const y = val(target, "y", layer.y);
  const z = val(target, "z", layer.z);
  const rotX = val(target, "rotX", layer.rotX);
  const rotY = val(target, "rotY", layer.rotY);
  const rotZ = val(target, "rotZ", layer.rotZ);
  const scale = val(target, "scale", 1);
  const opacity = val(target, "opacity", layer.opacity);
  const width = val(target, "width", layer.width);

  const dw = (width / 100) * w * scale;
  const dh = dw * (ih / iw);
  const px = w / 2 + (x / 100) * w;
  const py = h / 2 + (y / 100) * h;
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate((rotZ * Math.PI) / 180);
  const persp = 1 + z * 0.05;
  ctx.scale(Math.cos((rotY * Math.PI) / 180) * persp, Math.cos((rotX * Math.PI) / 180) * persp);
  ctx.globalAlpha = Math.max(0, Math.min(1, opacity));
  if (layer.shadow) {
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.shadowBlur = layer.shadowBlur * unit;
    ctx.shadowOffsetY = 8 * unit;
  }
  ctx.drawImage(el, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();
}

/** Draw all text and logo layers for one frame onto a 2D canvas (export + thumbnails). */
export function drawOverlays(
  ctx: CanvasRenderingContext2D,
  animation: AnimationState,
  time: number,
  w: number,
  h: number,
  elements: Record<string, OverlayElement> = {},
): void {
  const unit = Math.min(w, h) / 1080;
  for (const layer of animation.layers) {
    if (!layer.visible) continue;
    if (layer.type === "text") drawTextLayer(ctx, layer, animation, time, w, h, unit);
    else drawLogoLayer(ctx, layer, animation, time, w, h, unit, elements);
  }
}

export { hexToRgba };
