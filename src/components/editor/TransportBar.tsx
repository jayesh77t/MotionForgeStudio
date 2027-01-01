"use client";

import * as React from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { useEditorStore } from "@/stores/editor-store";

/** Bottom transport bar: play / restart / scrubber / time. Matches the animos editor. */
export function TransportBar() {
  const project = useEditorStore((s) => s.project);
  const playhead = useEditorStore((s) => s.playhead);
  const playing = useEditorStore((s) => s.playing);
  const togglePlay = useEditorStore((s) => s.togglePlay);
  const setPlaying = useEditorStore((s) => s.setPlaying);
  const setPlayhead = useEditorStore((s) => s.setPlayhead);

  if (!project) return null;
  const duration = Math.max(0.1, project.animation.timing.duration);
  const step = 1 / Math.max(1, project.fps);

  return (
    <div className="flex h-14 shrink-0 items-center gap-3 border-t border-line bg-panel px-4">
      <button
        type="button"
        onClick={togglePlay}
        title={playing ? "Pause (Space)" : "Play (Space)"}
        aria-label={playing ? "Pause" : "Play"}
        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-base-2 text-ink transition-colors hover:bg-white/10"
      >
        {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current" />}
      </button>
      <button
        type="button"
        onClick={() => {
          setPlaying(false);
          setPlayhead(0);
        }}
        title="Restart"
        aria-label="Restart"
        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg bg-base-2 text-muted transition-colors hover:bg-white/10 hover:text-ink"
      >
        <RotateCcw className="h-3.5 w-3.5" />
      </button>
      <input
        type="range"
        aria-label="Timeline scrubber"
        min={0}
        max={duration}
        step={step}
        value={Math.min(playhead, duration)}
        onChange={(e) => {
          if (playing) setPlaying(false);
          setPlayhead(Number(e.target.value));
        }}
        className="mf-range flex-1"
      />
      <span className="w-24 shrink-0 text-right text-xs tabular-nums text-muted">
        {Math.min(playhead, duration).toFixed(1)}s / {duration.toFixed(1)}s
      </span>
    </div>
  );
}
