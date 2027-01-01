"use client";

import * as React from "react";
import { Shield } from "lucide-react";
import type { SceneRenderer } from "@/engine/renderer/scene-renderer";
import type { LoadedTexture } from "@/engine/media/textures";
import { getTemplate } from "@/engine/templates";
import { mapTimelineTime } from "@/engine/animation/time";
import { useEditorStore, type PreviewQuality } from "@/stores/editor-store";
import { getMediaRecord, onMediaChange, useMediaStore } from "@/stores/media-store";
import { cn } from "@/lib/utils";
import { LayerOverlay } from "./LayerOverlay";

const SAMPLE_COUNT = 12;

export function PreviewStage() {
  const project = useEditorStore((s) => s.project);
  const playhead = useEditorStore((s) => s.playhead);
  const playing = useEditorStore((s) => s.playing);
  const previewQuality = useEditorStore((s) => s.previewQuality);
  const playbackSpeed = useEditorStore((s) => s.playbackSpeed);
  const showSafeArea = useEditorStore((s) => s.showSafeArea);
  const selectLayer = useEditorStore((s) => s.selectLayer);

  const outerRef = React.useRef<HTMLDivElement | null>(null);
  const areaRef = React.useRef<HTMLDivElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const rendererRef = React.useRef<any>(null);
  const dirtyRef = React.useRef(true);
  const imagesRef = React.useRef<(HTMLImageElement | HTMLVideoElement)[]>([]);
  const lastVideoSync = React.useRef(0);
  const [ready, setReady] = React.useState(false);
  const [area, setArea] = React.useState({ w: 800, h: 500 });
  const [mediaTick, setMediaTick] = React.useState(0);
  const metas = useMediaStore((s) => s.metas);

  const aspect = project ? project.width / Math.max(1, project.height) : 16 / 9;

  React.useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      setArea({ w: Math.max(160, r.width), h: Math.max(120, r.height) });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  React.useEffect(() => {
    return useEditorStore.subscribe(() => {
      dirtyRef.current = true;
    });
  }, []);

  React.useEffect(() => onMediaChange(() => setMediaTick((t) => t + 1)), []);

  // create renderer + loop
  React.useEffect(() => {
    let cancelled = false;
    let raf = 0;
    let last = performance.now();
    const canvas = canvasRef.current;
    if (!canvas) return;

    (async () => {
      try {
        const { AnimosCanvasRenderer } = await import("@/engine/renderer/canvas-renderer");
        if (cancelled) return;
        const renderer = new AnimosCanvasRenderer(canvas);
        rendererRef.current = renderer;
        setReady(true);

        const loop = (now: number) => {
          if (cancelled) return;
          const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
          last = now;
          const st = useEditorStore.getState();
          if (st.playing && st.project) {
            const dur = Math.max(0.1, st.project.animation.timing.duration);
            let t = st.playhead + dt * st.playbackSpeed;
            if (t >= dur) t = t % dur;
            st.setPlayhead(t);
          }
          if (st.project && (dirtyRef.current || st.playing)) {
            if (renderer.isReady()) {
              dirtyRef.current = false;
              renderer.renderAt(st.playhead);
            }
          }
          raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);
      } catch (err) {
        console.error(err);
      }
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      rendererRef.current?.dispose();
      rendererRef.current = null;
    };
  }, []);

  // sync template / size / images
  React.useEffect(() => {
    const r = rendererRef.current;
    if (!r || !project || !ready) return;
    const def = getTemplate(project.templateId);
    const quality: Exclude<PreviewQuality, "auto"> =
      previewQuality === "auto" ? (project.slots.length > 20 ? "medium" : "high") : previewQuality;
    const longEdge = quality === "low" ? 640 : quality === "medium" ? 1024 : 1440;
    const rw = aspect >= 1 ? longEdge : Math.round(longEdge * aspect);
    const rh = aspect >= 1 ? Math.round(longEdge / aspect) : longEdge;
    r.setSize(Math.max(2, rw), Math.max(2, rh), 1);
    r.setProject({ template: def, animation: project.animation, cardCount: project.slots.length, aspect });
    r.setImages(imagesRef.current);
    dirtyRef.current = true;
  }, [project?.templateId, project?.slots.length, aspect, previewQuality, ready]);

  React.useEffect(() => {
    const r = rendererRef.current;
    if (!r || !project || !ready) return;
    r.updateAnimation(project.animation);
    dirtyRef.current = true;
  }, [project?.animation, ready]);

  // load images for slots
  const slots = project?.slots;
  const background = project?.animation.background;
  React.useEffect(() => {
    if (!project || !slots || !ready) return;
    let cancelled = false;
    (async () => {
      const imgs: (HTMLImageElement | HTMLVideoElement)[] = new Array(project.slots.length);
      for (let i = 0; i < project.slots.length; i++) {
        const slot = project.slots[i];
        if (slot.mediaId) {
          try {
            const rec = await getMediaRecord(slot.mediaId);
            if (rec && (rec.kind === "video" || rec.mime.startsWith("video/"))) {
              const v = document.createElement("video");
              v.muted = true; v.loop = true; v.playsInline = true; v.preload = "auto";
              v.src = URL.createObjectURL(rec.blob);
              await new Promise<void>((resolve) => { v.onloadeddata = () => resolve(); v.onerror = () => resolve(); setTimeout(resolve, 2500); });
              imgs[i] = v;
            } else if (rec) {
              const img = new Image();
              img.src = URL.createObjectURL(rec.blob);
              await new Promise<void>((resolve) => { img.onload = () => resolve(); img.onerror = () => resolve(); });
              imgs[i] = img;
            } else {
              const img = new Image();
              img.src = `/samples/sample-${String((i % 12) + 1).padStart(2, "0")}.jpg`;
              await new Promise<void>((resolve) => { img.onload = () => resolve(); img.onerror = () => resolve(); });
              imgs[i] = img;
            }
          } catch {
            const img = new Image();
            img.src = `/samples/sample-${String((i % 12) + 1).padStart(2, "0")}.jpg`;
            await new Promise<void>((resolve) => { img.onload = () => resolve(); img.onerror = () => resolve(); });
            imgs[i] = img;
          }
        } else {
          const img = new Image();
          img.src = `/samples/sample-${String((i % 12) + 1).padStart(2, "0")}.jpg`;
          await new Promise<void>((resolve) => { img.onload = () => resolve(); img.onerror = () => resolve(); });
          imgs[i] = img;
        }
        if (cancelled) return;
      }
      if (cancelled) return;
      imagesRef.current = imgs;
      rendererRef.current?.setImages(imgs);

      // Background image for the animos backdrop (image mode).
      let bgImg: HTMLImageElement | null = null;
      if (background?.mode === "image" && background.imageId) {
        try {
          const rec = await getMediaRecord(background.imageId);
          if (rec) {
            const img = new Image();
            img.src = URL.createObjectURL(rec.blob);
            await new Promise<void>((resolve) => { img.onload = () => resolve(); img.onerror = () => resolve(); });
            if (!cancelled) bgImg = img;
          }
        } catch {
          bgImg = null;
        }
      }
      if (!cancelled) rendererRef.current?.setBackgroundImage(bgImg);
      dirtyRef.current = true;
    })();
    return () => { cancelled = true; };
  }, [slots, background, mediaTick, ready]);

  if (!project) return <div className="flex h-full items-center justify-center text-sm text-muted">Loading editor…</div>;

  const def = getTemplate(project.templateId);
  const fit = Math.min(Math.max(160, area.w - 72) / project.width, Math.max(120, area.h - 72) / project.height);
  const dispW = Math.max(80, Math.round(project.width * fit));
  const dispH = Math.max(60, Math.round(project.height * fit));

  return (
    <div ref={outerRef} className="flex h-full min-h-0 flex-col bg-base">
      <div ref={areaRef} className="mf-dot-grid relative flex min-h-0 flex-1 items-center justify-center overflow-auto p-9" data-lenis-prevent onPointerDown={() => selectLayer(null)}>
        <div
          className="relative shrink-0 overflow-hidden rounded-2xl ring-1 ring-line"
          style={{ width: dispW, height: dispH, boxShadow: "0 12px 40px rgba(0,0,0,0.5), 0 4px 12px rgba(0,0,0,0.3)" }}
        >
          <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-label="Animation preview" />
          <LayerOverlay anim={project.animation} time={playhead} width={dispW} height={dispH} />
          {showSafeArea ? (
            <>
              <div className="pointer-events-none absolute inset-[5%] rounded border border-dashed border-sky/60" />
              <div className="pointer-events-none absolute inset-[10%] rounded border border-dashed border-accent/60" />
            </>
          ) : null}
        </div>
      </div>
      <span className="sr-only" aria-live="polite">
        {def.name} preview · {metas.length} media items loaded
      </span>
    </div>
  );
}

export function PreviewStageLoading() {
  return (
    <div className={cn("flex h-full items-center justify-center bg-base text-xs text-muted")}>Preparing preview…</div>
  );
}
