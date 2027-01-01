"use client";

import * as React from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { getSession } from "next-auth/react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import type { ProjectState } from "@/types/animation";
import type { CloudProjectDetail } from "@/types/api";
import { TEMPLATES, TEMPLATE_MAP, getTemplate } from "@/engine/templates";
import { createProjectFromTemplate } from "@/engine/defaults";
import {
  getLocalProject,
  saveLocalProject,
  loadProjectMedia,
  cloudPayload,
  projectFromCloud,
  newProjectId,
} from "@/lib/project-io";
import { renderProjectThumbnail } from "@/engine/thumbnail";
import { useEditorStore } from "@/stores/editor-store";
import { useMediaStore } from "@/stores/media-store";
import { Button, Spinner } from "@/components/ui/primitives";
import { LogoMark } from "@/components/ui/Logo";
import { cn } from "@/lib/utils";
import { TopBar } from "./TopBar";
import { TransportBar } from "./TransportBar";

const PreviewStage = dynamic(() => import("@/components/canvas/PreviewStage").then((m) => m.PreviewStage), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center text-xs text-muted">Preparing preview…</div>,
});
const LeftSidebar = dynamic(() => import("./LeftSidebar").then((m) => m.LeftSidebar), {
  ssr: false,
  loading: () => <div className="p-4 text-xs text-muted">Loading tools…</div>,
});
const Inspector = dynamic(() => import("@/components/inspector/Inspector").then((m) => m.Inspector), {
  ssr: false,
  loading: () => <div className="p-4 text-xs text-muted">Loading properties…</div>,
});
const ExportDialog = dynamic(() => import("@/components/export/ExportDialog").then((m) => m.ExportDialog), { ssr: false });

export interface EditorShellProps {
  projectId?: string;
  templateId?: string;
}

