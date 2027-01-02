import * as THREE from "three";
import type { ProjectState } from "@/types/animation";
import type { MediaRecord } from "@/types/media";
import { getTemplate } from "../templates";
import { AnimosCanvasRenderer } from "../renderer/canvas-renderer";
import { loadMediaTexture, renderBackgroundTexture, type LoadedTexture } from "../media/textures";
import { drawOverlays, type OverlayElement } from "./overlay2d";

export type ExportFormat = "mp4" | "webm";
export type ExportQuality = "low" | "medium" | "high";

export interface ExportOptions {
  project: ProjectState;
  media: Map<string, MediaRecord>;
  format: ExportFormat;
  width: number;
  height: number;
  fps: number;
  quality: ExportQuality;
  duration: number;
  onProgress?: (info: { frame: number; total: number; stage: string }) => void;
  signal?: AbortSignal;
}

export interface ExportResult {
  blob: Blob;
  extension: string;
  mime: string;
  width: number;
  height: number;
  fps: number;
  duration: number;
  encoder: string;
}

export class ExportCancelledError extends Error {
  constructor() {
    super("Export cancelled");
    this.name = "ExportCancelledError";
  }
}

export interface PreflightResult {
  ok: boolean;
  encoder: "webcodecs" | "mediarecorder" | null;
  codec: string | null;
  messages: string[];
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw new ExportCancelledError();
}

/** H.264 plays in VLC, phones and WhatsApp, but only up to 4K. */
const H264_MAX_LONG_EDGE = 4096;
const H264_MAX_PIXELS = 4096 * 2304;

async function pickCodec(format: ExportFormat, width: number, height: number): Promise<string | null> {
  try {
    const mb = await import("mediabunny");
    // MP4 is H.264 only (AV1 in MP4 does not play in many players). WebM prefers VP9.
    const codecs: string[] = format === "mp4" ? ["avc"] : ["vp9", "vp8"];
    const chosen = await mb.getFirstEncodableVideoCodec(codecs as Parameters<typeof mb.getFirstEncodableVideoCodec>[0], { width, height });
    return chosen ?? null;
  } catch {
    return null;
  }
}

function hasWebCodecs(): boolean {
  return typeof window !== "undefined" && "VideoEncoder" in window && "VideoFrame" in window;
}

export async function preflightExport(opts: {
  format: ExportFormat;
  width: number;
  height: number;
  fps: number;
  duration: number;
}): Promise<PreflightResult> {
  const messages: string[] = [];
  const pixels = opts.width * opts.height;
  if (opts.width > 7680 || opts.height > 7680) {
    return { ok: false, encoder: null, codec: null, messages: ["Output dimensions above 7680 px are not supported in a browser."] };
  }
  if (opts.format === "mp4" && (Math.max(opts.width, opts.height) > H264_MAX_LONG_EDGE || pixels > H264_MAX_PIXELS)) {
    return {
      ok: false,
      encoder: null,
      codec: null,
      messages: ["MP4 uses H.264. H.264 stops at 4K for smooth playback in VLC, phones and WhatsApp. Pick 4K or lower for MP4, or pick WebM for 8K."],
    };
  }
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  if (pixels > 3840 * 2160) {
    messages.push("8K export is very memory heavy. Keep other tabs closed and prefer a short duration.");
  } else if (pixels > 2560 * 1440 && mem !== undefined && mem <= 4) {
    messages.push("Your device reports low memory. A lower resolution will be more reliable.");
  }
  if (opts.fps > 30 && pixels > 2560 * 1440) {
    messages.push("High frame rates at this resolution may be slow on software encoders.");
  }
  if (hasWebCodecs()) {
    const codec = await pickCodec(opts.format, opts.width, opts.height);
    if (codec) return { ok: true, encoder: "webcodecs", codec, messages };
    messages.push(
      opts.format === "mp4"
        ? `This browser cannot encode H.264 MP4 at ${opts.width}x${opts.height}. Try 1080p or 4K, use WebM, or open the app in Chrome or Edge.`
        : `No browser encoder is available for WebM at ${opts.width}x${opts.height}.`,
    );
  } else {
    messages.push("WebCodecs is not available in this browser.");
  }
  // Fallback: MediaRecorder
  if (typeof MediaRecorder !== "undefined") {
    const mime = fallbackMime(opts.format);
    if (mime) {
      messages.push("Falling back to real-time MediaRecorder capture. Keep this tab in the foreground while it renders.");
      return { ok: true, encoder: "mediarecorder", codec: mime, messages };
    }
  }
  messages.push("This browser cannot encode the selected format. Try WebM or a lower resolution.");
  return { ok: false, encoder: null, codec: null, messages };
}

