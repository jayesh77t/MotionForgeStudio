import type { AnimValue, EasingName, Keyframe, Track } from "@/types/animation";

export const EASING_NAMES: { id: EasingName; label: string }[] = [
  { id: "linear", label: "Linear" },
  { id: "easeIn", label: "Ease In" },
  { id: "easeOut", label: "Ease Out" },
  { id: "easeInOut", label: "Ease In Out" },
  { id: "cubicBezier", label: "Cubic Bezier" },
  { id: "step", label: "Step" },
];

function cubicBezierY(t: number, x1: number, y1: number, x2: number, y2: number): number {
  // Solve x(s) = t with Newton iterations, then return y(s).
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = (s: number) => ((ax * s + bx) * s + cx) * s;
  const sampleY = (s: number) => ((ay * s + by) * s + cy) * s;
  const sampleDX = (s: number) => (3 * ax * s + 2 * bx) * s + cx;
  let s = t;
  for (let i = 0; i < 6; i++) {
    const dx = sampleX(s) - t;
    if (Math.abs(dx) < 1e-6) break;
    const d = sampleDX(s);
    if (Math.abs(d) < 1e-6) break;
    s -= dx / d;
  }
  s = Math.min(1, Math.max(0, s));
  return sampleY(s);
}

export function applyEasing(easing: EasingName, t: number): number {
  const x = Math.min(1, Math.max(0, t));
  switch (easing) {
    case "linear":
      return x;
    case "easeIn":
      return x * x * x;
    case "easeOut":
      return 1 - Math.pow(1 - x, 3);
    case "easeInOut":
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    case "cubicBezier":
      // Smooth, snappy custom curve (0.65, 0, 0.35, 1)
      return cubicBezierY(x, 0.65, 0, 0.35, 1);
    case "step":
      return x >= 1 ? 1 : 0;
    default:
      return x;
  }
}

export function isColorString(v: AnimValue): v is string {
  return typeof v === "string" && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v);
}

export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

export function lerpValue(a: AnimValue, b: AnimValue, t: number): AnimValue {
  if (typeof a === "number" && typeof b === "number") return a + (b - a) * t;
  if (isColorString(a) && isColorString(b)) {
    const [r1, g1, b1] = hexToRgb(a);
    const [r2, g2, b2] = hexToRgb(b);
    return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
  }
  return t < 1 ? a : b;
}

/**
 * Evaluate a list of keyframes at a given time.
 * The easing stored on a keyframe controls the segment that STARTS at that keyframe.
 */
export function evaluateKeyframes(keyframes: Keyframe[], time: number, fallback: AnimValue): AnimValue {
  if (!keyframes.length) return fallback;
  const sorted = [...keyframes].sort((a, b) => a.time - b.time);
  if (time <= sorted[0].time) return sorted[0].value;
  const last = sorted[sorted.length - 1];
  if (time >= last.time) return last.value;
  for (let i = 0; i < sorted.length - 1; i++) {
    const k0 = sorted[i];
    const k1 = sorted[i + 1];
    if (time >= k0.time && time <= k1.time) {
      const span = k1.time - k0.time;
      const raw = span <= 0 ? 1 : (time - k0.time) / span;
      const eased = applyEasing(k0.easing, raw);
      return lerpValue(k0.value, k1.value, eased);
    }
  }
  return last.value;
}

export function findTrack(tracks: Track[], target: string, property: string): Track | undefined {
  return tracks.find((t) => t.target === target && t.property === property);
}

/** Build an evaluator bound to one timeline time. */
export function createAnimator(tracks: Track[], time: number) {
  return function value<T extends AnimValue>(target: string, property: string, base: T): T {
    const track = findTrack(tracks, target, property);
    // Hidden tracks are muted; locked tracks still play.
    if (!track || track.hidden || !track.keyframes.length) return base;
    return evaluateKeyframes(track.keyframes, time, base) as T;
  };
}

export function uid(prefix = "id"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`;
}