export function EditorShell({ projectId, templateId }: EditorShellProps) {
  const [loadState, setLoadState] = React.useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [leftOpen, setLeftOpen] = React.useState(true);
  const [rightOpen, setRightOpen] = React.useState(true);
  const [exportOpen, setExportOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const toasts = useEditorStore((s) => s.toasts);
  const dismissToast = useEditorStore((s) => s.dismissToast);

  const loadedIdRef = React.useRef<string | null>(null);
  const saveTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const cloudTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  // On small screens the side panels start closed; the header toggles open them.
  React.useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setLeftOpen(false);
      setRightOpen(false);
    }
  }, []);

  /* ------------------------------------------------------------------ */
  /* Load or create the project                                          */
  /* ------------------------------------------------------------------ */
  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadState("loading");
      setLoadError(null);
      void useMediaStore.getState().init();
      try {
        let project: ProjectState | null = null;

        if (projectId) {
          project = await getLocalProject(projectId);
          if (!project) {
            const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}`).catch(() => null);
            if (res?.ok) {
              const data = (await res.json()) as { project?: CloudProjectDetail };
              if (data.project) {
                project = projectFromCloud(data.project);
                await saveLocalProject(project).catch(() => undefined);
              }
            }
          }
          if (!project) {
            if (!cancelled) {
              setLoadState("error");
              setLoadError("This project was not found on this device and could not be loaded from the cloud. It may have been deleted, or it belongs to another account.");
            }
            return;
          }
        } else {
          const def = templateId && TEMPLATE_MAP.has(templateId) ? getTemplate(templateId) : TEMPLATES[0];
          const id = newProjectId();
          project = createProjectFromTemplate(def, id, "16:9");
          await saveLocalProject(project).catch(() => undefined);
        }

        if (cancelled) return;
        loadedIdRef.current = project.id;
        useEditorStore.getState().loadProject(project);
        setLoadState("ready");
      } catch (err) {
        if (!cancelled) {
          setLoadState("error");
          setLoadError(err instanceof Error ? err.message : "The editor could not start.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId, templateId]);

  /* ------------------------------------------------------------------ */
  /* Cloud sync (only when signed in)                                    */
  /* ------------------------------------------------------------------ */
  const syncCloud = React.useCallback(async (p: ProjectState, thumbnail?: string | null): Promise<boolean> => {
    try {
      const session = await getSession();
      if (!session?.user) return false;
      const media = await loadProjectMedia(p);
      const payload = cloudPayload(p, media, thumbnail);
      if (p.cloudId) {
        const res = await fetch(`/api/projects/${encodeURIComponent(p.cloudId)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        return res.ok;
      }
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, clientId: p.id }),
      });
      if (!res.ok) return false;
      const data = (await res.json()) as { project?: { _id?: string } };
      const cloudId = data.project?._id;
      if (cloudId) {
        const state = useEditorStore.getState();
        const cur = state.project;
        if (cur && cur.id === p.id) state.replaceProject({ ...cur, cloudId });
        const local = await getLocalProject(p.id);
        if (local) await saveLocalProject({ ...local, cloudId });
      }
      return true;
    } catch {
      return false;
    }
  }, []);

  const scheduleCloud = React.useCallback(
    (p: ProjectState) => {
      if (cloudTimer.current) clearTimeout(cloudTimer.current);
      cloudTimer.current = setTimeout(() => {
        cloudTimer.current = null;
        void (async () => {
          const cur = useEditorStore.getState().project;
          if (!cur || cur.id !== p.id) return;
          const ok = await syncCloud(cur);
          const state = useEditorStore.getState();
          if (ok && state.project?.id === cur.id) state.setSaveState("saved", "Saved on this device and the cloud");
        })();
      }, 2200);
    },
    [syncCloud],
  );

  /* ------------------------------------------------------------------ */
  /* Local autosave                                                      */
  /* ------------------------------------------------------------------ */
  React.useEffect(() => {
    const unsub = useEditorStore.subscribe((state, prev) => {
      if (state.project === prev.project) return;
      const p = state.project;
      // Ignore the very first load / project switch.
      if (!p || !prev.project || prev.project.id !== p.id || loadedIdRef.current !== p.id) return;

      if (saveTimer.current) clearTimeout(saveTimer.current);
      state.setSaveState("saving");
      saveTimer.current = setTimeout(() => {
        saveTimer.current = null;
        void (async () => {
          const cur = useEditorStore.getState().project;
          if (!cur || cur.id !== loadedIdRef.current) return;
          try {
            await saveLocalProject(cur);
            const st = useEditorStore.getState();
            if (st.project?.id === cur.id) st.setSaveState("saved", "Saved on this device");
          } catch {
            const st = useEditorStore.getState();
            if (st.project?.id === cur.id) st.setSaveState("error", "Local save failed");
          }
          scheduleCloud(cur);
        })();
      }, 900);
    });
    return () => {
      unsub();
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if (cloudTimer.current) clearTimeout(cloudTimer.current);
    };
  }, [scheduleCloud]);

  /* ------------------------------------------------------------------ */
  /* Explicit save (Ctrl+S)                                              */
  /* ------------------------------------------------------------------ */
  const handleSave = React.useCallback(async () => {
    const cur = useEditorStore.getState().project;
    if (!cur) return;
    setSaving(true);
    try {
      const media = await loadProjectMedia(cur);
      let thumb = cur.thumbnail ?? null;
      try {
        thumb = await renderProjectThumbnail(cur, media);
      } catch {
        /* keep the old thumbnail if rendering fails */
      }
      const next: ProjectState = { ...cur, thumbnail: thumb, updatedAt: Date.now() };
      useEditorStore.getState().replaceProject(next);
      await saveLocalProject(next);
      useEditorStore.getState().setSaveState("saved", "Saved on this device");
      const ok = await syncCloud(next, thumb);
      if (ok) useEditorStore.getState().setSaveState("saved", "Saved on this device and the cloud");
      const st = useEditorStore.getState();
      if (st.project?.id === next.id) st.toast(ok ? "Project saved to this device and the cloud" : "Project saved on this device", "success");
    } catch {
      useEditorStore.getState().setSaveState("error", "Save failed");
      useEditorStore.getState().toast("The project could not be saved. Browser storage may be full.", "error");
    } finally {
      setSaving(false);
    }
  }, [syncCloud]);

  /* ------------------------------------------------------------------ */
  /* Keyboard shortcuts                                                  */
  /* ------------------------------------------------------------------ */
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const ed = useEditorStore.getState();
      if (!ed.project) return;
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (mod && key === "s") {
        e.preventDefault();
        void handleSave();
        return;
      }
      if (typing) return;

      if (mod && key === "z") {
        e.preventDefault();
        if (e.shiftKey) ed.redo();
        else ed.undo();
        return;
      }
      if (mod && key === "y") {
        e.preventDefault();
        ed.redo();
        return;
      }
      if (mod && key === "d") {
        e.preventDefault();
        if (ed.selectedLayerId) ed.duplicateLayer(ed.selectedLayerId);
        return;
      }
      if (e.key === " ") {
        e.preventDefault();
        ed.togglePlay();
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        if (ed.selectedLayerId) {
          e.preventDefault();
          ed.removeLayer(ed.selectedLayerId);
        }
        return;
      }
      if (e.key === "Home") {
        e.preventDefault();
        ed.setPlaying(false);
        ed.setPlayhead(0);
        return;
      }
      if (e.key === "End") {
        e.preventDefault();
        ed.setPlaying(false);
        ed.setPlayhead(ed.project.animation.timing.duration);
        return;
      }
      if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        ed.setCanvasZoom(ed.canvasZoom + 0.1);
        return;
      }
      if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        ed.setCanvasZoom(ed.canvasZoom - 0.1);
        return;
      }
      if (e.key === "Escape") {
        ed.selectLayer(null);
        return;
      }
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        const step = 1 / Math.max(1, ed.project.fps);
        ed.setPlaying(false);
        ed.setPlayhead(ed.playhead + (e.key === "ArrowRight" ? step : -step));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleSave]);

  if (loadState === "loading") {
    return (
      <div className="flex h-screen items-center justify-center bg-base">
        <div className="flex flex-col items-center gap-3 text-center">
          <LogoMark className="h-12 w-12" />
          <div className="flex items-center gap-2 text-xs text-muted">
            <Spinner className="h-3.5 w-3.5" /> Loading your workspace…
          </div>
        </div>
      </div>
    );
  }

  if (loadState === "error") {
    return (
      <div className="flex h-screen items-center justify-center bg-base px-4">
        <div className="flex max-w-md flex-col items-center gap-3 rounded-2xl border border-line bg-panel px-6 py-7 text-center">
          <AlertCircle className="h-8 w-8 text-red-300" />
          <p className="text-sm font-semibold text-ink">This project could not be opened</p>
          <p className="text-xs leading-relaxed text-muted">{loadError}</p>
          <div className="mt-1 flex gap-2">
            <Link href="/dashboard">
              <Button size="sm" variant="secondary">
                Go to dashboard
              </Button>
            </Link>
            <Link href="/editor">
              <Button size="sm">New project</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-base text-ink">
      <TopBar
        onOpenExport={() => setExportOpen(true)}
        saving={saving}
        leftOpen={leftOpen}
        rightOpen={rightOpen}
        onToggleLeft={() => setLeftOpen((v) => !v)}
        onToggleRight={() => setRightOpen((v) => !v)}
      />

      <div className="relative flex min-h-0 flex-1">
        {/* Left panel: templates + layers */}
        {leftOpen ? (
          <>
            <div className="fixed inset-0 z-30 bg-black/55 lg:hidden" onClick={() => setLeftOpen(false)} aria-hidden />
            <aside
              className="fixed inset-y-0 left-0 top-14 z-40 flex w-60 shrink-0 flex-col border-r border-line bg-panel lg:static lg:z-auto lg:top-auto"
              aria-label="Templates and layers"
            >
              <div className="flex items-center justify-between border-b border-line px-3 py-2 lg:hidden">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">Browse</span>
                <button type="button" onClick={() => setLeftOpen(false)} className="cursor-pointer p-1 text-muted hover:text-ink" aria-label="Close panel">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="min-h-0 flex-1">
                <LeftSidebar />
              </div>
            </aside>
          </>
        ) : null}

        {/* Center: canvas and transport */}
        <main className="flex min-w-0 flex-1 flex-col bg-base">
          <div className="min-h-0 flex-1">
            <PreviewStage />
          </div>

          <div className="relative shrink-0">
            <TransportBar />
          </div>
        </main>

        {/* Right panel: Style / Frame / Media / Timing / Text / Logo */}
        {rightOpen ? (
          <>
            <div className="fixed inset-0 z-30 bg-black/55 lg:hidden" onClick={() => setRightOpen(false)} aria-hidden />
            <aside
              className="fixed inset-y-0 right-0 top-14 z-40 flex w-80 shrink-0 flex-col border-l border-line bg-panel lg:static lg:z-auto lg:top-auto"
              aria-label="Properties"
            >
              <div className="flex items-center justify-between border-b border-line px-3 py-2 lg:hidden">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">Properties</span>
                <button type="button" onClick={() => setRightOpen(false)} className="cursor-pointer p-1 text-muted hover:text-ink" aria-label="Close panel">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-hidden">
                <Inspector />
              </div>
            </aside>
          </>
        ) : null}
      </div>

      {exportOpen ? <ExportDialog open={exportOpen} onClose={() => setExportOpen(false)} /> : null}

      {/* Toasts */}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[130] flex w-[min(320px,calc(100vw-2rem))] flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              "mf-fade-up pointer-events-auto flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs shadow-[0_18px_40px_-12px_rgba(0,0,0,0.8)] backdrop-blur",
              t.kind === "error"
                ? "border-danger/40 bg-[#2a1218]/95 text-red-100"
                : t.kind === "success"
                  ? "border-emerald-400/30 bg-[#0f2019]/95 text-emerald-100"
                  : "border-line bg-panel/95 text-ink",
            )}
          >
            <span className="mt-0.5 shrink-0">
              {t.kind === "error" ? <AlertCircle className="h-3.5 w-3.5" /> : t.kind === "success" ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Info className="h-3.5 w-3.5" />}
            </span>
            <span className="min-w-0 flex-1 leading-relaxed">{t.message}</span>
            <button type="button" onClick={() => dismissToast(t.id)} className="shrink-0 cursor-pointer text-muted hover:text-ink" aria-label="Dismiss notification">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
