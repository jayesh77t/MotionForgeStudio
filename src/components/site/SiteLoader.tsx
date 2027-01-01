"use client";

import * as React from "react";
import { LogoMark } from "@/components/ui/Logo";

const SEEN_KEY = "mf_loader_seen_v1";
let active = false;
let checked = false;

/** True while the full-screen loader is still on screen. False on repeat visits and client-side navigation. */
export function isLoaderShowing(): boolean {
  return active;
}

function hasSeenLoader(): boolean {
  try {
    return window.sessionStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

/** Full-screen page loader: logo mark, brand name and a progress bar. Shows on the first visit only. */
export function SiteLoader() {
  const [phase, setPhase] = React.useState<"show" | "out" | "gone">("show");
  const fillRef = React.useRef<HTMLSpanElement>(null);

  // Show the loader only once per browser session. Later visits skip it and show the page at once.
  React.useEffect(() => {
    if (checked) return;
    checked = true;
    if (hasSeenLoader()) {
      active = false;
      setPhase("gone");
      return;
    }
    active = true;
    try {
      window.sessionStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* storage blocked: show the loader this time */
    }
  }, []);

  // Smooth frame-driven progress. The bar glides toward a slow baseline, then eases to 100% when the page is ready.
  React.useEffect(() => {
    if (phase !== "show") return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let progress = 0;
    let ready = false;
    let readyAt = 0;
    let last = performance.now();
    let start = last;

    const onLoad = () => {
      if (ready) return;
      ready = true;
      readyAt = performance.now();
    };
    if (document.readyState === "complete") onLoad();
    else window.addEventListener("load", onLoad, { once: true });

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (reduce) {
        progress = 1;
      } else {
        // Slow crawl: fast at first, then settles near 85% while the page finishes loading.
        const elapsed = (now - start) / 1000;
        const crawl = 0.86 * (1 - Math.exp(-elapsed * 2.2));
        const target = ready ? 1 : crawl;
        // Exponential smoothing keeps the motion continuous with no jumps.
        const k = ready ? 12 : 5;
        progress += (target - progress) * (1 - Math.exp(-dt * k));
        if (ready && progress > 0.997) progress = 1;
      }
      if (fillRef.current) fillRef.current.style.transform = `scaleX(${progress})`;

      if (progress >= 1 && (ready || reduce) && now - readyAt > 60) {
        setPhase("out");
        window.setTimeout(() => {
          active = false;
          setPhase("gone");
        }, 620);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    // Safety cap: never hold the page longer than 2.4s.
    const cap = window.setTimeout(() => {
      if (!ready) {
        ready = true;
        readyAt = performance.now();
        progress = Math.max(progress, 0.9);
      }
    }, 2400);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(cap);
      window.removeEventListener("load", onLoad);
    };
  }, [phase]);

  if (phase === "gone") return null;
  return (
    <div className={`mf-loader${phase === "out" ? " is-out" : ""}`} aria-hidden>
      <div className="mf-loader-inner">
        <LogoMark className="mf-loader-mark" />
        <span className="mf-loader-name">
          {"MotionForge".split("").map((ch, i) => (
            <span key={i} style={{ ["--i" as string]: i }}>
              {ch}
            </span>
          ))}
        </span>
        <span className="mf-loader-bar">
          <span ref={fillRef} />
        </span>
      </div>
    </div>
  );
}