function fallbackMime(format: ExportFormat): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  const candidates =
    format === "mp4"
      ? ["video/mp4;codecs=avc1.42E01E", "video/mp4;codecs=avc1", "video/mp4"]
      : ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  return candidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? null;
}

function bitrateFor(width: number, height: number, fps: number, quality: ExportQuality): number {
  const bpp = quality === "high" ? 0.12 : quality === "medium" ? 0.08 : 0.05;
  const cap = quality === "high" ? 24_000_000 : quality === "medium" ? 12_000_000 : 6_000_000;
  return Math.round(Math.min(cap, Math.max(800_000, width * height * fps * bpp)));
}

/** Prepare the offscreen render surface for an export. */
async function prepareSurface(opts: ExportOptions) {
  const project = opts.project;
  const template = getTemplate(project.templateId);
  const w = opts.width;
  const h = opts.height;

  const templateCanvas = document.createElement("canvas");
  templateCanvas.width = w;
  templateCanvas.height = h;
  const composite = document.createElement("canvas");
  composite.width = w;
  composite.height = h;
  const ctx2d = composite.getContext("2d", { alpha: false })!;
  ctx2d.fillStyle = "#000";
  ctx2d.fillRect(0, 0, w, h);

  let renderer: AnimosCanvasRenderer | null = null;
  const images: (HTMLImageElement | HTMLVideoElement)[] = [];
  let bgTex: null = null;
  const overlayEls: Record<string, OverlayElement> = {};
  const overlayUrls: string[] = [];

  try {
    const { AnimosCanvasRenderer: ACR } = await import("../renderer/canvas-renderer");
    renderer = new ACR(templateCanvas);
    renderer.setSize(w, h, 1);
    renderer.setProject({ template, animation: project.animation, cardCount: project.slots.length, aspect: w / h });

    // Build image list (sample photos for empty slots).
    for (let i = 0; i < project.slots.length; i++) {
      const slot = project.slots[i];
      let el: HTMLImageElement | HTMLVideoElement;
      if (slot.mediaId) {
        const rec = opts.media.get(slot.mediaId);
        if (rec && (rec.kind === "video" || rec.mime.startsWith("video/"))) {
          const v = document.createElement("video");
          v.muted = true; v.loop = true; v.playsInline = true; v.preload = "auto";
          v.src = URL.createObjectURL(rec.blob);
          await new Promise<void>((resolve) => { v.onloadeddata = () => resolve(); v.onerror = () => resolve(); setTimeout(resolve, 2500); });
          el = v;
        } else if (rec) {
          const img = new Image();
          img.src = URL.createObjectURL(rec.blob);
          await new Promise<void>((resolve) => { img.onload = () => resolve(); img.onerror = () => resolve(); });
          el = img;
        } else {
          const img = new Image();
          img.src = `/samples/sample-${String((i % 12) + 1).padStart(2, "0")}.jpg`;
          await new Promise<void>((resolve) => { img.onload = () => resolve(); img.onerror = () => resolve(); });
          el = img;
        }
      } else {
        const img = new Image();
        img.src = `/samples/sample-${String((i % 12) + 1).padStart(2, "0")}.jpg`;
        await new Promise<void>((resolve) => { img.onload = () => resolve(); img.onerror = () => resolve(); });
        el = img;
      }
      images[i] = el;
    }
    renderer.setImages(images);
    // Background image for image-mode backdrops.
    const bgCfg = project.animation.background;
    if (bgCfg.mode === "image" && bgCfg.imageId) {
      const bgRec = opts.media.get(bgCfg.imageId);
      if (bgRec) {
        const bgImg = new Image();
        bgImg.src = URL.createObjectURL(bgRec.blob);
        await new Promise<void>((resolve) => { bgImg.onload = () => resolve(); bgImg.onerror = () => resolve(); });
        renderer.setBackgroundImage(bgImg);
      }
    }
    // Overlay elements (logos / images used by layers)
    const needed = new Set<string>();
    for (const layer of project.animation.layers) {
      if (layer.type === "logo" && layer.mediaId) needed.add(layer.mediaId);
    }
    for (const id of needed) {
      const rec = opts.media.get(id);
      if (!rec) continue;
      const url = URL.createObjectURL(rec.blob);
      overlayUrls.push(url);
      if (rec.kind === "video" || rec.mime.startsWith("video/")) {
        const v = document.createElement("video");
        v.muted = true;
        v.loop = true;
        v.playsInline = true;
        v.preload = "auto";
        v.src = url;
        await new Promise<void>((resolve) => {
          v.onloadeddata = () => resolve();
          v.onerror = () => resolve();
          setTimeout(resolve, 2500);
        });
        overlayEls[id] = v;
      } else {
        const img = new Image();
        img.src = url;
        await new Promise<void>((resolve) => {
          img.onload = () => resolve();
          img.onerror = () => resolve();
        });
        overlayEls[id] = img;
      }
    }
  } catch (err) {
    renderer?.dispose();
    for (const u of overlayUrls) URL.revokeObjectURL(u);
    throw err;
  }

  const drawFrame = (time: number) => {
    renderer!.renderAt(time);
    ctx2d.drawImage(templateCanvas, 0, 0, w, h);
    drawOverlays(ctx2d, project.animation, time, w, h, overlayEls);
  };

  const cleanup = () => {
    renderer?.dispose();
    for (const u of overlayUrls) URL.revokeObjectURL(u);
    templateCanvas.width = 0;
    templateCanvas.height = 0;
    composite.width = 0;
    composite.height = 0;
  };

  return { composite, ctx2d, drawFrame, cleanup };
}

