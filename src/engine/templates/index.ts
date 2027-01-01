import type { TemplateCategory, TemplateDef } from "./types";
import { perspectiveTemplates } from "./perspective";
import { multisceneTemplates } from "./multiscene";
import { isometricTemplates } from "./isometric";
import { orbitTemplates } from "./orbit";
import { carouselTemplates } from "./carousel";
import { gridTemplates } from "./grid";
import { spotlightTemplates } from "./spotlight";
import { revealTemplates } from "./reveal";
import { stackTemplates } from "./stack";
import { EXTRA_TEMPLATE_DEFS } from "../extras";

export const TEMPLATE_CATEGORIES: TemplateCategory[] = [
  { id: "3d", name: "3D & Perspective", description: "Depth, rings, tunnels and globes built for 3D space." },
  { id: "multiscene", name: "Multiscene", description: "Multi-part stories that move between scenes." },
  { id: "isometric", name: "Isometric", description: "Flat grids and cascades seen from an isometric angle." },
  { id: "orbit", name: "Orbit", description: "Cards circling a focal point in rings and spirals." },
  { id: "carousel", name: "Carousel & Flow", description: "Carousels, cover flows, film strips and tickers." },
  { id: "grid", name: "Grid", description: "Grids that reveal, flip, pop and scroll." },
  { id: "spotlight", name: "Spotlight & Focus", description: "One card in focus with the rest in support." },
  { id: "reveal", name: "Reveal & Wipe", description: "Wipes, stripes and splits that bring media on screen." },
  { id: "stack", name: "Stack & Scatter", description: "Decks, piles, trails, bursts and tumbling cards." },
];

export const TEMPLATES: TemplateDef[] = [
  ...perspectiveTemplates,
  ...multisceneTemplates,
  ...isometricTemplates,
  ...orbitTemplates,
  ...carouselTemplates,
  ...gridTemplates,
  ...spotlightTemplates,
  ...revealTemplates,
  ...stackTemplates,
  ...EXTRA_TEMPLATE_DEFS,
];

export const TEMPLATE_MAP: Map<string, TemplateDef> = new Map(TEMPLATES.map((t) => [t.id, t]));

export function getTemplate(id: string | null | undefined): TemplateDef {
  return (id && TEMPLATE_MAP.get(id)) || TEMPLATES[0];
}

export function categoryName(id: string): string {
  return TEMPLATE_CATEGORIES.find((c) => c.id === id)?.name ?? id;
}

export function templatesByCategory(categoryId: string): TemplateDef[] {
  return TEMPLATES.filter((t) => t.category === categoryId);
}

/** Serializable template summary used by the API and template pages. */
export interface TemplateSummary {
  id: string;
  name: string;
  category: string;
  categoryName: string;
  description: string;
  slots: number;
  minSlots: number;
  maxSlots: number;
  isNew: boolean;
  controls: TemplateDef["controls"];
  defaultSettings: Record<string, number>;
}

export function summarize(def: TemplateDef): TemplateSummary {
  const defaultSettings: Record<string, number> = {};
  for (const c of def.controls) defaultSettings[c.key] = c.default;
  return {
    id: def.id,
    name: def.name,
    category: def.category,
    categoryName: categoryName(def.category),
    description: def.description,
    slots: def.slots,
    minSlots: def.minSlots,
    maxSlots: def.maxSlots,
    isNew: !!def.isNew,
    controls: def.controls,
    defaultSettings,
  };
}

export function allTemplateSummaries(): TemplateSummary[] {
  return TEMPLATES.map(summarize);
}

export type { TemplateDef, TemplateControl, TemplateCategory } from "./types";
