"use client";

import * as React from "react";
import { getSession } from "next-auth/react";
import { AlertTriangle, CheckCircle2, Download, Info, XCircle } from "lucide-react";
import { RESOLUTIONS, resolutionFor, type ResolutionId } from "@/lib/aspect";
import { useEditorStore } from "@/stores/editor-store";
import { loadProjectMedia, mediaIdsOf } from "@/lib/project-io";
import { Select, Spinner } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import {
  exportProject,
  preflightExport,
  downloadBlob,
  ExportCancelledError,
  type ExportFormat,
  type ExportQuality,
  type PreflightResult,
} from "@/engine/export/export-video";

const PRESET_KEY = "mf_export_preset_v1";

type Phase = "idle" | "running" | "done" | "error" | "cancelled";

interface Preset {
  format: ExportFormat;
  resolution: ResolutionId;
  fps: number;
  quality: ExportQuality;
}

const DEFAULT_PRESET: Preset = { format: "mp4", resolution: "1080p", fps: 30, quality: "high" };

function loadPreset(): Preset {
  try {
    const raw = localStorage.getItem(PRESET_KEY);
    if (!raw) return DEFAULT_PRESET;
    const p = JSON.parse(raw) as Partial<Preset>;
    const format: ExportFormat = p.format === "webm" ? "webm" : "mp4";
    const resolution = RESOLUTIONS.some((r) => r.id === p.resolution) ? (p.resolution as ResolutionId) : "1080p";
    const fps = [24, 25, 30, 50, 60].includes(Number(p.fps)) ? Number(p.fps) : 30;
    const quality: ExportQuality = p.quality === "low" || p.quality === "medium" ? p.quality : "high";
    return { format, resolution, fps, quality };
  } catch {
    return DEFAULT_PRESET;
  }
}

interface DoneResult {
  filename: string;
  url: string;
  size: number;
  width: number;
  height: number;
  fps: number;
  duration: number;
  encoder: string;
}

