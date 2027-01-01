import type { TemplateControl, TemplateContext, TemplateDef } from "./types";
import { DEG, TAU, clamp, easeIn, easeInOut, easeOut, easeOutBack, fract, lerp, rand, smooth } from "./helpers";

const c = (key: string, label: string, min: number, max: number, step: number, def: number, unit?: string): TemplateControl => ({
  key, label, min, max, step, default: def, unit,
});

function grid(ctx: TemplateContext, colsParam: number, sizeParam: number, gap = 0.18) {
  const count = ctx.cards.length;
  const cols = clamp(Math.round(colsParam), 1, count);
  const rows = Math.ceil(count / cols);
  const sx = (ctx.viewW * 0.86) / cols / (1.6 + gap);
  const sy = (ctx.viewH * 0.84) / rows / (1.0 + gap);
  const s = Math.min(sx, sy) * sizeParam;
  return { cols, rows, s, cellW: (1.6 + gap) * s, cellH: (1.0 + gap) * s, count };
}

export const revealTemplates: TemplateDef[] = [
  {
    id: "diagonal-wipe",
    name: "Diagonal Wipe",
    category: "reveal",
    description: "A diagonal wave wipes cards into view with a quarter turn, then wipes them away.",
    media: true, slots: 12, minSlots: 4, maxSlots: 36,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("angle", "Edge angle", -45, 45, 5, -20, "°"), c("edgeGlow", "Edge glow", 0, 100, 5, 60, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const g = grid(ctx, p.columns, p.cardSize);
      const sweep = fract(u * p.cycles) * 2.1 - 0.4;
      for (let i = 0; i < g.count; i++) {
        const card = cards[i];
        const col = i % g.cols;
        const row = Math.floor(i / g.cols);
        const rowCount = Math.min(g.cols, g.count - row * g.cols);
        const x = (col - (rowCount - 1) / 2) * g.cellW;
        const y = ((g.rows - 1) / 2 - row) * g.cellH;
        const d = (col / Math.max(1, g.cols - 1) + row / Math.max(1, g.rows - 1)) / 2;
        const rv = smooth(clamp((sweep - d * 0.75) * (3.2 * p.flutter), 0, 1));
        const out = smooth(clamp((sweep - 0.72 - d * 0.75) * (3.2 * p.flutter), 0, 1));
        const v = rv * (1 - out);
        card.group.position.set(x, y, (1 - rv) * -0.6 + out * 0.5);
        card.group.rotation.set(0, (1 - rv) * -1.05 + out * 0.95, 0);
        card.group.scale.set(g.s * Math.max(0.0001, v), g.s, 1);
        card.opacity = clamp(v * 1.5, 0, 1);
        card.shadowOpacity = v;
        card.visible = v > 0.001;
      }
    },
  },
  {
    id: "stripe-reveal",
    name: "Stripe Reveal",
    category: "reveal",
    description: "Columns rise from the baseline one stripe at a time like a growing bar chart.",
    media: true, slots: 12, minSlots: 4, maxSlots: 36,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("strips", "Strips", 3, 14, 1, 7)],
    update(ctx) {
      const { cards, p, u } = ctx;
      const g = grid(ctx, p.columns, p.cardSize);
      for (let i = 0; i < g.count; i++) {
        const card = cards[i];
        const col = i % g.cols;
        const row = Math.floor(i / g.cols);
        const rowCount = Math.min(g.cols, g.count - row * g.cols);
        const x = (col - (rowCount - 1) / 2) * g.cellW;
        const y = ((g.rows - 1) / 2 - row) * g.cellH;
        const delay = (col / Math.max(1, g.cols)) * p.stagger + (row / Math.max(1, g.rows)) * p.stagger * 0.35;
        const ph = fract(u * p.cycles - delay);
        const rv = easeOut(clamp(ph / 0.34, 0, 1));
        const out = easeIn(clamp((ph - 0.84) / 0.16, 0, 1));
        const v = rv * (1 - out);
        const halfH = (1.0 * g.s) / 2;
        card.group.position.set(x, y - (1 - v) * halfH, (1 - rv) * -0.4);
        card.group.rotation.set((1 - rv) * -0.45, 0, 0);
        card.group.scale.set(g.s, g.s * Math.max(0.0001, v), g.s);
        card.opacity = clamp(rv * 1.4, 0, 1) * (1 - out);
        card.shadowOpacity = v;
        card.visible = v > 0.001;
      }
    },
  },
  {
    id: "split-reveal",
    name: "Split Reveal",
    category: "reveal",
    description: "Cards start piled on the centre seam and split outward to both sides, then close again.",
    media: true, slots: 10, minSlots: 4, maxSlots: 30,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("splitRatio", "Split ratio", 30, 70, 1, 50, "%"), c("gap", "Gap", 0, 8, 0.5, 2, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const g = grid(ctx, p.columns, p.cardSize);
      const ph = fract(u * p.cycles);
      const open = easeInOut(clamp(ph / 0.45, 0, 1)) * (1 - easeInOut(clamp((ph - 0.82) / 0.18, 0, 1)));
      const side = clamp((g.cols - 1) / 2, 0.5, 5);
      for (let i = 0; i < g.count; i++) {
        const card = cards[i];
        const col = i % g.cols;
        const row = Math.floor(i / g.cols);
        const rowCount = Math.min(g.cols, g.count - row * g.cols);
        const tx = (col - (rowCount - 1) / 2) * g.cellW;
        const ty = ((g.rows - 1) / 2 - row) * g.cellH;
        const dir = tx === 0 ? 0 : Math.sign(tx);
        const x = tx * open + (1 - open) * dir * 0.12 * g.s;
        const y = ty * open + (1 - open) * ((g.rows - 1) / 2 - row) * 0.06;
        card.group.position.set(x, y, open * 0.3 - (1 - open) * Math.abs(tx) * 0.3);
        card.group.rotation.set(0, (1 - open) * dir * p.twist * -1, 0);
        card.group.scale.setScalar(g.s * (0.72 + 0.28 * open));
        card.opacity = clamp(open * 2 + 0.15, 0, 1);
        card.shadowOpacity = open;
        void side;
      }
    },
  },
  {
    id: "mosaic-wipe",
    name: "Mosaic Wipe",
    category: "reveal",
    description: "Tiles spring into place from a corner with a bouncing, slightly rotated mosaic wave.",
    media: true, slots: 16, minSlots: 6, maxSlots: 40,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("rows", "Rows", 1, 8, 1, 4), c("columns", "Columns", 1, 8, 1, 4), c("slats", "Slats", 2, 20, 1, 8), c("stagger", "Stagger", 0, 100, 5, 60, "%"), c("speedVariation", "Speed Variation", 0, 100, 5, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const g = grid(ctx, p.columns, p.cardSize, 0.12);
      const corner = Math.round(p.corner) % 4;
      const ph = fract(u * p.cycles);
      for (let i = 0; i < g.count; i++) {
        const card = cards[i];
        const col = i % g.cols;
        const row = Math.floor(i / g.cols);
        const rowCount = Math.min(g.cols, g.count - row * g.cols);
        const x = (col - (rowCount - 1) / 2) * g.cellW;
        const y = ((g.rows - 1) / 2 - row) * g.cellH;
        const cx = corner === 1 || corner === 2 ? 1 - col / Math.max(1, g.cols - 1) : col / Math.max(1, g.cols - 1);
        const cy = corner >= 2 ? 1 - row / Math.max(1, g.rows - 1) : row / Math.max(1, g.rows - 1);
        const key = clamp((cx + cy) / 2 + rand(i, 3) * 0.1, 0, 1);
        const local = clamp((ph * 1.45 - key * 0.6) * 2.6, 0, 1);
        const rv = lerp(smooth(local), easeOutBack(clamp(local, 0, 1)), p.bounce);
        const out = smooth(clamp((ph - 0.86 - key * 0.08) / 0.08, 0, 1));
        const v = rv * (1 - out);
        card.group.position.set(x, y, rv * 0.25);
        card.group.rotation.set(0, (1 - rv) * rand(i, 5) * 0.9, (1 - rv) * rand(i, 4) * 0.8);
        card.group.scale.setScalar(g.s * Math.max(0.0001, v));
        card.opacity = clamp(rv * 2, 0, 1) * (1 - out);
        card.shadowOpacity = clamp(v, 0, 1);
        card.visible = v > 0.001;
      }
      ctx.cam.elevation = 4;
    },
  },
];

void DEG;
void TAU;
