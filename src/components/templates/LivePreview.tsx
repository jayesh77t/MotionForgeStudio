"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { getTemplate } from "@/engine/templates";
import { defaultAnimation } from "@/engine/defaults";

export interface LivePreviewProps {
  templateId: string;
  animation?: ReturnType<typeof defaultAnimation>;
  className?: string;
  onReady?: () => void;
  paused?: boolean;
  startTime?: number;
  onError?: (message: string) => void;
}

export function LivePreview({ templateId, animation, className, onReady, paused = false, startTime = 0, onError }: LivePreviewProps) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const pausedRef = React.useRef(paused);
  pausedRef.current = paused;

  React.useEffect(() => {
    let cancelled = false;
    let raf = 0;
    let resizeRaf = 0;
    let renderer: any = null;
    let io: IntersectionObserver | null = null;
    let startIO: IntersectionObserver | null = null;
    let ro: ResizeObserver | null = null;
    let onVisibility: (() => void) | null = null;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const boot = async () => {
      try {
        const { AnimosCanvasRenderer } = await import("@/engine/renderer/canvas-renderer");
        if (cancelled) return;
        const def = getTemplate(templateId);
        const anim = animation ?? defaultAnimation(def);
        const count = Math.min(Math.max(def.slots, def.minSlots), 14);
        renderer = new AnimosCanvasRenderer(canvas);

        // Match the canvas bitmap to the real element box and screen pixels so
        // the preview stays sharp in square, wide and portrait cards.
        const applySize = () => {
          if (!renderer || cancelled) return;
          const parent = canvas.parentElement;
          const cssW = Math.max(80, Math.round(parent?.clientWidth || 320));
          const cssH = Math.max(60, Math.round(parent?.clientHeight || Math.round((cssW * 9) / 16)));
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const maxDim = 1600;
          let w = Math.round(cssW * dpr);
          let h = Math.round(cssH * dpr);
          const over = Math.max(w, h) / maxDim;
          if (over > 1) {
            w = Math.round(w / over);
            h = Math.round(h / over);
          }
          renderer.setSize(w, h, 1);
          renderer.setProject({ template: def, animation: anim, cardCount: count, aspect: cssW / cssH });
        };
        applySize();

        // load sample images in parallel
        const imgs = await Promise.all(
          Array.from({ length: count }, (_, i) => {
            return new Promise<HTMLImageElement>((res) => {
              const img = new Image();
              img.onload = () => res(img);
              img.onerror = () => res(img);
              img.src = `/samples/sample-${String((i % 12) + 1).padStart(2, "0")}.jpg`;
            });
          }),
        );
        if (cancelled) return;
        renderer.setImages(imgs);
        setError(null);
        onReady?.();
        const duration = Math.max(0.5, anim.timing.duration);
        let last = performance.now();
        let time = startTime;
        let visible = true;

        const tick = (now: number) => {
          raf = 0;
          if (cancelled) return;
          const dt = Math.min(0.1, (now - last) / 1000);
          last = now;
          if (!pausedRef.current) time = (time + dt) % duration;
          renderer?.renderAt(time);
          schedule();
        };
        const schedule = () => {
          if (cancelled || raf) return;
          if (!visible || document.hidden) return;
          raf = requestAnimationFrame(tick);
        };

        // Re-fit the bitmap when the card changes size.
        if (typeof ResizeObserver !== "undefined") {
          ro = new ResizeObserver(() => {
            if (resizeRaf) return;
            resizeRaf = requestAnimationFrame(() => {
              resizeRaf = 0;
              applySize();
              last = performance.now();
              schedule();
            });
          });
          if (canvas.parentElement) ro.observe(canvas.parentElement);
        }

        // Stop drawing while the canvas is off-screen or the tab is hidden.
        io = new IntersectionObserver(
          (entries) => {
            visible = entries[0]?.isIntersecting ?? true;
            if (visible) {
              last = performance.now();
              schedule();
            }
          },
          { rootMargin: "120px 0px" },
        );
        io.observe(canvas);
        onVisibility = () => {
          if (!document.hidden) {
            last = performance.now();
            schedule();
          }
        };
        document.addEventListener("visibilitychange", onVisibility);
        schedule();
      } catch (err) {
        const message = err instanceof Error ? err.message : "Preview could not start.";
        setError(message);
        onError?.(message);
      }
    };

    // Start the preview only when it comes near the screen. Off-screen previews
    // cost no memory and no draw time, so page load and scrolling stay smooth.
    if (typeof IntersectionObserver !== "undefined") {
      startIO = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            startIO?.disconnect();
            startIO = null;
            boot();
          }
        },
        { rootMargin: "250px 0px" },
      );
      startIO.observe(canvas);
    } else {
      boot();
    }

    return () => {
      cancelled = true;
      startIO?.disconnect();
      cancelAnimationFrame(raf);
      cancelAnimationFrame(resizeRaf);
      io?.disconnect();
      ro?.disconnect();
      if (onVisibility) document.removeEventListener("visibilitychange", onVisibility);
      renderer?.dispose();
      renderer = null;
    };
  }, [templateId]);

  if (error) {
    return (
      <div className={cn("flex items-center justify-center bg-base-2 p-3 text-center text-[11px] text-muted", className)}>
        {error}
      </div>
    );
  }
  return <canvas ref={canvasRef} className={cn("block h-full w-full", className)} aria-label={`${templateId} live preview`} />;
}
