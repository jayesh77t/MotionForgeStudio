import type { TemplateControl, TemplateDef } from "./types";
import { TAU, clamp, easeInOut, easeOut, fract, lerp, smooth, srand } from "./helpers";

const c = (key: string, label: string, min: number, max: number, step: number, def: number, unit?: string): TemplateControl => ({
  key, label, min, max, step, default: def, unit,
});

export const spotlightTemplates: TemplateDef[] = [
  {
    id: "center-stage",
    name: "Center Stage",
    category: "spotlight",
    description: "One card takes centre stage at full size while the others stand fanned behind it.",
    media: true, slots: 8, minSlots: 4, maxSlots: 20,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("travel", "Travel distance", 20, 120, 5, 60, "%"), c("cardSize", "Card size", 60, 100, 1, 86, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const q = u * p.cycles * n;
      const idx = Math.floor(q) % n;
      const f = fract(q);
      const slide = easeInOut(clamp((f - p.hold) / (1 - p.hold), 0, 1));
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        let d = i - idx;
        d = ((d + n / 2) % n + n) % n - n / 2;
        const s = d - slide;
        const a = Math.abs(s);
        const focus = Math.exp(-s * s * 1.6);
        const unit = Math.min(ctx.viewW / 9.6, 1);
        card.group.position.set(s * 1.25 * p.spread * unit, -focus * 0.05, -a * p.depth * 0.9 + focus * 0.5);
        card.group.rotation.set(0, -s * 0.34, s * 0.07);
        card.group.scale.setScalar(p.cardSize * (0.72 + 0.52 * focus));
        const vis = 1 - smooth(clamp((a - 1.6) / 1.6, 0, 1));
        card.opacity = vis * lerp(0.55, 1, focus);
        card.shadowOpacity = vis * lerp(0.45, 1, focus);
      }
      ctx.cam.elevation = 4;
    },
  },
  {
    id: "focus-shift",
    name: "Focus Shift",
    category: "spotlight",
    description: "A fixed row of cards where focus glides smoothly along the line, lifting each card in turn.",
    media: true, slots: 9, minSlots: 5, maxSlots: 24,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("railSize", "Rail size", 18, 40, 1, 26, "%"), c("gap", "Gap", 0.5, 8, 0.5, 2.5, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const focusPos = (u * p.cycles * n) % n;
      const unit = Math.min(ctx.viewW / 9.6, 1) * Math.min(1.25, 5 / Math.max(4, Math.sqrt(n * 3)));
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        let d = i - focusPos;
        d = ((d + n / 2) % n + n) % n - n / 2;
        const f = Math.exp(-d * d * 0.9);
        card.group.position.set(d * p.spacing * 1.7 * unit, 0, f * p.depth);
        card.group.rotation.set(0, -clamp(d, -1.5, 1.5) * 0.3 * (1 - f * 0.8), 0);
        card.group.scale.setScalar(p.cardSize * (0.58 + 0.56 * f));
        const vis = 1 - smooth(clamp((Math.abs(d) - 1.8) / 1.8, 0, 1));
        card.opacity = vis * lerp(0.5, 1, f);
        card.shadowOpacity = vis * lerp(0.4, 1, f);
      }
    },
  },
  {
    id: "deck-peel",
    name: "Deck Peel",
    category: "spotlight",
    description: "The top card of a neat deck peels away with a turn, revealing the card beneath.",
    media: true, slots: 8, minSlots: 4, maxSlots: 20,
    controls: [c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("cardSize", "Card size", 35, 65, 1, 48, "%"), c("peek", "Stack peek", 2, 8, 0.5, 4, "%"), c("offsetX", "X", -50, 50, 1, 0, "%"), c("offsetY", "Y", -50, 50, 1, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const ph = fract(u * p.cycles + i / n + 0.001);
        // Card peels for the first 32% of its cycle. It resets while invisible.
        const peel = easeInOut(clamp(ph / 0.32, 0, 1));
        const spin = smooth(clamp(ph / 0.4, 0, 1));
        const baseX = (i - (n - 1) / 2) * 0.035;
        const baseY = ((n - 1) / 2 - i) * 0.03;
        const baseZ = -i * 0.055;
        const dir = i % 2 === 0 ? 1 : -1;
        const x = baseX + peel * p.distance * ctx.viewW * 0.22 * (0.82 + 0.04 * i);
        const y = baseY + peel * (0.55 + 0.03 * i) * p.distance - Math.sin(peel * Math.PI) * 0.25;
        const z = baseZ + peel * 1.1 + Math.sin(peel * Math.PI) * 0.7;
        card.group.position.set(x, y, z);
        card.group.rotation.set(peel * 0.28 * p.curl, -peel * 0.8 * p.curl * dir, peel * 0.5 * p.curl * (1 - 0.02 * i));
        card.group.scale.setScalar(p.cardSize);
        const fadeOut = 1 - smooth(clamp((ph - 0.14) / 0.1, 0, 1));
        const back = ph > 0.32 ? 0 : 1;
        card.opacity = fadeOut * back * (1 - i * 0.01);
        card.shadowOpacity = (0.8 + peel * 0.5) * fadeOut * back;
        card.visible = fadeOut * back > 0.001;
        void spin;
      }
    },
  },
  {
    id: "zoom-parallax",
    name: "Zoom Parallax",
    category: "spotlight",
    description: "Layers of cards sit at different depths while the camera pushes in and pulls back.",
    media: true, slots: 16, minSlots: 8, maxSlots: 36,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("zoomAmount", "Zoom amount", 4, 25, 1, 12, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const cols = clamp(Math.round(p.columns), 1, n);
      const rows = clamp(Math.round(p.rows), 1, n);
      const perLayer = cols * rows;
      const layers = Math.ceil(n / perLayer);
      const wave = 0.5 - 0.5 * Math.cos(u * TAU * p.cycles);
      ctx.cam.distance = 1 - p.zoom * wave;
      ctx.cam.targetX = Math.sin(u * TAU * p.cycles) * 0.5;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const layer = Math.floor(i / perLayer);
        const local = i % perLayer;
        const col = local % cols;
        const row = Math.floor(local / cols);
        const sx = (ctx.viewW * 0.9) / cols / 1.7;
        const sy = (ctx.viewH * 0.88) / rows / 1.08;
        const s = Math.min(sx, sy) * p.cardSize * (1 - layer * 0.04);
        const x = (col - (cols - 1) / 2) * 1.7 * s;
        const y = ((rows - 1) / 2 - row) * 1.1 * s + srand(layer + row, 3) * 0.25;
        const z = -layer * p.depth;
        card.group.position.set(x, y, z);
        card.group.rotation.set(0, 0, srand(i, 2) * 0.04);
        card.group.scale.setScalar(s);
        card.opacity = 1 - layer * 0.1;
      }
    },
  },
];

void (easeOut as unknown);
void (lerp as unknown);
