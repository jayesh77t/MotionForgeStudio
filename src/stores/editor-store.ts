import { create } from "zustand";
import type {
  AnimValue,
  AnimationState,
  AppearanceConfig,
  BackgroundConfig,
  CameraConfig,
  EasingName,
  Keyframe,
  LogoLayer,
  ProjectState,
  TextLayer,
  Track,
  TransformConfig,
} from "@/types/animation";
import { getTemplate } from "@/engine/templates";
import { createSlots, defaultAnimation } from "@/engine/defaults";
import { findTrack, uid } from "@/engine/keyframes";
import { canvasSizeFor, pixelSizeForQuality } from "@/lib/aspect";

export type SidebarTab = "templates" | "media" | "layers" | "text" | "background" | "assets";
export type PreviewQuality = "auto" | "low" | "medium" | "high";
export type SaveState = "idle" | "saving" | "saved" | "local" | "error";

export interface Toast {
  id: string;
  message: string;
  kind: "info" | "success" | "error";
}

export interface SettingsClipboard {
  params: Record<string, number>;
  appearance: AppearanceConfig;
}

interface UpdateOptions {
  history?: boolean;
}

interface EditorState {
  project: ProjectState | null;
  past: ProjectState[];
  future: ProjectState[];
  historyLabels: string[];
  lastLabel: string;
  lastCommit: number;

  // UI state (not part of undo history)
  activeTab: SidebarTab;
  selectedLayerId: string | null;
  playhead: number;
  playing: boolean;
  canvasZoom: number;
  previewQuality: PreviewQuality;
  playbackSpeed: number;
  showSafeArea: boolean;
  saveState: SaveState;
  saveMessage: string | null;
  toasts: Toast[];
  settingsClipboard: SettingsClipboard | null;

  loadProject: (project: ProjectState) => void;
  update: (recipe: (draft: ProjectState) => void, label: string, opts?: UpdateOptions) => void;
  undo: () => void;
  redo: () => void;
  clearHistory: () => void;

  setTab: (tab: SidebarTab) => void;
  selectLayer: (id: string | null) => void;
  setPlayhead: (t: number) => void;
  setPlaying: (playing: boolean) => void;
  togglePlay: () => void;
  setCanvasZoom: (z: number) => void;
  setPreviewQuality: (q: PreviewQuality) => void;
  setPlaybackSpeed: (s: number) => void;
  setShowSafeArea: (v: boolean) => void;
  setSaveState: (s: SaveState, message?: string | null) => void;
  toast: (message: string, kind?: Toast["kind"]) => void;
  dismissToast: (id: string) => void;
  replaceProject: (project: ProjectState) => void;

  applyTemplate: (templateId: string) => void;
  resetTemplate: () => void;
  setMediaCount: (count: number) => void;
  setSlotMedia: (slotIndex: number, mediaId: string | null) => void;
  updateSlotSettings: (slotIndex: number, patch: Partial<ProjectState["slots"][number]>) => void;
  swapSlots: (a: number, b: number) => void;

  setParam: (key: string, value: AnimValue) => void;
  setParams: (patch: Record<string, AnimValue>, label?: string) => void;
  setTransform: (prop: keyof TransformConfig, value: number) => void;
  setCamera: (prop: keyof CameraConfig, value: number) => void;
  setAppearance: (patch: Partial<AppearanceConfig>, label?: string) => void;
  setTiming: (patch: Partial<AnimationState["timing"]>, label?: string) => void;
  setBackground: (patch: Partial<BackgroundConfig>, label?: string) => void;
  setAspect: (aspect: string) => void;
  setCanvasSize: (width: number, height: number) => void;
  setFps: (fps: number) => void;

  addTextLayer: () => string;
  addLogoLayer: (mediaId: string | null) => string;
  updateLayer: (id: string, patch: Partial<TextLayer> | Partial<LogoLayer>, label?: string) => void;
  removeLayer: (id: string) => void;
  duplicateLayer: (id: string) => void;
  moveLayer: (id: string, dir: -1 | 1) => void;

