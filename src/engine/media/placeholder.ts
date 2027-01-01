import * as THREE from "three";

export const CARD_TEXTURE_W = 768;
export const CARD_TEXTURE_H = 480;
export const SAMPLE_COUNT = 12;

/** Built-in sample photos shown in slots that have no user media (local files in /public/samples). */
const SAMPLE_URLS = Array.from({ length: SAMPLE_COUNT }, (_, i) => `/samples/sample-${String(i + 1).padStart(2, "0")}.jpg`);

/** Dark tones used while the sample photo is still loading (or if it fails to load). */
const FALLBACK: [string, string, string][] = [
  ["#12161b", "#2c3e4a", "#93a7b3"],
  ["#14110f", "#3d2f25", "#c4a88c"],
  ["#0f1412", "#243d33", "#93b8a4"],
  ["#121016", "#332d45", "#aaa3c9"],
  ["#15120f", "#43372a", "#cdbba2"],
  ["#0e1317", "#22384a", "#90aec4"],
];

function drawFallback(ctx: CanvasRenderingContext2D, index: number, w: number, h: number): void {
  const [bg, mid, light] = FALLBACK[index % FALLBACK.length];
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, mid);
  g.addColorStop(0.55, bg);
  g.addColorStop(1, "#060607");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const rg = ctx.createRadialGradient(w * 0.3, h * 0.2, 0, w * 0.3, h * 0.2, w * 0.6);
  rg.addColorStop(0, light + "55");
  rg.addColorStop(1, light + "00");
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, w, h);
}

function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, w: number, h: number): void {
  const iw = img.naturalWidth || w;
  const ih = img.naturalHeight || h;
  const base = Math.max(w / iw, h / ih);
  const dw = iw * base;
  const dh = ih * base;
  ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

interface SampleEntry {
  texture: THREE.CanvasTexture;
  ready: Promise<void>;
}

const cache = new Map<number, SampleEntry>();

function ensureSample(key: number): SampleEntry {
  const existing = cache.get(key);
  if (existing) return existing;
  const canvas = document.createElement("canvas");
  canvas.width = CARD_TEXTURE_W;
  canvas.height = CARD_TEXTURE_H;
  const ctx = canvas.getContext("2d")!;
  drawFallback(ctx, key, CARD_TEXTURE_W, CARD_TEXTURE_H);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  const url = SAMPLE_URLS[key];
  const ready = new Promise<void>((resolve) => {
    if (typeof Image === "undefined" || !url) {
      resolve();
      return;
    }
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      drawCover(ctx, img, CARD_TEXTURE_W, CARD_TEXTURE_H);
      texture.needsUpdate = true;
      resolve();
    };
    img.onerror = () => resolve();
    img.src = url;
  });
  const entry = { texture, ready };
  cache.set(key, entry);
  return entry;
}

/** Card texture for a slot without user media: a real sample photo, or a dark fallback while it loads. */
export function placeholderTexture(index: number): THREE.Texture {
  const key = ((index % SAMPLE_COUNT) + SAMPLE_COUNT) % SAMPLE_COUNT;
  return ensureSample(key).texture;
}

/** Resolve when the sample photos used by `count` slots have loaded (or failed). Needed for single-frame renders. */
export async function preloadSampleTextures(count = SAMPLE_COUNT): Promise<void> {
  if (typeof document === "undefined") return;
  const entries: SampleEntry[] = [];
  const n = Math.max(1, Math.min(count, SAMPLE_COUNT));
  for (let i = 0; i < n; i++) entries.push(ensureSample(i));
  await Promise.all(entries.map((e) => e.ready));
}

let _shadowTex: THREE.Texture | null = null;
export function shadowTexture(): THREE.Texture {
  if (_shadowTex) return _shadowTex;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.5);
  g.addColorStop(0, "rgba(0,0,0,0.85)");
  g.addColorStop(0.45, "rgba(0,0,0,0.45)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  _shadowTex = new THREE.CanvasTexture(canvas);
  _shadowTex.colorSpace = THREE.SRGBColorSpace;
  return _shadowTex;
}