async function encodeWithWebCodecs(
  opts: ExportOptions,
  surface: Awaited<ReturnType<typeof prepareSurface>>,
  codec: string,
): Promise<ExportResult> {
  const mb = await import("mediabunny");
  const { Output, Mp4OutputFormat, WebMOutputFormat, BufferTarget, CanvasSource, Quality } = mb;
  // Fast start puts the index at the front of the MP4, so players start at once.
  const format = opts.format === "mp4" ? new Mp4OutputFormat({ fastStart: "in-memory" }) : new WebMOutputFormat();
  const target = new BufferTarget();
  const output = new Output({ format, target });
  // Bitrate based quality gives a smooth file with a size that is easy to share.
  const quality = new Quality({ bitrate: bitrateFor(opts.width, opts.height, opts.fps, opts.quality), bitrateMode: "variable" });
  const source = new CanvasSource(surface.composite, {
    codec: codec as import("mediabunny").VideoCodec,
    quality,
    keyFrameInterval: 2,
  });
  output.addVideoTrack(source, { frameRate: opts.fps });
  await output.start();
  const total = Math.max(1, Math.round(opts.duration * opts.fps));
  const frameDur = 1 / opts.fps;
  try {
    for (let i = 0; i < total; i++) {
      throwIfAborted(opts.signal);
      surface.drawFrame(i * frameDur);
      await source.add(i * frameDur, frameDur);
      if (i % 2 === 0 || i === total - 1) opts.onProgress?.({ frame: i + 1, total, stage: "Rendering and encoding" });
    }
    await output.finalize();
  } catch (err) {
    try {
      if (output.state === "started" || output.state === "pending") await output.cancel();
    } catch {
      /* ignore cancel errors */
    }
    throw err;
  }
  const buffer = target.buffer;
  if (!buffer) throw new Error("Encoder returned no data");
  const mime = opts.format === "mp4" ? "video/mp4" : "video/webm";
  opts.onProgress?.({ frame: total, total, stage: "Finalising file" });
  return {
    blob: new Blob([buffer], { type: mime }),
    extension: opts.format,
    mime,
    width: opts.width,
    height: opts.height,
    fps: opts.fps,
    duration: opts.duration,
    encoder: `WebCodecs (${codec})`,
  };
}

