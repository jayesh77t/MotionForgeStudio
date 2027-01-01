import type { TemplateControl } from "./templates/types";

/** Padding control shown for every template that does not define its own. */
export const PADDING_CONTROL: TemplateControl = {
  key: "padding",
  label: "Card padding",
  min: 0,
  max: 20,
  step: 0.5,
  default: 6,
  unit: "%",
};

/** Engine templates whose built-in padding default differs from 6. */
const PADDING_DEFAULTS: Record<string, number> = {
  "focus-slider": 13,
  "triple-scene": 2,
  "collage-reel": 2,
};

export function defaultPadding(templateId: string): number {
  return PADDING_DEFAULTS[templateId] ?? PADDING_CONTROL.default;
}
