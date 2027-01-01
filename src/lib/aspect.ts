export type AspectRatioId = "16:9" | "4:3" | "1:1" | "4:5" | "3:4" | "9:16";

export const ASPECT_RATIOS: { id: AspectRatioId; label: string; hint: string; w: number; h: number }[] = [
  { id: "16:9", label: "16:9", hint: "Landscape", w: 16, h: 9 },
  { id: "4:3", label: "4:3", hint: "Classic", w: 4, h: 3 },
  { id: "1:1", label: "1:1", hint: "Square", w: 1, h: 1 },
  { id: "4:5", label: "4:5", hint: "Portrait feed", w: 4, h: 5 },
  { id: "3:4", label: "3:4", hint: "Portrait", w: 3, h: 4 },
  { id: "9:16", label: "9:16", hint: "Reels / Shorts", w: 9, h: 16 },
];

export function aspectValue(id: string): number {
  const found = ASPECT_RATIOS.find((a) => a.id === id);
  return found ? found.w / found.h : 16 / 9;
}

/** Resolution presets expressed by the long edge ("720p" etc.). */
export const RESOLUTIONS = [
  { id: "720p", longEdge: 1280 },
  { id: "1080p", longEdge: 1920 },
  { id: "2K", longEdge: 2560 },
  { id: "4K", longEdge: 3840 },
  { id: "8K", longEdge: 7680 },
] as const;

export type ResolutionId = (typeof RESOLUTIONS)[number]["id"];

export const FRAME_RATES = [24, 25, 30, 50, 60] as const;

/**
 * Output dimensions for an aspect ratio + "long edge" resolution preset.
 * Even numbers are always returned because most video encoders require them.
 */
export function resolutionFor(aspectId: string, resolution: ResolutionId): { width: number; height: number } {
  const preset = RESOLUTIONS.find((r) => r.id === resolution) ?? RESOLUTIONS[1];
  const a = aspectValue(aspectId);
  let width: number;
  let height: number;
  if (a >= 1) {
    width = preset.longEdge;
    height = Math.round(preset.longEdge / a);
  } else {
    height = preset.longEdge;
    width = Math.round(preset.longEdge * a);
  }
  const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
  return { width: even(width), height: even(height) };
}

/** Canvas working size for editing/preview (short edge driven, max 1920). */
export function canvasSizeFor(aspectId: string): { width: number; height: number } {
  const a = aspectValue(aspectId);
  if (a >= 1) return { width: 1920, height: Math.round(1920 / a) };
  return { width: Math.round(1080 * a), height: 1080 };
}

export function pixelSizeForQuality(aspectId: string, quality: "low" | "medium" | "high" | "auto"): { width: number; height: number } {
  const a = aspectValue(aspectId);
  const longEdge = quality === "low" ? 640 : quality === "medium" ? 1024 : 1440;
  if (a >= 1) return { width: longEdge, height: Math.round(longEdge / a) };
  return { width: Math.round(longEdge * a), height: longEdge };
}
