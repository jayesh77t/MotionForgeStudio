import type { TimingConfig } from "@/types/animation";

/**
 * Map a timeline time (seconds, 0..duration) to the template loop time.
 * All rendering (preview and export) goes through this single function so the
 * output stays frame-consistent.
 */
export function mapTimelineTime(time: number, timing: TimingConfig): { t: number; u: number } {
  const d = Math.max(0.1, timing.duration);
  let t = time - timing.startDelay;
  if (t <= 0) return { t: 0, u: 0 };
  t *= Math.max(0.05, timing.speed);
  if (timing.loop === "pingpong") {
    const period = 2 * d;
    const p = ((t % period) + period) % period;
    t = p <= d ? p : period - p;
  } else {
    t = ((t % d) + d) % d;
  }
  if (timing.reverse) t = ((d - t) % d + d) % d;
  return { t, u: t / d };
}

export interface TextAnimState {
  opacity: number;
  translateX: number; // px at 1080p reference
  translateY: number;
  scale: number;
  blur: number; // px
  // Typewriter/tracking are handled by callers via `reveal`
  reveal: number; // 0..1 (0 = hidden, 1 = fully revealed) for typewriter / tracking
  letterSpacingAdd: number;
}

/** Deterministic text animation state at loop progress u. */
export function evaluateTextAnim(
  anim: string,
  u: number,
  duration: number,
  animDuration: number,
  animDelay: number,
): TextAnimState {
  const base: TextAnimState = { opacity: 1, translateX: 0, translateY: 0, scale: 1, blur: 0, reveal: 1, letterSpacingAdd: 0 };
  if (anim === "none") return base;
  const t = u * duration;
  const dur = Math.max(0.05, Math.min(animDuration, duration));
  const inP = Math.min(1, Math.max(0, (t - animDelay) / dur));
  const outP = Math.min(1, Math.max(0, (t - (duration - animDelay - dur)) / dur));
  const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
  switch (anim) {
    case "fadeIn":
      return { ...base, opacity: easeOut(inP) };
    case "fadeOut":
      return { ...base, opacity: 1 - easeOut(outP) };
    case "slideUp":
      return { ...base, opacity: easeOut(inP), translateY: (1 - easeOut(inP)) * 70 };
    case "slideDown":
      return { ...base, opacity: easeOut(inP), translateY: -(1 - easeOut(inP)) * 70 };
    case "scaleReveal":
      return { ...base, opacity: easeOut(inP), scale: 0.6 + 0.4 * easeOut(inP) };
    case "blurReveal":
      return { ...base, opacity: easeOut(inP), blur: (1 - easeOut(inP)) * 18, scale: 1.04 - 0.04 * easeOut(inP) };
    case "typewriter":
      return { ...base, reveal: Math.min(1, Math.max(0, (t - animDelay) / dur)) };
    case "trackingReveal":
      return { ...base, opacity: easeOut(inP), letterSpacingAdd: (1 - easeOut(inP)) * 0.4 };
    case "pop": {
      const x = Math.min(1, Math.max(0, (t - animDelay) / dur));
      const c1 = 1.70158;
      const c3 = c1 + 1;
      const back = 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
      return { ...base, opacity: Math.min(1, x * 4), scale: 0.3 + 0.7 * back };
    }
    default:
      return base;
  }
}

/** Format seconds as mm:ss.cs */
export function formatTime(seconds: number): string {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  const cs = Math.floor((s % 1) * 100);
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
}
