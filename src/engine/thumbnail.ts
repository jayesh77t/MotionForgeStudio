import type { AnimationState, ProjectState } from "@/types/animation";
import type { MediaRecord } from "@/types/media";
import { getTemplate } from "@/engine/templates";
import { defaultAnimation } from "@/engine/defaults";
import type { SceneRenderer } from "@/engine/renderer/scene-renderer";
import type * as ThreeNS from "three";

const CACHE_KEY = "mf_tpl_thumbs_v5";

// Drop thumbnail caches from older sample-image sets so the new photos render.
try {
  if (typeof localStorage !== "undefined" && !localStorage.getItem("mf_tpl_thumbs_pruned_v5")) {
    for (let v = 1; v <= 4; v++) localStorage.removeItem(`mf_tpl_thumbs_v${v}`);
    localStorage.setItem("mf_tpl_thumbs_pruned_v5", "1");
  }
} catch {
  /* storage may be disabled */
}
const memory = new Map<string, string>();
let queue: Promise<unknown> = Promise.resolve();

// One shared offscreen renderer for all template thumbnails. Creating a new WebGL
// context per thumbnail exhausts the browser's context limit on large galleries.
let thumbCanvas: HTMLCanvasElement | null = null;

async function getThumbCanvas(width: number, height: number): Promise<HTMLCanvasElement> {
  if (!thumbCanvas) {
    thumbCanvas = document.createElement("canvas");
  }
  thumbCanvas.width = width;
  thumbCanvas.height = height;
  return thumbCanvas;
}

function loadStored(): Record<string, string> {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function storeThumb(key: string, data: string): void {
  try {
    const all = loadStored();
    all[key] = data;
    // Keep storage bounded.
    const keys = Object.keys(all);
    if (keys.length > 110) {
      for (const k of keys.slice(0, keys.length - 110)) delete all[k];
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(all));
  } catch {
    /* storage may be full or disabled; memory cache still works */
  }
}

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

/** Render a real frame of a template with its default settings (no static screenshots). */
export function renderTemplateThumbnail(templateId: string, width = 448, height = 252): Promise<string> {
  const key = `${templateId}:${width}x${height}`;
  if (memory.has(key)) return Promise.resolve(memory.get(key)!);
  return enqueue(async () => {
    if (memory.has(key)) return memory.get(key)!;
    const stored = loadStored();
    if (stored[key]) {
      memory.set(key, stored[key]);
      return stored[key];
    }
    if (typeof document === "undefined") throw new Error("No DOM");
    const def = getTemplate(templateId);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const { AnimosCanvasRenderer } = await import("@/engine/renderer/canvas-renderer");
    const tc = await getThumbCanvas(width, height);
    const renderer = new AnimosCanvasRenderer(tc);
    renderer.setSize(width, height, 1);
    const anim = defaultAnimation(def);
    const count = Math.min(Math.max(def.slots, def.minSlots), 16);
    renderer.setProject({ template: def, animation: anim, cardCount: count, aspect: width / height });
    const imgs: HTMLImageElement[] = [];
    for (let i = 0; i < count; i++) {
      const img = new Image();
      img.src = `/samples/sample-${String((i % 12) + 1).padStart(2, "0")}.jpg`;
      await new Promise<void>((res) => { img.onload = () => res(); img.onerror = () => res(); });
      imgs[i] = img;
    }
    renderer.setImages(imgs);
    // wait for template load
    for (let i = 0; i < 50 && !renderer.isReady(); i++) await new Promise((r) => setTimeout(r, 20));
    const time = Math.min(anim.timing.duration * 0.42, anim.timing.duration - 0.05);
    renderer.renderAt(time);
    const out = canvas.getContext("2d")!;
    out.drawImage(tc, 0, 0, width, height);
    const data = canvas.toDataURL("image/jpeg", 0.78);
    canvas.width = 0;
    canvas.height = 0;
    memory.set(key, data);
    storeThumb(key, data);
    return data;
  });
}

/** Render a thumbnail of the user's actual project (used for local + cloud project cards). */
export function renderProjectThumbnail(project: ProjectState, media: Map<string, MediaRecord>, width = 480): Promise<string> {
  return enqueue(async () => {
    const def = getTemplate(project.templateId);
    const height = Math.max(2, Math.round(width / (project.width / project.height)));
    const { SceneRenderer: SR } = await import("@/engine/renderer/scene-renderer");
    const { loadMediaTexture, renderBackgroundTexture } = await import("@/engine/media/textures");
    const { drawOverlays } = await import("@/engine/export/overlay2d");
    const glCanvas = document.createElement("canvas");
    glCanvas.width = width;
    glCanvas.height = height;
    const out = document.createElement("canvas");
    out.width = width;
    out.height = height;
    const ctx = out.getContext("2d")!;
    const renderer = new SR(glCanvas, true);
    const loaded: { dispose: () => void }[] = [];
    let bgTex: ThreeNS.CanvasTexture | null = null;
    const urls: string[] = [];
    try {
      renderer.setSize(width, height, 1);
      const anim = project.animation;
      renderer.setProject({ template: def, animation: anim, cardCount: project.slots.length, aspect: width / height });
      for (const slot of project.slots) {
        if (!slot.mediaId) continue;
        const rec = media.get(slot.mediaId);
        if (!rec) continue;
        const t = await loadMediaTexture(rec, slot);
        loaded.push(t);
        renderer.setCardTexture(slot.index, t.texture);
      }
      const bg = anim.background;
      const bgRec = bg.mode === "image" && bg.imageId ? media.get(bg.imageId) : undefined;
      if (bgRec) {
        bgTex = await renderBackgroundTexture(bgRec.blob, bg, width / height);
        renderer.setBackgroundImage(bgTex);
      }
      const elements: Record<string, HTMLImageElement> = {};
      for (const layer of anim.layers) {
        if (layer.type !== "logo" || !layer.mediaId) continue;
        const rec = media.get(layer.mediaId);
        if (!rec) continue;
        const url = URL.createObjectURL(rec.blob);
        urls.push(url);
        const img = new Image();
        img.src = url;
        await new Promise<void>((resolve) => {
          img.onload = () => resolve();
          img.onerror = () => resolve();
          setTimeout(resolve, 1500);
        });
        elements[layer.mediaId] = img;
      }
      const { preloadSampleTextures } = await import("@/engine/media/placeholder");
      await preloadSampleTextures(project.slots.length);
      const time = anim.timing.duration * 0.4;
      renderer.renderAt(time);
      ctx.drawImage(glCanvas, 0, 0, width, height);
      drawOverlays(ctx, anim, time, width, height, elements);
      return out.toDataURL("image/jpeg", 0.72);
    } finally {
      renderer.dispose();
      for (const t of loaded) t.dispose();
      bgTex?.dispose();
      for (const u of urls) URL.revokeObjectURL(u);
      glCanvas.width = 0;
      glCanvas.height = 0;
      out.width = 0;
      out.height = 0;
    }
  });
}

export function cachedTemplateThumbnail(templateId: string, width = 448, height = 252): string | null {
  const key = `${templateId}:${width}x${height}`;
  if (memory.has(key)) return memory.get(key)!;
  const stored = loadStored();
  if (stored[key]) {
    memory.set(key, stored[key]);
    return stored[key];
  }
  return null;
}

export function templateAnimation(templateId: string): AnimationState {
  return defaultAnimation(getTemplate(templateId));
}
