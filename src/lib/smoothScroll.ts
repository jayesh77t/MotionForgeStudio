"use client";

import type Lenis from "lenis";

let instance: Lenis | null = null;
let pending: Promise<Lenis | null> | null = null;

/**
 * One Lenis smooth-scroll instance for the whole app, on the GSAP ticker
 * and synced with GSAP ScrollTrigger. Returns null for reduced motion.
 */
export function getLenis(): Promise<Lenis | null> {
  if (pending) return pending;
  pending = (async () => {
    if (typeof window === "undefined") return null;
    if (instance) return instance;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
    const [lenisMod, gsapMod, stMod] = await Promise.all([
      import("lenis"),
      import("gsap"),
      import("gsap/ScrollTrigger"),
    ]);
    if (instance) return instance;
    const LenisCtor = lenisMod.default;
    const gsap = gsapMod.gsap ?? gsapMod.default;
    const ScrollTrigger = stMod.ScrollTrigger ?? stMod.default;
    gsap.registerPlugin(ScrollTrigger);

    const l = new LenisCtor({ lerp: 0.12, wheelMultiplier: 1, autoRaf: false, anchors: true });
    l.on("scroll", ScrollTrigger.update);
    const raf = (time: number) => l.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    instance = l;
    return l;
  })();
  return pending;
}

export function getLenisNow(): Lenis | null {
  return instance;
}

export function destroyLenis(): void {
  instance?.destroy();
  instance = null;
  pending = null;
}
