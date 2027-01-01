import { create } from "zustand";
import type { AnimValue, EasingName } from "@/types/animation";
import { uid } from "@/engine/keyframes";
import { useEditorStore } from "./editor-store";

interface ClipItem {
  trackId: string;
  time: number;
  value: AnimValue;
  easing: EasingName;
}

interface TimelineUIState {
  selected: string[]; // keyframe ids
  clipboard: ClipItem[];
  pps: number; // pixels per second
  snap: boolean;
  setSelected: (ids: string[]) => void;
  toggleSelected: (id: string, additive: boolean) => void;
  clearSelected: () => void;
  setPps: (pps: number) => void;
  setSnap: (snap: boolean) => void;
  copySelected: () => void;
  paste: () => void;
  deleteSelected: () => void;
}

export const useTimelineStore = create<TimelineUIState>((set, get) => ({
  selected: [],
  clipboard: [],
  pps: 96,
  snap: true,

  setSelected: (selected) => set({ selected }),
  toggleSelected: (id, additive) =>
    set((s) => {
      if (!additive) return { selected: [id] };
      return { selected: s.selected.includes(id) ? s.selected.filter((x) => x !== id) : [...s.selected, id] };
    }),
  clearSelected: () => set({ selected: [] }),
  setPps: (pps) => set({ pps: Math.max(24, Math.min(480, pps)) }),
  setSnap: (snap) => set({ snap }),

  copySelected() {
    const editor = useEditorStore.getState();
    const tracks = editor.project?.animation.tracks ?? [];
    const items: ClipItem[] = [];
    for (const t of tracks) {
      for (const k of t.keyframes) {
        if (get().selected.includes(k.id)) items.push({ trackId: t.id, time: k.time, value: k.value, easing: k.easing });
      }
    }
    if (!items.length) return;
    items.sort((a, b) => a.time - b.time);
    const base = items[0].time;
    const normalized = items.map((i) => ({ ...i, time: i.time - base }));
    set({ clipboard: normalized });
    editor.toast(`${items.length} keyframe${items.length > 1 ? "s" : ""} copied`, "success");
  },

  paste() {
    const clip = get().clipboard;
    const editor = useEditorStore.getState();
    if (!clip.length || !editor.project) return;
    const pasteAt = editor.playhead;
    const fps = editor.project.fps;
    const tol = Math.max(0.5 / fps, 0.001);
    editor.update(
      (p) => {
        for (const item of clip) {
          const track = p.animation.tracks.find((t) => t.id === item.trackId);
          if (!track || track.locked) continue;
          const time = Math.min(p.animation.timing.duration, pasteAt + item.time);
          if (track.keyframes.some((k) => Math.abs(k.time - time) <= tol)) continue;
          track.keyframes.push({ id: uid("kf"), time: Math.round(time * 1000) / 1000, value: item.value, easing: item.easing });
          track.keyframes.sort((a, b) => a.time - b.time);
        }
      },
      "Paste keyframes",
    );
    editor.toast("Keyframes pasted at playhead", "success");
  },

  deleteSelected() {
    const selected = get().selected;
    if (!selected.length) return;
    const editor = useEditorStore.getState();
    editor.update(
      (p) => {
        for (const track of p.animation.tracks) {
          if (track.locked) continue;
          track.keyframes = track.keyframes.filter((k) => !selected.includes(k.id));
        }
        p.animation.tracks = p.animation.tracks.filter((t) => t.keyframes.length > 0);
      },
      "Delete keyframes",
    );
    set({ selected: [] });
  },
}));