  addKeyframe: (target: string, property: string, label: string, value: AnimValue, easing?: EasingName) => void;
  removeKeyframe: (trackId: string, keyframeId: string) => void;
  moveKeyframe: (trackId: string, keyframeId: string, time: number) => void;
  updateKeyframe: (trackId: string, keyframeId: string, patch: Partial<Pick<Keyframe, "value" | "easing" | "time">>) => void;
  deleteTrack: (trackId: string) => void;
  toggleTrackFlag: (trackId: string, flag: "hidden" | "locked") => void;

  copySettings: () => void;
  pasteSettings: () => void;
  randomizeParams: () => void;
}

function autoKey(p: ProjectState, target: string, property: string, value: AnimValue, time: number, fps: number): void {
  const track = findTrack(p.animation.tracks, target, property);
  if (!track || !track.keyframes.length) return;
  upsertKeyframe(track, time, value, fps);
}

function upsertKeyframe(track: Track, time: number, value: AnimValue, fps: number): void {
  const tol = Math.max(0.5 / Math.max(1, fps), 0.001);
  const existing = track.keyframes.find((k) => Math.abs(k.time - time) <= tol);
  if (existing) {
    existing.value = value;
  } else {
    track.keyframes.push({ id: uid("kf"), time: Math.max(0, Math.round(time * 1000) / 1000), value, easing: "easeInOut" });
  }
  track.keyframes.sort((a, b) => a.time - b.time);
}

