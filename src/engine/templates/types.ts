import type { Group, Mesh } from "three";

export interface TemplateControl {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  default: number;
  /** Optional unit suffix shown in the inspector. */
  unit?: string;
}

export interface TemplateCategory {
  id: string;
  name: string;
  description: string;
}

export interface CardHandle {
  index: number;
  /** Image slot this cell shows. Defaults to the cell's own index. */
  slot?: number;
  /** Group positioned by the template. The renderer applies scale on the face/shadow children. */
  group: Group;
  face: Mesh;
  shadow: Mesh;
  /** Per-frame values the template may set. The renderer resets these before each update. */
  opacity: number;
  shadowOpacity: number;
  visible: boolean;
}

export interface CameraPose {
  /** Multiplier on the nominal camera distance (1 = default framing). */
  distance: number;
  /** Degrees. Horizontal angle around the target. */
  azimuth: number;
  /** Degrees. Vertical angle above the target plane. */
  elevation: number;
  /** Extra field-of-view multiplier. */
  fovScale: number;
  targetX: number;
  targetY: number;
  targetZ: number;
}

export interface TemplateContext {
  /** Looped time in seconds, in [0, duration). */
  t: number;
  /** Loop progress in [0, 1). */
  u: number;
  duration: number;
  /** Template params merged with keyframed overrides. */
  p: Record<string, number>;
  cards: CardHandle[];
  /** Number of card cells the template draws. */
  cardCount: number;
  /** Number of image slots in the project. */
  slotCount: number;
  aspect: number;
  /** Visible world width/height at z = 0 with the default framing. */
  viewW: number;
  viewH: number;
  cam: CameraPose;
}

export type TemplateUpdate = (ctx: TemplateContext) => void;

export interface TemplateDef {
  id: string;
  name: string;
  category: string;
  description: string;
  /** Whether the template accepts image/video slots. */
  media: boolean;
  slots: number;
  minSlots: number;
  maxSlots: number;
  isNew?: boolean;
  controls: TemplateControl[];
  /** Number of card cells drawn by the template. Defaults to the project slot count. */
  cells?: number;
  update: TemplateUpdate;
}

export function defaultParams(def: TemplateDef): Record<string, number> {
  const out: Record<string, number> = {};
  for (const c of def.controls) out[c.key] = c.default;
  return out;
}

/** Nominal visible extents at z=0 used by all templates (fov 45deg, camera distance 11 -> height ~9.1, we design inside 8). */
export const DESIGN_HEIGHT = 8;
