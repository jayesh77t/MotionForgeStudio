import type { AnimationState, BackgroundConfig, MediaSlot, ProjectState } from "@/types/animation";
import { canvasSizeFor } from "@/lib/aspect";
import type { TemplateDef } from "./templates/types";
import { defaultParams } from "./templates/types";

export const DEFAULT_BACKGROUND: BackgroundConfig = {
  mode: "gradient",
  color: "#08080a",
  color2: "#16161a",
  color3: "#050506",
  gradientType: "linear",
  angle: 135,
  opacity: 1,
  imageId: null,
  fit: "cover",
  blur: 0,
  scale: 1,
  x: 0,
  y: 0,
};

export const BACKGROUND_PRESETS: { name: string; bg: Partial<BackgroundConfig> }[] = [
  { name: "Midnight", bg: { mode: "gradient", color: "#08080a", color2: "#16161a", color3: "#050506", angle: 135 } },
  { name: "Violet Haze", bg: { mode: "gradient", color: "#17122a", color2: "#3b2a6b", color3: "#08080c", angle: 160 } },
  { name: "Electric Dusk", bg: { mode: "gradient", color: "#061225", color2: "#0e5a70", color3: "#0b0b14", angle: 45 } },
  { name: "Ember", bg: { mode: "gradient", color: "#1a0b0b", color2: "#7c2d12", color3: "#0b0b12", angle: 120 } },
  { name: "Obsidian", bg: { mode: "solid", color: "#050506", color2: "#050506" } },
  { name: "Charcoal", bg: { mode: "solid", color: "#151517", color2: "#151517" } },
  { name: "Paper", bg: { mode: "solid", color: "#f4f1ea", color2: "#f4f1ea" } },
  { name: "Iris Flow", bg: { mode: "gradient", color: "#4c6fff", color2: "#38bdf8", color3: "#08080a", angle: 200 } },
];

export function defaultBackground(): BackgroundConfig {
  return { ...DEFAULT_BACKGROUND, color3: DEFAULT_BACKGROUND.color3 };
}

export function defaultAnimation(def: TemplateDef): AnimationState {
  return {
    templateId: def.id,
    params: defaultParams(def),
    transform: { x: 0, y: 0, z: 0, rotX: 0, rotY: 0, rotZ: 0, scale: 1 },
    camera: { orbit: 0, elevation: 0, distance: 1, perspective: 50, roll: 0 },
    appearance: {
      radius: 0.06,
      borderWidth: 0,
      borderColor: "#ffffff",
      shadow: 0.62,
      shadowBlur: 0.5,
      shadowOffsetY: -0.07,
      opacity: 1,
      depthFade: 0.35,
      blur: 0,
      backface: false,
    },
    timing: { duration: 8, speed: 1, startDelay: 0, stagger: 0.5, easing: "easeInOut", loop: "repeat", reverse: false },
    background: defaultBackground(),
    layers: [],
    tracks: [],
  };
}

export function createSlots(count: number, previous: MediaSlot[] = []): MediaSlot[] {
  return Array.from({ length: count }, (_, i) => {
    const prev = previous[i];
    return prev ? { ...prev, index: i } : { index: i, mediaId: null, fit: "cover" as const, zoom: 1, offsetX: 0, offsetY: 0, rotation: 0 };
  });
}

export function createProjectFromTemplate(def: TemplateDef, id: string, aspect = "16:9"): ProjectState {
  const canvas = canvasSizeFor(aspect);
  const now = Date.now();
  return {
    id,
    cloudId: null,
    name: `${def.name} Project`,
    templateId: def.id,
    aspectRatio: aspect,
    width: canvas.width,
    height: canvas.height,
    fps: 30,
    duration: 8,
    animation: defaultAnimation(def),
    slots: createSlots(def.slots),
    folder: "",
    favorite: false,
    createdAt: now,
    updatedAt: now,
    thumbnail: null,
  };
}
