import type { TemplateControl, TemplateDef } from "./types";
import { DEG, TAU, clamp, fract, lerp, rand, smooth, srand } from "./helpers";

const c = (key: string, label: string, min: number, max: number, step: number, def: number, unit?: string): TemplateControl => ({
  key, label, min, max, step, default: def, unit,
});

export const orbitTemplates: TemplateDef[] = [
  {
    id: "orbit-showcase",
    name: "Orbit Showcase",
    category: "orbit",
    description: "A hero card holds the centre while supporting cards orbit around it in depth.",
    media: true, slots: 8, minSlots: 4, maxSlots: 20,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("pulse", "Pulse strength", 10, 90, 5, 60, "%"), c("ringWidth", "Ring width", 30, 90, 1, 64, "%"), c("ringHeight", "Ring depth", 8, 60, 1, 26, "%"), c("ringTilt", "Ring tilt", -45, 45, 1, 0, "°"), c("spread", "Spread", 0, 100, 1, 100, "%"), c("cardSize", "Card size", 12, 34, 1, 22, "%"), c("perspective", "Perspective", 0, 100, 5, 55, "%"), c("backFade", "Back fade", 0, 90, 5, 45, "%"), c("offsetX", "X", -50, 50, 1, 0, "%"), c("offsetY", "Y", -50, 50, 1, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const orbitCount = Math.max(1, n - 1);
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        if (i === 0) {
          card.group.position.set(0, Math.sin(u * TAU) * 0.08, 0.6);
          card.group.rotation.set(0, Math.sin(u * TAU * 0.5) * 0.16, 0);
          card.group.scale.setScalar(p.cardSize * 1.18);
          continue;
        }
        const a = u * TAU * p.speed + ((i - 1) / orbitCount) * TAU;
        const x = Math.sin(a) * p.radius;
        const z = Math.cos(a) * p.radius - 0.3;
        const y = Math.sin(a * 2 + i) * 0.35 * (1 - p.squash) + Math.cos(a) * p.radius * 0.22 * p.squash;
        card.group.position.set(x, y, z);
        card.group.rotation.set(0, -Math.sin(a) * 0.35, Math.sin(a) * 0.05);
        const front = clamp((Math.cos(a) + 1) / 2, 0, 1);
        const behind = z < 0.5 ? 0.72 : 1;
        card.group.scale.setScalar(p.cardSize * lerp(0.6, 0.86, front));
        card.opacity = lerp(0.35, 0.95, front) * behind;
        card.shadowOpacity = lerp(0.2, 0.8, front);
      }
      ctx.cam.elevation = 6;
    },
  },
  {
    id: "orbit-bloom",
    name: "Orbit Bloom",
    category: "orbit",
    description: "Cards bloom out of the centre into an orbit, then fold back in as the ring turns.",
    media: true, slots: 10, minSlots: 5, maxSlots: 26,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("pulse", "Pulse strength", 10, 90, 5, 60, "%"), c("lean", "Lean to centre", 0, 100, 5, 0, "%"), c("ringWidth", "Ring width", 30, 95, 1, 50, "%"), c("ringHeight", "Ring depth", 8, 95, 1, 25, "%"), c("ringTilt", "Ring tilt", -45, 45, 1, -29, "°"), c("cardSize", "Card size", 10, 34, 1, 24, "%"), c("perspective", "Perspective", 0, 100, 5, 55, "%"), c("backFade", "Back fade", 0, 90, 5, 45, "%"), c("curve", "Curve (out / in)", -100, 100, 5, 0, "%"), c("offsetX", "X", -50, 50, 1, 0, "%"), c("offsetY", "Y", -50, 50, 1, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const B = Math.pow(0.5 - 0.5 * Math.cos(u * TAU), p.bloom);
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const a = u * TAU * p.speed + (i / n) * TAU;
        const r = p.radius * (0.12 + 0.88 * B) * lerp(0.82, 1, rand(i, 1));
        card.group.position.set(Math.sin(a) * r, Math.cos(a * 2) * 0.35 * B, Math.cos(a) * r - 0.2);
        card.group.rotation.set(0, -Math.sin(a) * 0.4 * B, Math.sin(a + i) * 0.1 * B);
        card.group.scale.setScalar(p.cardSize * lerp(0.3, 1, B));
        card.opacity = lerp(0.25, 1, B);
        card.shadowOpacity = B;
      }
    },
  },
  {
    id: "orbit-carousel",
    name: "Orbit Carousel",
    category: "orbit",
    description: "A ring of cards faces the viewer while the front card pulls closer and grows.",
    media: true, slots: 10, minSlots: 5, maxSlots: 26,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("spread", "Spread", 40, 100, 5, 70, "%"), c("depth", "Depth fade", 20, 90, 5, 60, "%"), c("offsetX", "X", -50, 50, 1, 0, "%"), c("offsetY", "Y", -50, 50, 1, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const a = u * TAU * p.speed + (i / n) * TAU;
        const front = Math.pow(clamp((Math.cos(a) + 1) / 2, 0, 1), 2.2);
        const r = p.radius * (1 - p.pull * front);
        card.group.position.set(Math.sin(a) * r, -Math.sin(a * 2) * 0.12 * (1 - front), Math.cos(a) * r);
        card.group.rotation.set(0, 0, Math.sin(a) * 0.06);
        card.group.scale.setScalar(p.cardSize * lerp(0.68, 1.22, front));
        card.opacity = lerp(0.35, 1, front);
        card.shadowOpacity = lerp(0.3, 1, front);
      }
      ctx.cam.elevation = 7;
    },
  },
  {
    id: "photo-orbit",
    name: "Photo Orbit",
    category: "orbit",
    description: "Three tilted bands of cards orbit a centre point like planetary rings.",
    media: true, slots: 15, minSlots: 6, maxSlots: 36,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("pulse", "Pulse strength", 10, 90, 5, 60, "%"), c("ringWidth", "Ring width", 30, 80, 1, 56, "%"), c("ringHeight", "Ring height", 30, 80, 1, 56, "%"), c("cardSize", "Card size", 14, 38, 1, 26, "%"), c("offsetX", "X", -50, 50, 1, 0, "%"), c("offsetY", "Y", -50, 50, 1, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const bands = 3;
      const counts: number[] = new Array(bands).fill(0);
      for (let i = 0; i < n; i++) counts[i % bands]++;
      const seen: number[] = new Array(bands).fill(0);
      const T = p.tilt * DEG;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const band = i % bands;
        const k = seen[band]++;
        const r = p.radius * (1 - (bands - 1) * p.bandGap * 0.5 + band * p.bandGap);
        const dir = band % 2 === 0 ? 1 : -1;
        const a = u * TAU * p.speed * dir * (1 - band * 0.14) + (k / counts[band]) * TAU + band * 0.4;
        const x = Math.cos(a) * r;
        const zRaw = Math.sin(a) * r;
        const y = -zRaw * Math.sin(T) + (band - 1) * 0.22;
        const z = zRaw * Math.cos(T);
        card.group.position.set(x, y, z);
        card.group.rotation.set(0, -Math.sin(a) * 0.35, 0);
        const front = clamp((z / p.radius + 1) / 2, 0, 1);
        card.group.scale.setScalar(p.cardSize * lerp(0.68, 1.08, front));
        card.opacity = lerp(0.45, 1, front);
      }
      ctx.cam.elevation = 10;
    },
  },
  {
    id: "focus-orbit",
    name: "Focus Orbit",
    category: "orbit",
    description: "Each orbiting card swoops inward to a front focus position, one after another.",
    media: true, slots: 9, minSlots: 5, maxSlots: 24,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("pulse", "Pulse strength", 10, 90, 5, 60, "%"), c("zoom", "Zoom", 1.5, 3.5, 0.1, 2.4), c("spinStops", "Spin stops", 2, 20, 1, 5), c("ringSize", "Ring size", 40, 95, 1, 72, "%"), c("rotateY", "Rotate Y", -70, 70, 1, 0, "°"), c("perspective", "Perspective", 0, 80, 5, 55, "%"), c("cardSize", "Card size", 10, 32, 1, 18, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const a = u * TAU * p.speed + (i / n) * TAU;
        const f = Math.pow(clamp((Math.cos(a) + 1) / 2, 0, 1), 3.5);
        const r = p.radius * (1 - p.focus * f);
        card.group.position.set(Math.sin(a) * r, f * 0.25 + Math.cos(a * 3) * 0.1, Math.cos(a) * r);
        card.group.rotation.set(0, -Math.sin(a) * (1 - f) * 0.55, 0);
        card.group.scale.setScalar(p.cardSize * (0.64 + 0.62 * f));
        card.opacity = 0.38 + 0.62 * Math.pow(clamp((Math.cos(a) + 1) / 2, 0, 1), 1.4);
        card.shadowOpacity = 0.4 + 0.6 * f;
      }
      ctx.cam.elevation = 6;
    },
  },
  {
    id: "vortex-spin",
    name: "Vortex Spin",
    category: "orbit",
    description: "Cards spiral into a spinning vortex, shrinking and fading as they reach the eye of the storm.",
    media: true, slots: 16, minSlots: 6, maxSlots: 36,
    controls: [c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 1, "%"), c("rings", "Rings", 2, 4, 1, 3), c("ringSize", "Ring size", 20, 90, 1, 34, "%"), c("cardSize", "Card size", 8, 24, 1, 15, "%"), c("depth", "Depth", 10, 100, 5, 50, "%"), c("backFade", "Back fade", 0, 80, 5, 35, "%"), c("offsetX", "X", -50, 50, 1, 0, "%"), c("offsetY", "Y", -50, 50, 1, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const ph = fract(u * p.speed + i / n);
        const r = p.radius * Math.pow(1 - ph, 0.85);
        const a = (i / n) * TAU * 2 + ph * TAU * p.turns;
        card.group.position.set(Math.cos(a) * r, Math.sin(a) * r * 0.8, Math.sin(ph * Math.PI) * 1.6 - ph * 0.6);
        card.group.rotation.set(Math.sin(a) * 0.25, Math.cos(a) * 0.3, a * 0.6 + ph * 2);
        card.group.scale.setScalar(p.cardSize * (1 - ph * 0.72));
        const env = smooth(ph / 0.1) * smooth((1 - ph) / 0.14);
        card.opacity = env * (1 - ph * 0.5);
        card.shadowOpacity = env;
      }
      ctx.cam.elevation = 4;
    },
  },
  {
    id: "wheel-spin",
    name: "Wheel Spin",
    category: "orbit",
    description: "Cards lie flat on a spinning wheel seen from above, like a roulette of work.",
    media: true, slots: 12, minSlots: 6, maxSlots: 30,
    controls: [c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 5, "%"), c("cardSize", "Card size", 12, 45, 1, 26, "%"), c("wheelSize", "Wheel size", 50, 100, 1, 92, "%"), c("rotations", "Rotations / loop", 1, 4, 1, 1), c("anticipation", "Anticipation", 0, 40, 1, 20, "%"), c("overshoot", "Overshoot", 0, 30, 1, 10, "%"), c("hold", "Hold", 0, 60, 1, 33, "%"), c("spinRate", "Spins / loop", 1, 8, 1, 2), c("offsetX", "X", -50, 50, 1, 0, "%"), c("offsetY", "Y", -50, 50, 1, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const a = u * TAU * p.speed + (i / n) * TAU;
        const ripple = Math.sin(a * 2 - u * TAU * 2) * p.ripple;
        card.group.position.set(Math.sin(a) * p.radius, 0.15 + ripple * 0.4, Math.cos(a) * p.radius);
        card.group.rotation.set(-Math.PI / 2 + ripple * 0.12, 0, -a);
        card.group.scale.setScalar(p.cardSize * (0.9 + ripple * 0.12));
        const front = clamp((Math.cos(a) + 1) / 2, 0, 1);
        card.opacity = lerp(0.6, 1, front);
      }
      ctx.cam.elevation = 46;
      ctx.cam.distance = 0.98;
    },
  },
  {
    id: "wheel-spin-bottom",
    name: "Wheel Spin Bottom",
    category: "orbit",
    description: "An upright ferris wheel of cards spins around a pivot at the bottom of the frame.",
    media: true, slots: 12, minSlots: 6, maxSlots: 30,
    controls: [c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 5, "%"), c("cardSize", "Card size", 10, 36, 1, 20, "%"), c("wheelSize", "Wheel size", 30, 90, 1, 50, "%"), c("rotations", "Rotations / loop", 1, 4, 1, 1), c("anticipation", "Anticipation", 0, 40, 1, 20, "%"), c("overshoot", "Overshoot", 0, 30, 1, 10, "%"), c("hold", "Hold", 0, 60, 1, 33, "%"), c("stagger", "Stagger", 0, 100, 1, 40, "%"), c("spinRate", "Spins / loop", 1, 8, 1, 2), c("offsetX", "X", -50, 50, 1, 0, "%"), c("offsetY", "Y", -50, 50, 1, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const pivotY = -ctx.viewH * 0.46;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const a = u * TAU * p.speed + (i / n) * TAU;
        const x = Math.sin(a) * p.radius;
        const up = Math.cos(a) * p.radius;
        const y = pivotY + (up + p.radius) * 0.62 * (1 - p.squash * 0.5);
        const z = Math.sin(a) * p.radius * p.squash * 0.5;
        card.group.position.set(x, y, z);
        card.group.rotation.set(0, -Math.sin(a) * 0.35, -a * 0.5);
        card.group.scale.setScalar(p.cardSize * (0.86 + 0.18 * clamp((Math.cos(a) + 1) / 2, 0, 1)));
        const vis = clamp((up + p.radius * 0.9) / (p.radius * 0.4), 0, 1);
        card.opacity = lerp(0.45, 1, vis);
        card.shadowOpacity = vis;
      }
      ctx.cam.elevation = 5;
    },
  },
];

void srand;