function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  disabled,
  ariaLabel,
}: {
  options: { value: T; label: string; title?: string }[];
  value: T;
  onChange: (v: T) => void;
  disabled?: boolean;
  ariaLabel: string;
}) {
  return (
    <div role="group" aria-label={ariaLabel} className="flex rounded-lg bg-base-2 p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            title={o.title}
            disabled={disabled}
            aria-pressed={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "flex-1 cursor-pointer rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
              active ? "bg-white/12 text-white" : "text-muted hover:text-ink",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function ExportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const project = useEditorStore((s) => s.project);
  const toast = useEditorStore((s) => s.toast);

  const [preset, setPreset] = React.useState<Preset>(DEFAULT_PRESET);
  const [phase, setPhase] = React.useState<Phase>("idle");
  const [progress, setProgress] = React.useState<{ frame: number; total: number; stage: string }>({ frame: 0, total: 1, stage: "" });
  const [error, setError] = React.useState<string | null>(null);
  const [preflight, setPreflight] = React.useState<PreflightResult | null>(null);
  const [missingMedia, setMissingMedia] = React.useState(0);
  const [done, setDone] = React.useState<DoneResult | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);
  const doneUrlRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    setPreset(loadPreset());
  }, []);

  React.useEffect(() => {
    return () => {
      if (doneUrlRef.current) URL.revokeObjectURL(doneUrlRef.current);
      abortRef.current?.abort();
    };
  }, []);

  const updatePreset = (patch: Partial<Preset>) => {
    setPreset((cur) => {
      const next = { ...cur, ...patch };
      try {
        localStorage.setItem(PRESET_KEY, JSON.stringify(next));
      } catch {
        /* ignore storage errors */
      }
      return next;
    });
    setPhase((p) => (p === "running" ? p : "idle"));
    setError(null);
  };

  const { width, height } = resolutionFor(project?.aspectRatio ?? "16:9", preset.resolution);
  const duration = project ? project.animation.timing.duration : 0;
  const totalFrames = Math.max(1, Math.round(duration * preset.fps));

  React.useEffect(() => {
    if (!open || !project) return;
    let cancelled = false;
    setPreflight(null);
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const res = await preflightExport({ format: preset.format, width, height, fps: preset.fps, duration });
          if (!cancelled) setPreflight(res);
        } catch (err) {
          if (!cancelled) setPreflight({ ok: false, encoder: null, codec: null, messages: [err instanceof Error ? err.message : "Could not check the encoder."] });
        }
        try {
          const media = await loadProjectMedia(project);
          const ids = mediaIdsOf(project);
          let missing = 0;
          for (const id of ids) if (!media.has(id)) missing++;
          if (!cancelled) setMissingMedia(missing);
        } catch {
          if (!cancelled) setMissingMedia(0);
        }
      })();
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, preset.format, preset.resolution, preset.fps, width, height, duration, project?.id, project?.slots, project?.animation.background, project?.animation.layers]);

  // Escape closes the dialog.
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, phase]);

  const start = async () => {
    if (!project || phase === "running") return;
    const controller = new AbortController();
    abortRef.current = controller;
    setPhase("running");
    setError(null);
    setProgress({ frame: 0, total: totalFrames, stage: "Preparing media" });
    if (doneUrlRef.current) {
      URL.revokeObjectURL(doneUrlRef.current);
      doneUrlRef.current = null;
    }
    setDone(null);

    const snapshot = useEditorStore.getState().project ?? project;
    try {
      const media = await loadProjectMedia(snapshot);
      const res = await exportProject({
        project: snapshot,
        media,
        format: preset.format,
        width,
        height,
        fps: preset.fps,
        quality: preset.quality,
        duration,
        onProgress: (info) => setProgress(info),
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      const base =
        (snapshot.name || "motionforge")
          .replace(/[^a-z0-9-_]+/gi, "-")
          .replace(/^-+|-+$/g, "")
          .slice(0, 60) || "motionforge";
      const filename = `${base}.${res.extension}`;
      const url = URL.createObjectURL(res.blob);
      doneUrlRef.current = url;
      setDone({
        filename,
        url,
        size: res.blob.size,
        width: res.width,
        height: res.height,
        fps: res.fps,
        duration: res.duration,
        encoder: res.encoder,
      });
      setPhase("done");
      downloadBlob(res.blob, filename);
      toast("Export complete. The file was downloaded.", "success");

      void (async () => {
        try {
          const session = await getSession();
          if (!session?.user) return;
          await fetch("/api/exports", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              projectId: snapshot.cloudId ?? null,
              projectName: snapshot.name || "Untitled project",
              format: preset.format,
              resolution: preset.resolution,
              frameRate: preset.fps,
              duration,
              status: "completed",
              width,
              height,
            }),
          });
        } catch {
          /* export history is optional */
        }
      })();
    } catch (err) {
      if (err instanceof ExportCancelledError || controller.signal.aborted) {
        setPhase("cancelled");
      } else {
        setPhase("error");
        setError(err instanceof Error ? err.message : "The export failed. Try another format or a lower resolution.");
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
    }
  };

  const handleClose = () => {
    if (phase === "running") {
      abortRef.current?.abort();
      toast("Export cancelled", "info");
    }
    onClose();
  };

  if (!open || !project) return null;

  const pct = Math.max(0, Math.min(100, Math.round((progress.frame / Math.max(1, progress.total)) * 100)));
  const running = phase === "running";
  const blockReason = !preflight ? "Checking this browser's encoders…" : !preflight.ok ? preflight.messages[preflight.messages.length - 1] ?? "This browser cannot encode the selected format." : null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4" onClick={handleClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Export video"
        onClick={(e) => e.stopPropagation()}
        className="mf-fade-up max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-line bg-panel p-5 shadow-2xl" data-lenis-prevent
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink">Export video</h2>
          <button type="button" onClick={handleClose} aria-label="Close export dialog" className="cursor-pointer rounded-md px-2 py-1 text-[#6e6e73] transition-colors hover:bg-base-2 hover:text-ink">
            ✕
          </button>
        </div>

        <div className="flex flex-col gap-4">
          <div>
            <p className="mb-1.5 text-[11px] font-medium text-muted">Format</p>
            <Segmented
              ariaLabel="Export format"
              disabled={running}
              value={preset.format}
              onChange={(v) => updatePreset({ format: v })}
              options={[
                { value: "mp4", label: "MP4 · H.264" },
                { value: "webm", label: "WebM · VP9" },
              ]}
            />
            <p className="mt-1.5 text-[10px] leading-relaxed text-[#6e6e73]">
              {preset.format === "mp4"
                ? "MP4 H.264 plays in VLC, phones and WhatsApp. Use 1080p or 4K for sharing."
                : "WebM is for the web and 8K files. WhatsApp and some players do not open WebM."}
            </p>
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-medium text-muted">Resolution</p>
            <Segmented
              ariaLabel="Export resolution"
              disabled={running}
              value={preset.resolution}
              onChange={(v) => updatePreset({ resolution: v, fps: v === "8K" ? Math.min(preset.fps, 30) : preset.fps })}
              options={RESOLUTIONS.map((r) => ({ value: r.id as ResolutionId, label: r.id, title: `${r.longEdge}px long edge` }))}
            />
          </div>

          <div>
            <p className="mb-1.5 text-[11px] font-medium text-muted">Frame rate</p>
            <Segmented
              ariaLabel="Export frame rate"
              disabled={running}
              value={preset.fps}
              onChange={(v) => updatePreset({ fps: v })}
              options={[
                { value: 30, label: "30 fps" },
                { value: 60, label: "60 fps" },
              ]}
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] font-medium text-muted">Quality</span>
            <Select value={preset.quality} onChange={(e) => updatePreset({ quality: e.target.value as ExportQuality })} disabled={running} aria-label="Export quality" className="h-8 w-36 rounded-md border-line bg-base-2 text-xs">
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Small file</option>
            </Select>
          </div>

          <div className="rounded-lg bg-base-2 px-3 py-2.5 text-[11px] leading-relaxed text-muted">
            <span className="font-mono text-ink">{width} × {height}</span> · {duration.toFixed(1)}s · {totalFrames} frames · {preset.fps} fps
            <div className="mt-1 text-[#6e6e73]">
              {preflight?.encoder === "webcodecs" ? `WebCodecs · ${preflight.codec}` : preflight?.encoder === "mediarecorder" ? "Realtime recording (WebM only)" : preflight ? "No encoder" : "Checking encoders…"}
            </div>
            <div className="mt-1 text-[#6e6e73]">Rendered frame by frame in your browser. No upload, no watermark.</div>
          </div>

          {missingMedia > 0 ? (
            <Notice tone="warn" icon={<AlertTriangle className="h-3.5 w-3.5" />}>
              {missingMedia} media file{missingMedia > 1 ? "s are" : " is"} not on this device. Those slots will render as placeholders in the export.
            </Notice>
          ) : null}

          {preflight?.messages.length ? (
            <div className="flex flex-col gap-1.5">
              {preflight.messages.map((m, i) => (
                <Notice key={i} tone={preflight.ok ? "info" : "error"} icon={preflight.ok ? <Info className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}>
                  {m}
                </Notice>
              ))}
            </div>
          ) : null}

          {running || phase === "done" || phase === "error" || phase === "cancelled" ? (
            <div className="flex flex-col gap-1.5" aria-live="polite">
              <div className="flex items-center justify-between text-[11px]">
                <span className="truncate text-muted">{running ? progress.stage || "Rendering" : phase === "done" ? "Finished" : phase === "cancelled" ? "Cancelled" : "Failed"}</span>
                <span className="font-mono tabular-nums text-ink">{running ? `${progress.frame} / ${progress.total} · ${pct}%` : phase === "done" ? "100%" : ""}</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-base-2">
                <div
                  className={cn("h-full rounded-full transition-[width] duration-200", phase === "error" ? "bg-danger" : phase === "cancelled" ? "bg-muted" : "bg-accent")}
                  style={{ width: `${phase === "done" ? 100 : running ? Math.max(2, pct) : phase === "cancelled" || phase === "error" ? 100 : 0}%` }}
                />
              </div>
              {running ? <p className="text-[10px] leading-relaxed text-[#6e6e73]">Keep this tab in the foreground while the frames render. Large resolutions and long durations take longer.</p> : null}
            </div>
          ) : null}

          {phase === "error" && error ? (
            <Notice tone="error" icon={<XCircle className="h-3.5 w-3.5" />}>
              {error}
            </Notice>
          ) : null}

          {phase === "done" && done ? (
            <div className="rounded-lg bg-emerald-500/10 px-3 py-2 text-xs text-emerald-400">
              <div className="flex items-center gap-2 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5" /> Done — your video has been downloaded.
              </div>
              <div className="mt-1 text-[11px] text-muted">
                {done.filename} · {(done.size / (1024 * 1024)).toFixed(2)} MB · {done.width}×{done.height}
              </div>
              <a href={done.url} download={done.filename} className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline">
                <Download className="h-3 w-3" /> Download again
              </a>
            </div>
          ) : null}

          {blockReason && !running ? (
            <Notice tone="warn" icon={<AlertTriangle className="h-3.5 w-3.5" />}>
              {blockReason}
            </Notice>
          ) : null}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={handleClose} className="cursor-pointer rounded-full bg-white/[0.06] px-4 py-2 text-sm text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)] transition-colors hover:bg-white/10">
              {running ? "Cancel" : "Close"}
            </button>
            <button
              type="button"
              onClick={() => void start()}
              disabled={running || !!blockReason}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-black transition-all hover:bg-white/90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {running ? <Spinner className="h-3.5 w-3.5" /> : null}
              {running ? "Rendering…" : done ? "Export again" : "Export"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Notice({ tone, icon, children }: { tone: "info" | "warn" | "error"; icon: React.ReactNode; children: React.ReactNode }) {
  const styles =
    tone === "error"
      ? "border-danger/30 bg-danger/10 text-red-300"
      : tone === "warn"
        ? "border-amber-400/25 bg-amber-400/10 text-amber-300"
        : "border-sky/25 bg-sky/10 text-sky";
  return (
    <p className={cn("flex items-start gap-2 rounded-lg border px-3 py-2 text-[11px] leading-relaxed", styles)}>
      <span className="mt-0.5 shrink-0">{icon}</span>
      <span className="min-w-0">{children}</span>
    </p>
  );
}
