"use client";

import * as React from "react";
import { Trash2 } from "lucide-react";
import type { EasingName, Keyframe, Track } from "@/types/animation";
import { EASING_NAMES } from "@/engine/keyframes";
import { useEditorStore } from "@/stores/editor-store";
import { useTimelineStore } from "@/stores/timeline-store";
import { cn } from "@/lib/utils";

const LABEL_W = 140;
const ROW_H = 40;

/** Compactly formatted time label for the ruler. */
function formatTick(t: number): string {
  return Number.isInteger(t) ? `${t}s` : `${Number(t.toFixed(1))}s`;
}

/** Keyframes drawer, shown between the preview and the transport bar. */
export function Timeline() {
  const project = useEditorStore((s) => s.project);
  const playhead = useEditorStore((s) => s.playhead);
  const setPlayhead = useEditorStore((s) => s.setPlayhead);
  const setPlaying = useEditorStore((s) => s.setPlaying);
  const updateKeyframe = useEditorStore((s) => s.updateKeyframe);
  const selected = useTimelineStore((s) => s.selected);
  const clearSelected = useTimelineStore((s) => s.clearSelected);
  const rulerRef = React.useRef<HTMLDivElement | null>(null);
  const scrubbing = React.useRef(false);

  if (!project) return null;
  const duration = Math.max(0.1, project.animation.timing.duration);
  const fps = project.fps;
  const tracks = project.animation.tracks;
  const frac = Math.max(0, Math.min(1, playhead / duration));

  const timeFromEvent = (clientX: number) => {
    const rect = rulerRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    const f = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return Math.round(f * duration * fps) / fps;
  };

  // Easing editor for a single selected keyframe.
  let single: { trackId: string; kf: Keyframe } | null = null;
  if (selected.length === 1) {
    for (const t of tracks) {
      const kf = t.keyframes.find((k) => k.id === selected[0]);
      if (kf) {
        single = { trackId: t.id, kf };
        break;
      }
    }
  }

  // Ruler labels: aim for about 5-8 labels across the loop.
  const steps = [0.5, 1, 2, 3, 4, 5, 6, 10, 15, 20];
  const tickStep = steps.find((s) => duration / s <= 7) ?? 30;
  const ticks: number[] = [];
  for (let t = 0; t <= duration + 1e-6; t += tickStep) ticks.push(Math.round(t * 1000) / 1000);
  if (ticks[ticks.length - 1] < duration - 1e-6) ticks.push(duration);

  return (
    <div className="border-t border-line bg-panel">
      {/* Ruler */}
      <div className="flex h-10 items-center">
        <div className="flex h-full w-[140px] shrink-0 items-center gap-2 border-r border-line px-3">
          <span className="shrink-0 text-[10px] font-semibold uppercase tracking-widest text-[#6e6e73]">
            {tracks.length} track{tracks.length === 1 ? "" : "s"}
          </span>
          {single ? (
            <select
              value={single.kf.easing}
              onChange={(e) => updateKeyframe(single!.trackId, single!.kf.id, { easing: e.target.value as EasingName })}
              aria-label="Keyframe easing"
              title="Easing of the selected keyframe"
              className="h-6 min-w-0 flex-1 cursor-pointer rounded border border-line bg-base-2 px-1 text-[10px] text-ink outline-none focus:border-accent"
            >
              {EASING_NAMES.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.label}
                </option>
              ))}
            </select>
          ) : null}
        </div>
        <div
          ref={rulerRef}
          className="relative h-full min-w-0 flex-1 cursor-ew-resize select-none"
          onPointerDown={(e) => {
            scrubbing.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            setPlaying(false);
            setPlayhead(timeFromEvent(e.clientX));
            clearSelected();
          }}
          onPointerMove={(e) => {
            if (scrubbing.current) setPlayhead(timeFromEvent(e.clientX));
          }}
          onPointerUp={() => {
            scrubbing.current = false;
          }}
          title="Click or drag to move the playhead"
        >
          {ticks.map((t, i) => {
            const p = t / duration;
            return (
              <React.Fragment key={t}>
                <span className="absolute top-1/2 h-2.5 w-px -translate-y-1/2 bg-line" style={{ left: `${p * 100}%` }} />
                <span
                  className={cn(
                    "absolute top-1/2 -translate-y-1/2 text-[11px] tracking-[-0.16px] text-muted",
                    i === 0 ? "" : i === ticks.length - 1 ? "-translate-x-full" : "-translate-x-1/2",
                  )}
                  style={i === 0 ? undefined : i === ticks.length - 1 ? { right: 0 } : { left: `${p * 100}%` }}
                >
                  {formatTick(t)}
                </span>
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Tracks */}
      {tracks.length === 0 ? (
        <div className="border-t border-line px-4 py-6 text-center text-[11px] text-[#6e6e73]">
          No keyframes yet — click the ◇ next to a slider or colour to animate it.
        </div>
      ) : (
        <div className="max-h-56 overflow-y-auto" data-lenis-prevent>
          {tracks.map((track) => (
            <TrackRow key={track.id} track={track} duration={duration} fps={fps} selected={selected} />
          ))}
        </div>
      )}

      {/* Playhead */}
      <div className="pointer-events-none relative h-0">
        <div
          className="absolute bottom-0 z-20 w-px bg-accent"
          style={{ left: `calc(${LABEL_W}px + (100% - ${LABEL_W}px) * ${frac})`, height: tracks.length === 0 ? 0 : Math.min(tracks.length * ROW_H, 224) }}
        >
          <div className="absolute -left-[4px] top-0 h-2.5 w-[9px] rounded-b-sm bg-accent" />
        </div>
      </div>
    </div>
  );
}

function TrackRow({ track, duration, fps, selected }: { track: Track; duration: number; fps: number; selected: string[] }) {
  const toggleSelected = useTimelineStore((s) => s.toggleSelected);
  const setSelected = useTimelineStore((s) => s.setSelected);
  const moveKeyframe = useEditorStore((s) => s.moveKeyframe);
  const addKeyframe = useEditorStore((s) => s.addKeyframe);
  const removeKeyframe = useEditorStore((s) => s.removeKeyframe);
  const deleteTrack = useEditorStore((s) => s.deleteTrack);
  const setPlayhead = useEditorStore((s) => s.setPlayhead);
  const drag = React.useRef<{ id: string; startX: number; origTime: number; moved: boolean; additive: boolean } | null>(null);
  const [dragging, setDragging] = React.useState<{ id: string; time: number } | null>(null);
  const laneRef = React.useRef<HTMLDivElement | null>(null);

  const laneFrac = (clientX: number) => {
    const rect = laneRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  };
  const laneTime = (clientX: number) => Math.round(laneFrac(clientX) * duration * fps) / fps;

  return (
    <div className="group/track flex items-center border-t border-line" style={{ height: ROW_H }}>
      <div className={cn("flex h-full w-[140px] shrink-0 items-center gap-1.5 border-r border-line px-3", track.hidden && "opacity-50")}>
        <span className={cn("h-1.5 w-1.5 shrink-0 rotate-45 rounded-[1px]", typeof track.keyframes[0]?.value === "string" ? "bg-sky" : "bg-accent")} />
        <span className="min-w-0 flex-1 truncate text-[11px] text-muted" title={track.label}>
          {track.label}
        </span>
        <button
          type="button"
          title="Remove all keyframes"
          aria-label={`Remove track ${track.label}`}
          onClick={() => deleteTrack(track.id)}
          className="flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded text-[#6e6e73] opacity-0 transition-opacity hover:text-white group-hover/track:opacity-100"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>

      <div
        ref={laneRef}
        className="relative h-full min-w-0 flex-1 cursor-crosshair touch-none"
        onDoubleClick={(e) => {
          const t = laneTime(e.clientX);
          const val = track.keyframes[0]?.value ?? 0;
          addKeyframe(track.target, track.property, track.label, val);
          setPlayhead(t);
        }}
        title="Double-click to add a keyframe"
      >
        {track.keyframes.map((kf) => {
          const time = dragging?.id === kf.id ? dragging.time : kf.time;
          const isSel = selected.includes(kf.id);
          const isColor = typeof kf.value === "string";
          return (
            <button
              key={kf.id}
              type="button"
              aria-label={`Keyframe ${track.label} at ${kf.time.toFixed(2)} seconds`}
              title={`${track.label}: ${typeof kf.value === "number" ? Number(kf.value.toFixed(3)) : kf.value} · ${kf.easing} · ${kf.time.toFixed(2)}s`}
              className="absolute top-1/2 z-10 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 cursor-grab items-center justify-center touch-none active:cursor-grabbing"
              style={{ left: `${(time / duration) * 100}%` }}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                drag.current = { id: kf.id, startX: e.clientX, origTime: kf.time, moved: false, additive: e.ctrlKey || e.metaKey || e.shiftKey };
              }}
              onPointerMove={(e) => {
                const d = drag.current;
                if (!d || d.id !== kf.id) return;
                if (!d.moved && Math.abs(e.clientX - d.startX) < 3) return;
                d.moved = true;
                setDragging({ id: kf.id, time: laneTime(e.clientX) });
              }}
              onPointerUp={(e) => {
                const d = drag.current;
                drag.current = null;
                if (!d) return;
                if (d.moved) {
                  const t = laneTime(e.clientX);
                  setDragging(null);
                  moveKeyframe(track.id, kf.id, t);
                  setSelected([kf.id]);
                } else {
                  toggleSelected(kf.id, d.additive);
                  setPlayhead(kf.time);
                }
              }}
              onPointerCancel={() => {
                drag.current = null;
                setDragging(null);
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                removeKeyframe(track.id, kf.id);
              }}
            >
              <span
                className={cn(
                  "block h-2.5 w-2.5 rotate-45 rounded-[2px] border transition-transform",
                  isSel ? "scale-125 border-white bg-white shadow-[0_0_0_2px_rgba(0,122,255,0.7)]" : isColor ? "border-sky bg-sky" : "border-white bg-white",
                  track.locked && "opacity-60",
                )}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
