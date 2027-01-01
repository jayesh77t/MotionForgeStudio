import { create } from "zustand";
import type { MediaKind, MediaMeta, MediaRecord } from "@/types/media";
import { IMAGE_TYPES, VIDEO_TYPES, LOGO_TYPES } from "@/types/media";
import { idb } from "@/lib/indexeddb";
import { newId } from "@/lib/utils";

const MAX_MB = Number(process.env.NEXT_PUBLIC_MAX_UPLOAD_MB ?? 200);
const MAX_BYTES = Math.min(1024, Math.max(1, MAX_MB)) * 1024 * 1024;

/** Blob cache lives outside React state (Blobs are not serialisable and never belong in Zustand). */
const blobCache = new Map<string, Blob>();
const listeners = new Set<() => void>();

export function onMediaChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function emit() {
  for (const fn of listeners) fn();
}

export function getMediaBlob(id: string): Blob | undefined {
  return blobCache.get(id);
}

export async function getMediaRecord(id: string): Promise<MediaRecord | undefined> {
  const cached = blobCache.get(id);
  if (cached) {
    const rec = await idb.get<MediaRecord>("media", id);
    if (rec) return rec;
  }
  return idb.get<MediaRecord>("media", id);
}

export async function loadMediaMap(ids: string[]): Promise<Map<string, MediaRecord>> {
  const out = new Map<string, MediaRecord>();
  for (const id of ids) {
    const rec = await getMediaRecord(id);
    if (rec) out.set(id, rec);
  }
  return out;
}

function toMeta(r: MediaRecord): MediaMeta {
  const { blob: _blob, ...meta } = r;
  void _blob;
  return meta;
}

async function sniff(file: File): Promise<{ ok: boolean; type: string }> {
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const ascii = (a: number, b: number) => String.fromCharCode(...head.slice(a, b));
  const hex = Array.from(head.slice(0, 4)).map((b) => b.toString(16).padStart(2, "0")).join("");
  const isJpeg = hex.startsWith("ffd8ff");
  const isPng = hex.startsWith("89504e47");
  const isGif = ascii(0, 4) === "GIF8";
  const isWebp = ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP";
  const isAvif = ascii(4, 8) === "ftyp" && (ascii(8, 12).includes("avif") || ascii(8, 12).includes("avis"));
  const isMp4 = ascii(4, 8) === "ftyp";
  const isWebm = hex.startsWith("1a45dfa3");
  const isSvg = /^\s*(<\?xml|<svg)/i.test(await file.slice(0, 200).text());
  if (isJpeg) return { ok: true, type: "image/jpeg" };
  if (isPng) return { ok: true, type: "image/png" };
  if (isGif) return { ok: true, type: "image/gif" };
  if (isWebp) return { ok: true, type: "image/webp" };
  if (isAvif) return { ok: true, type: "image/avif" };
  if (isWebm) return { ok: true, type: "video/webm" };
  if (isMp4) {
    const brand = ascii(8, 12);
    if (brand === "qt  ") return { ok: true, type: "video/quicktime" };
    return { ok: true, type: "video/mp4" };
  }
  if (isSvg) return { ok: true, type: "image/svg+xml" };
  return { ok: false, type: file.type || "application/octet-stream" };
}

interface Probed {
  width: number;
  height: number;
  duration: number;
  thumb?: string;
  blob: Blob;
}

async function probeImage(file: File | Blob, mime: string, thumbSize: number): Promise<Probed> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("The image cannot be decoded"));
      img.src = url;
    });
    // Trust decoded dimensions over headers.
    let width = img.naturalWidth || 1;
    let height = img.naturalHeight || 1;
    if (mime === "image/svg+xml") {
      width = 512;
      height = 512;
    }
    const canvas = document.createElement("canvas");
    const ratio = Math.min(1, thumbSize / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    const ctx = canvas.getContext("2d")!;
    if (mime !== "image/svg+xml") ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const thumb = mime === "image/svg+xml" ? undefined : canvas.toDataURL("image/jpeg", 0.72);
    return { width, height, duration: 0, thumb, blob: file };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function probeVideo(file: File | Blob, mime: string): Promise<Probed> {
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "metadata";
    video.src = url;
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("The video takes too long to load")), 8000);
      video.onloadedmetadata = () => {
        clearTimeout(timer);
        resolve();
      };
      video.onerror = () => {
        clearTimeout(timer);
        reject(new Error("This video format is not supported by your browser"));
      };
    });
    let width = video.videoWidth;
    let height = video.videoHeight;
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    let thumb: string | undefined;
    try {
      if (width && height) {
        await new Promise<void>((resolve) => {
          const t = setTimeout(resolve, 2500);
          video.onseeked = () => {
            clearTimeout(t);
            resolve();
          };
          video.currentTime = Math.min(0.2, Math.max(0, duration / 3));
        });
        const canvas = document.createElement("canvas");
        const ratio = Math.min(1, 240 / Math.max(width, height));
        canvas.width = Math.max(1, Math.round(width * ratio));
        canvas.height = Math.max(1, Math.round(height * ratio));
        canvas.getContext("2d")!.drawImage(video, 0, 0, canvas.width, canvas.height);
        thumb = canvas.toDataURL("image/jpeg", 0.7);
      }
    } catch {
      /* thumbnail optional */
    }
    if (!width || !height) {
      width = width || 1920;
      height = height || 1080;
    }
    return { width, height, duration, thumb, blob: file };
  } finally {
    URL.revokeObjectURL(url);
  }
}