export const useEditorStore = create<EditorState>((set, get) => ({
  project: null,
  past: [],
  future: [],
  historyLabels: [],
  lastLabel: "",
  lastCommit: 0,

  activeTab: "templates",
  selectedLayerId: null,
  playhead: 0,
  playing: true,
  canvasZoom: 1,
  previewQuality: "auto",
  playbackSpeed: 1,
  showSafeArea: false,
  saveState: "idle",
  saveMessage: null,
  toasts: [],
  settingsClipboard: null,

  loadProject(project) {
    set({
      project,
      past: [],
      future: [],
      historyLabels: [],
      lastLabel: "",
      playhead: 0,
      playing: true,
      selectedLayerId: null,
      saveState: "idle",
      saveMessage: null,
    });
  },

  replaceProject(project) {
    set({ project });
  },

  update(recipe, label, opts) {
    const state = get();
    if (!state.project) return;
    const next = structuredClone(state.project) as ProjectState;
    recipe(next);
    next.updatedAt = Date.now();
    const record = opts?.history !== false;
    let past = state.past;
    let historyLabels = state.historyLabels;
    if (record) {
      const now = Date.now();
      const coalesce = state.lastLabel === label && now - state.lastCommit < 700;
      if (!coalesce) {
        past = [...state.past.slice(-49), state.project];
        historyLabels = [...state.historyLabels.slice(-49), label];
      }
      set({ lastLabel: label, lastCommit: now });
    }
    set({ project: next, past, historyLabels, future: record ? [] : state.future });
  },

  undo() {
    const s = get();
    if (!s.project || !s.past.length) return;
    const prev = s.past[s.past.length - 1];
    set({
      project: prev,
      past: s.past.slice(0, -1),
      future: [s.project, ...s.future].slice(0, 50),
      historyLabels: s.historyLabels.slice(0, -1),
      lastLabel: "",
      selectedLayerId: null,
    });
  },

  redo() {
    const s = get();
    if (!s.project || !s.future.length) return;
    const next = s.future[0];
    set({
      project: next,
      past: [...s.past, s.project],
      future: s.future.slice(1),
      historyLabels: [...s.historyLabels, "Redo"],
      lastLabel: "",
    });
  },

  clearHistory() {
    set({ past: [], future: [], historyLabels: [] });
  },

  setTab: (activeTab) => set({ activeTab }),
  selectLayer: (selectedLayerId) => set({ selectedLayerId }),
  setPlayhead: (playhead) => {
    const p = get().project;
    const max = p ? p.animation.timing.duration : 0;
    set({ playhead: Math.max(0, Math.min(max, playhead)) });
  },
  setPlaying: (playing) => set({ playing }),
  togglePlay: () => set({ playing: !get().playing }),
  setCanvasZoom: (canvasZoom) => set({ canvasZoom: Math.max(0.25, Math.min(3, canvasZoom)) }),
  setPreviewQuality: (previewQuality) => set({ previewQuality }),
  setPlaybackSpeed: (playbackSpeed) => set({ playbackSpeed: Math.max(0.25, Math.min(2, playbackSpeed)) }),
  setShowSafeArea: (showSafeArea) => set({ showSafeArea }),
  setSaveState: (saveState, saveMessage = null) => set({ saveState, saveMessage }),

  toast(message, kind = "info") {
    const id = uid("t");
    set({ toasts: [...get().toasts.slice(-3), { id, message, kind }] });
    setTimeout(() => {
      const cur = get();
      if (cur.toasts.some((t) => t.id === id)) cur.dismissToast(id);
    }, 4500);
  },
  dismissToast(id) {
    set({ toasts: get().toasts.filter((t) => t.id !== id) });
  },

  applyTemplate(templateId) {
    const def = getTemplate(templateId);
    const s = get();
    if (!s.project) return;
    const keepCount = s.project.slots.length >= def.minSlots && s.project.slots.length <= def.maxSlots;
    const count = keepCount ? s.project.slots.length : def.slots;
    const frame = canvasSizeFor("16:9");
    get().update(
      (p) => {
        const fresh = defaultAnimation(def);
        p.templateId = def.id;
        p.animation.templateId = def.id;
        // Each preset starts with its own defaults; style, frame and scene
        // settings changed on the previous preset do not carry over.
        p.animation.params = fresh.params;
        p.animation.appearance = fresh.appearance;
        p.animation.transform = fresh.transform;
        p.animation.camera = fresh.camera;
        p.animation.background = fresh.background;
        p.animation.tracks = p.animation.tracks.filter(
          (t) => !["param", "transform", "camera", "appearance", "bg"].includes(t.target),
        );
        p.aspectRatio = "16:9";
        p.width = frame.width;
        p.height = frame.height;
        p.fps = 30;
        p.slots = createSlots(count, p.slots);
      },
      `Use template ${def.name}`,
    );
    set({ playhead: 0, playing: true, selectedLayerId: null });
  },

  resetTemplate() {
    const s = get();
    if (!s.project) return;
    const def = getTemplate(s.project.templateId);
    get().update(
      (p) => {
        const fresh = defaultAnimation(def);
        p.animation.params = fresh.params;
        p.animation.transform = fresh.transform;
        p.animation.camera = fresh.camera;
        p.animation.appearance = fresh.appearance;
        p.animation.background = fresh.background;
        p.animation.tracks = p.animation.tracks.filter(
          (t) => !["param", "transform", "camera", "appearance", "bg"].includes(t.target),
        );
      },
      "Reset scene",
    );
    s.toast("Template settings reset to defaults", "info");
  },

  setMediaCount(count) {
    const s = get();
    if (!s.project) return;
    const def = getTemplate(s.project.templateId);
    const n = Math.max(def.minSlots, Math.min(def.maxSlots, Math.round(count)));
    if (n === s.project.slots.length) return;
    get().update(
      (p) => {
        p.slots = createSlots(n, p.slots);
        p.animation.tracks = p.animation.tracks.filter((t) => {
          if (!t.target.startsWith("param")) return true;
          return def.controls.some((c) => c.key === t.property);
        });
      },
      "Change media count",
    );
  },

  setSlotMedia(slotIndex, mediaId) {
    get().update(
      (p) => {
        const slot = p.slots.find((s) => s.index === slotIndex);
        if (slot) slot.mediaId = mediaId;
      },
      mediaId ? "Set slot media" : "Remove slot media",
    );
  },

  updateSlotSettings(slotIndex, patch) {
    get().update(
      (p) => {
        const slot = p.slots.find((s) => s.index === slotIndex);
        if (slot) Object.assign(slot, patch);
      },
      `Adjust media fit`,
    );
  },

  swapSlots(a, b) {
    get().update(
      (p) => {
        const sa = p.slots.find((s) => s.index === a);
        const sb = p.slots.find((s) => s.index === b);
        if (!sa || !sb) return;
        const tmp = sa.mediaId;
        sa.mediaId = sb.mediaId;
        sb.mediaId = tmp;
      },
      "Reorder media",
    );
  },

  setParam(key, value) {
    const s = get();
    if (!s.project) return;
    const time = s.playhead;
    const fps = s.project.fps;
    get().update(
      (p) => {
        (p.animation.params as Record<string, AnimValue>)[key] = value;
        autoKey(p, "param", key, value, time, fps);
      },
      `Change ${key}`,
    );
  },

  setParams(patch) {
    get().update(
      (p) => {
        Object.assign(p.animation.params as Record<string, AnimValue>, patch);
      },
      "Change settings",
    );
  },

  setTransform(prop, value) {
    const s = get();
    if (!s.project) return;
    const time = s.playhead;
    const fps = s.project.fps;
    get().update(
      (p) => {
        p.animation.transform[prop] = value;
        autoKey(p, "transform", prop, value, time, fps);
      },
      `Change ${prop}`,
    );
  },

  setCamera(prop, value) {
    const s = get();
    if (!s.project) return;
    const time = s.playhead;
    const fps = s.project.fps;
    get().update(
      (p) => {
        p.animation.camera[prop] = value;
        autoKey(p, "camera", prop, value, time, fps);
      },
      `Change camera ${prop}`,
    );
  },

  setAppearance(patch, label = "Change appearance") {
    get().update(
      (p) => {
        Object.assign(p.animation.appearance, patch);
      },
      label,
    );
  },

  setTiming(patch, label = "Change timing") {
    const durationChanged = patch.duration !== undefined;
    get().update(
      (p) => {
        Object.assign(p.animation.timing, patch);
        p.duration = p.animation.timing.duration;
        if (durationChanged) {
          for (const t of p.animation.tracks) {
            for (const k of t.keyframes) k.time = Math.min(k.time, p.animation.timing.duration);
          }
        }
      },
      label,
    );
    const p = get().project;
    if (p && get().playhead > p.animation.timing.duration) set({ playhead: p.animation.timing.duration });
  },

  setBackground(patch, label = "Change background") {
    get().update(
      (p) => {
        Object.assign(p.animation.background, patch);
        if (p.animation.tracks.some((t) => t.target === "bg" && t.property === "color" && t.keyframes.length)) {
          if (patch.color !== undefined) autoKey(p, "bg", "color", patch.color, get().playhead, p.fps);
        }
      },
      label,
    );
  },

  setAspect(aspect) {
    const size = canvasSizeFor(aspect);
    get().update(
      (p) => {
        p.aspectRatio = aspect;
        p.width = size.width;
        p.height = size.height;
      },
      "Change aspect ratio",
    );
  },

  setCanvasSize(width, height) {
    get().update(
      (p) => {
        p.width = Math.max(64, Math.min(7680, Math.round(width)));
        p.height = Math.max(64, Math.min(7680, Math.round(height)));
      },
      "Change canvas size",
    );
  },

  setFps(fps) {
    get().update(
      (p) => {
        p.fps = Math.max(1, Math.min(120, Math.round(fps)));
      },
      "Change frame rate",
    );
  },

  addTextLayer() {
    const id = uid("text");
    const s = get();
    if (!s.project) return id;
    const count = s.project.animation.layers.filter((l) => l.type === "text").length;
    const layer: TextLayer = {
      id,
      type: "text",
      name: `Text ${count + 1}`,
      text: "Your headline",
      fontFamily: "Inter",
      fontSize: 76,
      fontWeight: 700,
      color: "#f8fafc",
      align: "center",
      letterSpacing: 0,
      lineHeight: 1.1,
      background: "none",
      backgroundOpacity: 0.6,
      paddingX: 28,
      paddingY: 14,
      shadow: true,
      shadowBlur: 24,
      x: 0,
      y: 34,
      z: 0,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      scale: 1,
      opacity: 1,
      anim: "slideUp",
      animDuration: 0.8,
      animDelay: 0.1,
      visible: true,
      locked: false,
    };
    get().update(
      (p) => {
        p.animation.layers.push(layer);
      },
      "Add text layer",
    );
    set({ selectedLayerId: id, activeTab: "layers" });
    return id;
  },

  addLogoLayer(mediaId) {
    const id = uid("logo");
    const layer: LogoLayer = {
      id,
      type: "logo",
      name: "Logo",
      mediaId,
      x: 0,
      y: -38,
      z: 0,
      width: 16,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      opacity: 1,
      shadow: false,
      shadowBlur: 18,
      visible: true,
      locked: false,
    };
    get().update(
      (p) => {
        p.animation.layers.push(layer);
      },
      "Add logo layer",
    );
    set({ selectedLayerId: id, activeTab: "layers" });
    return id;
  },

  updateLayer(id, patch, label = "Edit layer") {
    const s = get();
    if (!s.project) return;
    const time = s.playhead;
    const fps = s.project.fps;
    get().update(
      (p) => {
        const layer = p.animation.layers.find((l) => l.id === id);
        if (!layer) return;
        Object.assign(layer, patch);
        const target = `${layer.type}:${id}`;
        for (const [k, v] of Object.entries(patch)) {
          if (typeof v === "number" || (typeof v === "string" && /^#[0-9a-f]{3,6}$/i.test(v))) {
            autoKey(p, target, k, v as AnimValue, time, fps);
          }
        }
      },
      label,
    );
  },

  removeLayer(id) {
    get().update(
      (p) => {
        const layer = p.animation.layers.find((l) => l.id === id);
        p.animation.layers = p.animation.layers.filter((l) => l.id !== id);
        p.animation.tracks = p.animation.tracks.filter((t) => !(layer && t.target === `${layer.type}:${id}`));
      },
      "Delete layer",
    );
    if (get().selectedLayerId === id) set({ selectedLayerId: null });
  },

  duplicateLayer(id) {
    const s = get();
    if (!s.project) return;
    const src = s.project.animation.layers.find((l) => l.id === id);
    if (!src) return;
    const newId = uid(src.type);
    get().update(
      (p) => {
        const layer = p.animation.layers.find((l) => l.id === id);
        if (!layer) return;
        const copy = structuredClone(layer) as TextLayer | LogoLayer;
        copy.id = newId;
        copy.name = `${layer.name} copy`;
        copy.x += 4;
        copy.y += 4;
        p.animation.layers.push(copy);
      },
      "Duplicate layer",
    );
    set({ selectedLayerId: newId });
  },

  moveLayer(id, dir) {
    get().update(
      (p) => {
        const layers = p.animation.layers;
        const i = layers.findIndex((l) => l.id === id);
        const j = i + dir;
        if (i < 0 || j < 0 || j >= layers.length) return;
        const tmp = layers[i];
        layers[i] = layers[j];
        layers[j] = tmp;
      },
      dir < 0 ? "Move layer up" : "Move layer down",
    );
  },

  addKeyframe(target, property, label, value, easing = "easeInOut") {
    const s = get();
    if (!s.project) return;
    const time = s.playhead;
    const fps = s.project.fps;
    get().update(
      (p) => {
        let track = findTrack(p.animation.tracks, target, property);
        if (!track) {
          track = { id: uid("tr"), target, property, label, keyframes: [] };
          p.animation.tracks.push(track);
        }
        const tol = Math.max(0.5 / fps, 0.001);
        const existing = track.keyframes.find((k) => Math.abs(k.time - time) <= tol);
        if (existing) existing.value = value;
        else {
          const kf: Keyframe = { id: uid("kf"), time: Math.round(time * 1000) / 1000, value, easing };
          track.keyframes.push(kf);
        }
        track.keyframes.sort((a, b) => a.time - b.time);
      },
      `Keyframe ${label}`,
    );
  },

  removeKeyframe(trackId, keyframeId) {
    get().update(
      (p) => {
        const track = p.animation.tracks.find((t) => t.id === trackId);
        if (!track) return;
        track.keyframes = track.keyframes.filter((k) => k.id !== keyframeId);
        if (!track.keyframes.length) p.animation.tracks = p.animation.tracks.filter((t) => t.id !== trackId);
      },
      "Delete keyframe",
    );
  },

  moveKeyframe(trackId, keyframeId, time) {
    const duration = get().project?.animation.timing.duration ?? 10;
    get().update(
      (p) => {
        const track = p.animation.tracks.find((t) => t.id === trackId);
        if (!track || track.locked) return;
        const kf = track.keyframes.find((k) => k.id === keyframeId);
        if (!kf) return;
        kf.time = Math.max(0, Math.min(duration, Math.round(time * 1000) / 1000));
        track.keyframes.sort((a, b) => a.time - b.time);
      },
      "Move keyframe",
    );
  },

  updateKeyframe(trackId, keyframeId, patch) {
    get().update(
      (p) => {
        const track = p.animation.tracks.find((t) => t.id === trackId);
        if (!track || track.locked) return;
        const kf = track.keyframes.find((k) => k.id === keyframeId);
        if (!kf) return;
        Object.assign(kf, patch);
        track.keyframes.sort((a, b) => a.time - b.time);
      },
      "Edit keyframe",
    );
  },

  deleteTrack(trackId) {
    get().update(
      (p) => {
        p.animation.tracks = p.animation.tracks.filter((t) => t.id !== trackId);
      },
      "Delete track",
    );
  },

  toggleTrackFlag(trackId, flag) {
    get().update(
      (p) => {
        const track = p.animation.tracks.find((t) => t.id === trackId);
        if (track) track[flag] = !track[flag];
      },
      "Update track",
    );
  },

  copySettings() {
    const s = get();
    if (!s.project) return;
    set({
      settingsClipboard: {
        params: { ...s.project.animation.params },
        appearance: { ...s.project.animation.appearance },
      },
    });
    s.toast("Settings copied", "success");
  },

  pasteSettings() {
    const s = get();
    const clip = s.settingsClipboard;
    if (!clip || !s.project) return;
    const def = getTemplate(s.project.templateId);
    const allowed = new Set(def.controls.map((c) => c.key));
    get().update(
      (p) => {
        for (const [k, v] of Object.entries(clip.params)) if (allowed.has(k)) p.animation.params[k] = v;
        p.animation.appearance = { ...clip.appearance };
      },
      "Paste settings",
    );
    s.toast("Settings pasted", "success");
  },

  randomizeParams() {
    const s = get();
    if (!s.project) return;
    const def = getTemplate(s.project.templateId);
    get().update(
      (p) => {
        for (const c of def.controls) {
          // Keep integer-like controls (rows, columns, corner) integral.
          const isStepOne = c.step >= 1;
          const lo = c.min;
          const hi = c.max;
          let v = lo + Math.random() * (hi - lo);
          // Avoid degenerate values on important controls.
          if (/(radius|distance|tunnel|depth|spacing|size|sizeMix|spread|amp|width|height)/i.test(c.key) && hi > 0) {
            v = lo + (0.35 + Math.random() * 0.65) * (hi - lo);
          }
          if (isStepOne) v = Math.round(v);
          else v = Math.round(v / c.step) * c.step;
          p.animation.params[c.key] = Math.max(lo, Math.min(hi, Number(v.toFixed(4))));
        }
      },
      "Randomize settings",
    );
    s.toast("Settings randomized", "success");
  },
}));

export { pixelSizeForQuality };
