export type MediaKind = "image" | "video" | "logo" | "background";

export interface MediaRecord {
  id: string;
  name: string;
  mime: string;
  kind: MediaKind;
  size: number;
  width: number;
  height: number;
  duration: number; // seconds for videos, 0 otherwise
  createdAt: number;
  blob: Blob;
  /** Small data URL preview generated at upload time. */
  thumb?: string;
}

export interface MediaMeta {
  id: string;
  name: string;
  mime: string;
  kind: MediaKind;
  size: number;
  width: number;
  height: number;
  duration: number;
  createdAt: number;
  thumb?: string;
}

export const IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/avif", "image/gif"];
export const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime"];
export const LOGO_TYPES = ["image/png", "image/svg+xml", "image/webp"];
export const FONT_TYPES = ["font/woff", "font/woff2", "font/ttf", "font/otf"];