interface MediaState {
  metas: MediaMeta[];
  ready: boolean;
  loading: boolean;
  error: string | null;
  init: () => Promise<void>;
  addFiles: (files: File[], intent: "card" | "logo" | "background") => Promise<{ added: MediaMeta[]; errors: string[] }>;
  remove: (id: string) => Promise<void>;
  clearAll: () => Promise<void>;
}

export const useMediaStore = create<MediaState>((set, get) => ({
  metas: [],
  ready: false,
  loading: false,
  error: null,

  async init() {
    if (get().ready || get().loading) return;
    set({ loading: true, error: null });
    try {
      const recs = await idb.getAll<MediaRecord>("media");
      for (const r of recs) blobCache.set(r.id, r.blob);
      recs.sort((a, b) => b.createdAt - a.createdAt);
      set({ metas: recs.map(toMeta), ready: true, loading: false });
    } catch (err) {
      set({ loading: false, error: err instanceof Error ? err.message : "Local media storage is unavailable", ready: true });
    }
  },

  async addFiles(files, intent) {
    const added: MediaMeta[] = [];
    const errors: string[] = [];
    set({ loading: true });
    for (const file of files) {
      try {
        if (file.size > MAX_BYTES) {
          errors.push(`${file.name}: larger than the ${MAX_MB} MB limit`);
          continue;
        }
        const sniffed = await sniff(file);
        if (!sniffed.ok) {
          errors.push(`${file.name}: not a supported image or video`);
          continue;
        }
        const mime = sniffed.type;
        const isVideo = VIDEO_TYPES.includes(mime);
        const isImage = IMAGE_TYPES.includes(mime);
        let kind: MediaKind;
        if (intent === "logo") {
          if (!LOGO_TYPES.includes(mime) && !isImage) {
            errors.push(`${file.name}: logos must be PNG, SVG or WebP`);
            continue;
          }
          kind = "logo";
        } else if (intent === "background") {
          if (!isImage) {
            errors.push(`${file.name}: background images must be JPG, PNG, WebP, AVIF or GIF`);
            continue;
          }
          kind = "background";
          void isVideo;
        } else {
          if (!isImage && !isVideo) {
            errors.push(`${file.name}: use JPG, PNG, WebP, AVIF, GIF, MP4, WebM or MOV`);
            continue;
          }
          if (VIDEO_TYPES.includes(file.type) && !isVideo && file.type) {
            // declared video but signature unknown -> reject
            errors.push(`${file.name}: file signature does not match a supported video`);
            continue;
          }
          kind = isVideo ? "video" : "image";
        }
        let blob: Blob = file;
        let mimeOut = mime;
        if (mime === "image/svg+xml") {
          const text = await file.slice(0, 400_000).text();
          if (/<script|onload\s*=|javascript:/i.test(text)) {
            const cleaned = text.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/\son\w+\s*=\s*("[^"]*"|'[^']*')/gi, "").replace(/javascript:/gi, "");
            blob = new Blob([cleaned], { type: "image/svg+xml" });
            mimeOut = "image/svg+xml";
          }
        }
        const probed = isVideo ? await probeVideo(blob, mimeOut) : await probeImage(blob, mimeOut, 320);
        const record: MediaRecord = {
          id: newId("m"),
          name: file.name.slice(0, 180),
          mime: mimeOut,
          kind,
          size: file.size,
          width: probed.width,
          height: probed.height,
          duration: probed.duration,
          createdAt: Date.now(),
          blob,
          thumb: probed.thumb,
        };
        await idb.put("media", record);
        blobCache.set(record.id, record.blob);
        const meta = toMeta(record);
        added.push(meta);
      } catch (err) {
        if (idb.isQuotaError(err)) errors.push("Browser storage is full. Remove some media to free space.");
        else errors.push(`${file.name}: ${err instanceof Error ? err.message : "could not be processed"}`);
      }
    }
    const metas = [...added, ...get().metas].sort((a, b) => b.createdAt - a.createdAt);
    set({ metas, loading: false });
    emit();
    return { added, errors };
  },

  async remove(id) {
    await idb.delete("media", id).catch(() => undefined);
    blobCache.delete(id);
    set({ metas: get().metas.filter((m) => m.id !== id) });
    emit();
  },

  async clearAll() {
    await idb.clear("media").catch(() => undefined);
    blobCache.clear();
    set({ metas: [] });
    emit();
  },
}));
