import * as THREE from "three";
import type { BackgroundConfig } from "@/types/animation";
import type { MediaRecord } from "@/types/media";
import { CARD_TEXTURE_H, CARD_TEXTURE_W } from "./placeholder";

export interface SlotSettings {
  fit?: "cover" | "contain" | "fill";
  zoom?: number;
  offsetX?: number;
  offsetY?: number;
  rotation?: number; // degrees
}

export interface LoadedTexture {
  texture: THREE.Texture;
  video?: HTMLVideoElement;
  dispose: () => void;
}

function isVideoLike(media: { mime: string; kind?: string }): boolean {
  return media.kind === "video" || media.mime.startsWith("video/");
}

/** Draw an image into a card-sized canvas using fit / zoom / pan / rotation. */
export function drawFitted(
  ctx: CanvasRenderingContext2D,
  img: CanvasImageSource,
  iw: number,
  ih: number,
  cw: number,
  ch: number,
  fit: "cover" | "contain" | "fill",
  zoom: number,
  ox: number,
  oy: number,
  rotationDeg: number,
): void {
  ctx.save();
  ctx.translate(cw / 2, ch / 2);
  ctx.rotate((rotationDeg * Math.PI) / 180);
  ctx.translate(-cw / 2, -ch / 2);
  let dw: number;
  let dh: number;
  if (fit === "fill") {
    dw = cw;
    dh = ch;
  } else {
    const base = fit === "cover" ? Math.max(cw / iw, ch / ih) : Math.min(cw / iw, ch / ih);
    dw = iw * base;
    dh = ih * base;
  }
  dw *= zoom;
  dh *= zoom;
  const dx = (cw - dw) / 2 + ox * (Math.abs(cw - dw) / 2);
  const dy = (ch - dh) / 2 - oy * (Math.abs(ch - dh) / 2);
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Image could not be decoded"));
    img.src = url;
  });
}

export async function loadMediaTexture(media: MediaRecord, settings: SlotSettings = {}): Promise<LoadedTexture> {
  const url = URL.createObjectURL(media.blob);
  const fit = settings.fit ?? "cover";
  const zoom = Math.max(0.2, settings.zoom ?? 1);
  const ox = settings.offsetX ?? 0;
  const oy = settings.offsetY ?? 0;
  const rot = settings.rotation ?? 0;

  if (isVideoLike(media)) {
    const video = document.createElement("video");
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = "auto";
    video.src = url;
    await new Promise<void>((resolve, reject) => {
      const onReady = () => resolve();
      video.onloadeddata = onReady;
      video.onerror = () => reject(new Error("Video could not be decoded"));
      setTimeout(onReady, 4000);
    });
    const tex = new THREE.VideoTexture(video);
    tex.colorSpace = THREE.SRGBColorSpace;
    // Videos use texture transforms (cover / zoom), no letterboxing.
    const va = (video.videoWidth || 16) / (video.videoHeight || 9);
    const ca = CARD_TEXTURE_W / CARD_TEXTURE_H;
    let sx = 1;
    let sy = 1;
    if (va > ca) sx = ca / va;
    else sy = va / ca;
    sx = Math.min(1, sx / zoom);
    sy = Math.min(1, sy / zoom);
    tex.repeat.set(sx, sy);
    tex.offset.set((1 - sx) * (0.5 + ox * 0.5), (1 - sy) * (0.5 + oy * 0.5));
    tex.center.set(0.5, 0.5);
    tex.rotation = (-rot * Math.PI) / 180;
    tex.needsUpdate = true;
    return {
      texture: tex,
      video,
      dispose: () => {
        video.pause();
        video.removeAttribute("src");
        video.load();
        tex.dispose();
        URL.revokeObjectURL(url);
      },
    };
  }

  try {
    const img = await loadImage(url);
    const canvas = document.createElement("canvas");
    canvas.width = CARD_TEXTURE_W;
    canvas.height = CARD_TEXTURE_H;
    const ctx = canvas.getContext("2d")!;
    drawFitted(ctx, img, img.naturalWidth || 1, img.naturalHeight || 1, canvas.width, canvas.height, fit, zoom, ox, oy, rot);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return {
      texture: tex,
      dispose: () => {
        tex.dispose();
        URL.revokeObjectURL(url);
      },
    };
  } catch (err) {
    URL.revokeObjectURL(url);
    throw err;
  }
}

/** Render a background image to a canvas texture that matches the canvas aspect. */
export async function renderBackgroundTexture(blob: Blob, bg: BackgroundConfig, aspect: number): Promise<THREE.CanvasTexture> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await loadImage(url);
    const W = aspect >= 1 ? 1280 : Math.round(1280 * aspect);
    const H = aspect >= 1 ? Math.round(1280 / aspect) : 1280;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d")!;
    const blur = Math.max(0, Math.min(40, bg.blur));
    ctx.filter = blur > 0 ? `blur(${blur}px)` : "none";
    const over = blur > 0 ? 1 + (blur / Math.min(W, H)) * 2.2 : 1;
    drawFitted(ctx, img, img.naturalWidth || 1, img.naturalHeight || 1, W, H, bg.fit === "contain" ? "contain" : "cover", Math.max(0.2, bg.scale) * over, bg.x, bg.y, 0);
    ctx.filter = "none";
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Video element for logo layers (overlay rendering). */
export function createMediaElement(media: MediaRecord): { el: HTMLImageElement | HTMLVideoElement; revoke: () => void } {
  const url = URL.createObjectURL(media.blob);
  if (isVideoLike(media)) {
    const v = document.createElement("video");
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.preload = "auto";
    v.src = url;
    return { el: v, revoke: () => URL.revokeObjectURL(url) };
  }
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  return { el: img, revoke: () => URL.revokeObjectURL(url) };
}
