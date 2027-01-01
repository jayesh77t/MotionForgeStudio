import type { TemplateControl, TemplateDef } from "./types";
import { DEG, TAU, clamp, fract, lerp, smooth, srand } from "./helpers";

const c = (key: string, label: string, min: number, max: number, step: number, def: number, unit?: string): TemplateControl => ({
  key, label, min, max, step, default: def, unit,
});

export const isometricTemplates: TemplateDef[] = [
  {
    id: "iso-cascade",
    name: "Iso Cascade",
    category: "isometric",
    description: "An isometric field of flat cards where columns cascade down in a looping waterfall.",
    media: true, slots: 12, minSlots: 6, maxSlots: 30,
    isNew: true,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("size", "Card size", 25, 70, 1, 42, "%"), c("skew", "Tilt", 0, 90, 1, 70, "%"), c("spacing", "Spacing", 20, 100, 1, 40, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const cols = clamp(Math.round(p.columns), 1, n);
      const rows = Math.ceil(n / cols);
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const col = i % cols;
        const row = Math.floor(i / cols);
        const ph = fract(u * p.cycles + (col + row) / Math.max(2, cols + rows));
        const x = (col - (Math.min(cols, n) - 1) / 2) * p.spacing * 0.72;
        const z = (row - (rows - 1) / 2) * p.spacing * 0.72;
        const y = p.fall * (0.5 - ph) - 0.4;
        card.group.position.set(x, y, z);
        card.group.rotation.set(-Math.PI / 2 + Math.sin(ph * Math.PI) * 0.35, 0, Math.sin(u * TAU + col) * 0.1);
        card.group.scale.setScalar(p.cardSize * 0.9);
        const env = smooth(ph / 0.12) * smooth((1 - ph) / 0.12);
        card.opacity = env;
        card.shadowOpacity = env;
      }
      ctx.cam.azimuth = -36;
      ctx.cam.elevation = 28;
      ctx.cam.distance = 1.02;
    },
  },
  {
    id: "iso-focus",
    name: "Iso Focus",
    category: "isometric",
    description: "An isometric grid of cards where one card at a time rises into focus.",
    media: true, slots: 9, minSlots: 4, maxSlots: 25,
    isNew: true,
    controls: [c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("size", "Card size", 25, 70, 1, 42, "%"), c("skew", "Tilt", 0, 90, 1, 20, "%"), c("spacing", "Spacing", 10, 60, 1, 20, "%"), c("focusGap", "Focus gap", 30, 150, 5, 85, "%"), c("centerScale", "Center scale", 80, 160, 5, 100, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const cols = clamp(Math.round(p.columns), 1, n);
      const rows = Math.ceil(n / cols);
      const focus = u * n;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const col = i % cols;
        const row = Math.floor(i / cols);
        let d = Math.abs(i - focus);
        d = Math.min(d, n - d);
        const f = Math.exp(-d * d * 1.6);
        const x = (col - (Math.min(cols, n) - 1) / 2) * p.spacing;
        const z = (row - (rows - 1) / 2) * p.spacing;
        card.group.position.set(x, 0.25 + f * p.lift, z - f * 0.4);
        card.group.rotation.set(-Math.PI / 2 + f * 0.55, 0, 0);
        card.group.scale.setScalar(p.cardSize * (0.82 + f * 0.45));
        card.opacity = 0.42 + 0.58 * f;
        card.shadowOpacity = 0.5 + 0.5 * f;
      }
      ctx.cam.azimuth = -38;
      ctx.cam.elevation = 24;
      ctx.cam.distance = 1.05;
    },
  },
  {
    id: "iso-orbit",
    name: "Iso Orbit",
    category: "isometric",
    description: "Cards orbit a diamond path in isometric space, bobbing like a carousel seen from above.",
    media: true, slots: 10, minSlots: 5, maxSlots: 24,
    isNew: true,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("size", "Zoom", 40, 130, 1, 85, "%"), c("spacing", "Spacing", 0, 60, 1, 18, "%"), c("tilt", "Tilt", 20, 100, 1, 55, "%"), c("swingAngle", "Swing angle", 5, 80, 1, 30, "°"), c("float", "Float", 0, 8, 0.5, 2.5, "%"), c("offsetX", "X", -50, 50, 1, 0, "%"), c("offsetY", "Y", -50, 50, 1, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const cameraAz = -38;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const a = u * TAU * p.speed + (i / n) * TAU;
        const x = Math.cos(a) * p.radius;
        const z = Math.sin(a) * p.radius * 0.9;
        const lift = Math.abs(Math.sin(a)) * p.bob;
        card.group.position.set(x + z * 0.5, lift - 0.3, z - x * 0.5);
        card.group.rotation.set(0.12, cameraAz * DEG * -1, 0);
        const front = clamp(0.5 + 0.5 * Math.cos(a), 0, 1);
        card.group.scale.setScalar(p.cardSize * lerp(0.8, 1.08, front));
        card.opacity = lerp(0.6, 1, front);
        card.shadowOpacity = lerp(0.5, 1, front);
      }
      ctx.cam.azimuth = cameraAz;
      ctx.cam.elevation = 26;
      ctx.cam.distance = 1.05;
    },
  },
];

void srand;