async function encodeWithMediaRecorder(
  opts: ExportOptions,
  surface: Awaited<ReturnType<typeof prepareSurface>>,
  mime: string,
): Promise<ExportResult> {
  const stream = (surface.composite as HTMLCanvasElement & { captureStream(fps?: number): MediaStream }).captureStream(opts.fps);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bitrateFor(opts.width, opts.height, opts.fps, opts.quality) });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  const stopped = new Promise<void>((resolve, reject) => {
    rec.onstop = () => resolve();
    rec.onerror = () => reject(new Error("MediaRecorder failed"));
  });
  const total = Math.max(1, Math.round(opts.duration * opts.fps));
  rec.start(250);
  const start = performance.now();
  try {
    await new Promise<void>((resolve, reject) => {
      const tick = () => {
        if (opts.signal?.aborted) {
          reject(new ExportCancelledError());
          return;
        }
        const elapsed = (performance.now() - start) / 1000;
        const t = Math.min(opts.duration - 1e-4, elapsed);
        surface.drawFrame(t);
        const frame = Math.min(total, Math.floor(elapsed * opts.fps) + 1);
        opts.onProgress?.({ frame, total, stage: "Real-time capture" });
        if (elapsed >= opts.duration) {
          resolve();
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  } catch (err) {
    try {
      rec.stop();
    } catch {
      /* ignore */
    }
    stream.getTracks().forEach((t) => t.stop());
    throw err;
  }
  rec.stop();
  await stopped;
  stream.getTracks().forEach((t) => t.stop());
  const isMp4 = mime.includes("mp4");
  return {
    blob: new Blob(chunks, { type: isMp4 ? "video/mp4" : "video/webm" }),
    extension: isMp4 ? "mp4" : "webm",
    mime: isMp4 ? "video/mp4" : "video/webm",
    width: opts.width,
    height: opts.height,
    fps: opts.fps,
    duration: opts.duration,
    encoder: "MediaRecorder",
  };
}

/**
 * Render every frame deterministically and encode a real video file.
 * WebCodecs + Mediabunny is the primary path; MediaRecorder is the fallback.
 */
export async function exportProject(opts: ExportOptions): Promise<ExportResult> {
  const pre = await preflightExport(opts);
  if (!pre.ok) throw new Error(pre.messages.join(" "));
  throwIfAborted(opts.signal);
  const surface = await prepareSurface(opts);
  try {
    if (pre.encoder === "webcodecs" && pre.codec) {
      try {
        return await encodeWithWebCodecs(opts, surface, pre.codec);
      } catch (err) {
        if (err instanceof ExportCancelledError) throw err;
        // Try the fallback when WebCodecs fails at runtime (e.g. out of memory at 8K).
        const fallback = fallbackMime(opts.format);
        if (!fallback) throw err;
        opts.onProgress?.({ frame: 0, total: 1, stage: "WebCodecs failed, using fallback encoder" });
      }
    }
    const fallback = fallbackMime(opts.format);
    if (!fallback) throw new Error("No compatible encoder is available in this browser.");
    return await encodeWithMediaRecorder(opts, surface, fallback);
  } finally {
    surface.cleanup();
  }
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
