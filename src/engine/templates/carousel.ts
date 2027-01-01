import type { TemplateControl, TemplateDef } from "./types";
import { DEG, TAU, clamp, easeInOut, fract, lerp, placeFlat, rand, smooth, srand, stage } from "./helpers";

const c = (key: string, label: string, min: number, max: number, step: number, def: number, unit?: string): TemplateControl => ({
  key, label, min, max, step, default: def, unit,
});

export const carouselTemplates: TemplateDef[] = [
  {
    id: "card-totem",
    name: "Card Totem",
    category: "carousel",
    description: "A vertical totem of cards that flip one after another in a travelling wave.",
    media: true, slots: 7, minSlots: 4, maxSlots: 20,
    controls: [c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("cardSize", "Card size", 22, 50, 1, 34, "%"), c("gap", "Gap", 1, 8, 0.5, 2.5, "%"), c("curve", "3D curve (out / in)", -100, 100, 5, 70, "%"), c("offsetX", "X", -50, 50, 1, 0, "%"), c("offsetY", "Y", -50, 50, 1, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const s = p.cardSize;
        const ph = u * TAU * p.speed - i * 0.62;
        const rx = Math.sin(ph) * p.flip * DEG;
        const y = ((n - 1) / 2 - i) * p.spacing * 1.06 + Math.sin(ph) * 0.1;
        card.group.position.set(0, y, -Math.abs(rx) * 0.25);
        card.group.rotation.set(rx, Math.sin(ph + 1.3) * 0.12, 0);
        card.group.scale.setScalar(s);
        card.opacity = 0.8 + 0.2 * Math.cos(ph) * Math.cos(ph);
        card.shadowOpacity = 1 - Math.abs(rx) * 0.6;
      }
    },
  },
  {
    id: "film-strip",
    name: "Film Strip",
    category: "carousel",
    description: "Frames joined edge to edge scroll past like a roll of film with a gentle wave.",
    media: true, slots: 10, minSlots: 5, maxSlots: 28,
    controls: [c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("cardSize", "Card size", 22, 48, 1, 32, "%"), c("gap", "Gap", 1, 8, 0.5, 2.5, "%"), c("curve", "3D curve (out / in)", -100, 100, 5, 70, "%"), c("offsetX", "X", -50, 50, 1, 0, "%"), c("offsetY", "Y", -50, 50, 1, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const span = ctx.viewW * 1.16;
      const spacing = span / n;
      const s = (spacing / 1.6) * p.cardSize;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const x = (fract(i / n - u * p.speed) - 0.5) * span;
        const w = x * p.frequency;
        card.group.position.set(x, Math.sin(w + u * TAU) * p.wave, 0);
        card.group.rotation.set(0, 0, Math.cos(w + u * TAU) * 0.05);
        card.group.scale.setScalar(s);
        const env = smooth(clamp((span * 0.5 - Math.abs(x)) / (spacing * 0.55), 0, 1));
        card.opacity = env;
        card.shadowOpacity = env;
      }
    },
  },
  {
    id: "wheel-carousel",
    name: "Wheel Carousel",
    category: "carousel",
    description: "A classic 3D carousel: cards face outward on a turning wheel and fade as they pass behind.",
    media: true, slots: 10, minSlots: 5, maxSlots: 26,
    controls: [c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 5, "%"), c("cardSize", "Card size", 40, 90, 1, 70, "%"), c("wheelSize", "Wheel size", 70, 160, 1, 105, "%"), c("anticipation", "Anticipation", 0, 40, 1, 20, "%"), c("overshoot", "Overshoot", 0, 30, 1, 10, "%"), c("hold", "Hold", 0, 60, 1, 33, "%"), c("offsetX", "X", -50, 50, 1, 0, "%"), c("offsetY", "Y", -50, 50, 1, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const a = u * TAU * p.speed + (i / n) * TAU;
        card.group.position.set(Math.sin(a) * p.radius, 0, Math.cos(a) * p.radius);
        card.group.rotation.set(0, a, 0);
        const front = Math.pow(clamp((Math.cos(a) + 1) / 2, 0, 1), 1.5);
        card.group.scale.setScalar(p.cardSize * lerp(0.74, 1.05, front));
        card.opacity = clamp(front * 1.6, 0.06, 1);
        card.shadowOpacity = front;
      }
      ctx.cam.elevation = p.tilt;
    },
  },
  {
    id: "cover-flow",
    name: "Cover Flow",
    category: "carousel",
    description: "The centre card faces you flat while neighbours angle and recede to both sides.",
    media: true, slots: 10, minSlots: 5, maxSlots: 26,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("cardSize", "Card size", 30, 62, 1, 46, "%"), c("gap", "Gap", 0, 16, 0.5, 4, "%"), c("sideTilt", "Side tilt", 0, 70, 1, 40, "°"), c("flowAngle", "Flow angle", 0, 90, 1, 0, "°"), c("offsetX", "X", -50, 50, 1, 0, "%"), c("offsetY", "Y", -50, 50, 1, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const span = ctx.viewW * p.span;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const off = fract(u * p.cycles + i / n) - 0.5;
        const a = Math.abs(off);
        card.group.position.set(off * span, 0, -a * p.depth * 2.2);
        card.group.rotation.set(0, -Math.sign(off) * Math.min(1, a * 2.5) * p.angle * DEG, 0);
        card.group.scale.setScalar(p.cardSize * (1 - a * 0.4));
        const env = smooth(clamp((0.5 - a) / 0.12, 0, 1));
        card.opacity = env * (1 - a * 0.35);
        card.shadowOpacity = env * (1 - a * 0.5);
      }
    },
  },
  {
    id: "carousel-flow",
    name: "Carousel Flow",
    category: "carousel",
    description: "Cards stream across the frame, rising toward the lens and growing as they pass the focus point.",
    media: true, slots: 10, minSlots: 5, maxSlots: 28,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("cardSize", "Card size", 30, 62, 1, 46, "%"), c("gap", "Gap", 0, 16, 0.5, 4, "%"), c("sideTilt", "Side tilt", 0, 70, 1, 40, "°"), c("offsetX", "X", -50, 50, 1, 0, "%"), c("offsetY", "Y", -50, 50, 1, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const span = ctx.viewW * 1.28;
      const sigma = ctx.viewW * p.sigma;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const x = (fract(i / n + u * p.speed) - 0.5) * span;
        const f = Math.exp(-(x * x) / (2 * sigma * sigma));
        card.group.position.set(x, 0, f * p.push);
        card.group.rotation.set(0, -clamp(x / (span * 0.5), -1, 1) * 0.55 * (1 - f * 0.7), 0);
        card.group.scale.setScalar(p.cardSize * (0.72 + 0.42 * f));
        const env = smooth(clamp((span * 0.5 - Math.abs(x)) / (span * 0.07), 0, 1));
        card.opacity = env * lerp(0.55, 1, f);
        card.shadowOpacity = env * lerp(0.4, 1, f);
      }
    },
  },
  {
    id: "diagonal-carousel",
    name: "Diagonal Carousel",
    category: "carousel",
    description: "A carousel that travels along a diagonal track, enlarging cards as they cross the middle.",
    media: true, slots: 10, minSlots: 5, maxSlots: 28,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("sideScale", "Side card scale", 0.6, 1, 0.01, 0.82), c("gap", "Gap", 1, 15, 0.5, 5, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const th = p.angle * DEG;
      const len = Math.hypot(ctx.viewW, ctx.viewH) * 0.72;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const t = fract(i / n + u * p.speed) - 0.5;
        const f = Math.exp(-(t * 4.2) * (t * 4.2));
        const d = t * len;
        card.group.position.set(Math.cos(th) * d, Math.sin(th) * d, f * p.depth);
        card.group.rotation.set(0, -Math.sin(th) * (1 - f) * 0.6, th * 0.55);
        card.group.scale.setScalar(p.cardSize * (0.72 + 0.42 * f));
        const env = smooth(clamp((0.5 - Math.abs(t)) / 0.06, 0, 1));
        card.opacity = env * lerp(0.5, 1, f);
        card.shadowOpacity = env * lerp(0.4, 1, f);
      }
    },
  },
  {
    id: "focus-slider",
    name: "Focus Slider",
    category: "carousel",
    description: "A snapping slider: the focused card sits large in front while the next one slides in.",
    media: true, slots: 8, minSlots: 4, maxSlots: 22,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("stagger", "Stagger", 0, 100, 1, 40, "%"), c("cardSize", "Card size", 20, 70, 1, 40, "%"), c("overlap", "Overlap", 0, 85, 1, 55, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const q = u * p.cycles * n;
      const idx = Math.floor(q);
      const f = fract(q);
      const slide = easeInOut(clamp((f - p.hold) / (1 - p.hold), 0, 1));
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        let d = i - (idx % n);
        d = ((d + n / 2) % n + n) % n - n / 2;
        const s = d - slide;
        const focus = Math.exp(-s * s * 1.9);
        const unit = Math.min(ctx.viewW / 9.5, 1) * p.cardSize;
        card.group.position.set(s * p.spacing * 1.9 * unit, 0, focus * p.depth);
        card.group.rotation.set(0, -clamp(s, -1.2, 1.2) * 0.42, 0);
        card.group.scale.setScalar(p.cardSize * (0.56 + 0.54 * focus));
        const vis = 1 - smooth(clamp((Math.abs(s) - 1.4) / 1.6, 0, 1));
        card.opacity = vis * (0.55 + 0.45 * focus);
        card.shadowOpacity = vis * (0.4 + 0.6 * focus);
      }
    },
  },
  {
    id: "mosaic-marquee",
    name: "Mosaic Marquee",
    category: "carousel",
    description: "Horizontal masonry belt of mixed-size cards scrolling past.",
    media: true, slots: 10, minSlots: 4, maxSlots: 20,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("cardSize", "Card size", 40, 100, 2, 82, "%"), c("centerScale", "Center scale", 120, 260, 5, 200, "%"), c("offset", "Zigzag offset", 0, 90, 5, 55, "%"), c("gap", "Gap", 1, 20, 0.5, 6, "%"), c("glide", "Slide portion", 30, 95, 5, 80, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const st = stage(ctx, 6);
      const gap = st.unit * (p.gap / 100);
      const bigH = Math.min(st.content.h, st.unit * (p.size / 100));
      const smallH = Math.max(1, (bigH - gap) / 2);
      const bigW = bigH;
      const smallW = smallH;
      const bandTop = st.content.y + (st.content.h - bigH) / 2;
      const bottomTop = bandTop + bigH - smallH;
      const variants: Record<number, string[]> = {
        1: ["big", "pair", "big", "top", "pair", "bot", "big", "pair", "big", "bot"],
        2: ["pair", "big", "top", "big", "pair", "bot", "big", "top", "pair", "big"],
        3: ["big", "top", "pair", "big", "bot", "pair", "top", "big", "pair", "big"],
      };
      const pat = variants[clamp(Math.round(p.variant), 1, 3)] ?? variants[1];
      const items: { kind: string; x: number; w: number; cells: number[] }[] = [];
      let used = 0;
      let px = 0;
      for (let w = 0; used < n; w++) {
        let kind = pat[w % pat.length];
        if (kind === "pair" && n - used < 2) kind = "top";
        if (kind === "pair") {
          items.push({ kind, x: px, w: smallW, cells: [used, used + 1] });
          used += 2;
        } else {
          items.push({ kind, x: px, w: kind === "big" ? bigW : smallW, cells: [used] });
          used += 1;
        }
        px += items[items.length - 1].w + gap;
      }
      const period = px;
      const offset = u * p.speed * period;
      const centerX = st.content.x + st.content.w / 2;
      const placed = new Array<number>(n).fill(0);
      for (const it of items) {
        let x = st.content.x + it.x - offset;
        x += Math.round((centerX - (x + it.w / 2)) / period) * period;
        if (x > st.W || x + it.w < 0) continue;
        for (let ci = 0; ci < it.cells.length; ci++) {
          const idx = it.cells[ci];
          const card = cards[idx];
          if (!card) continue;
          placed[idx] = 1;
          const cw = it.kind === "big" ? bigW : smallW;
          const ch = it.kind === "big" ? bigH : smallH;
          const isBottom = it.kind === "bot" || (it.kind === "pair" && ci === 1);
          const top = isBottom ? bottomTop : bandTop;
          placeFlat(card, ctx, x + cw / 2, top + ch / 2, cw, ch, 0, 0.001 * idx, 1);
          card.visible = true;
        }
      }
      for (let i = 0; i < n; i++) {
        if (!placed[i]) {
          cards[i].visible = false;
          cards[i].opacity = 0;
        }
      }
    },
  },
  {
    id: "cover-flow-vertical",
    name: "Cover Flow Vertical",
    category: "carousel",
    description: "A vertical cover flow: the centre card faces you flat while cards above and below angle and recede.",
    media: true, slots: 10, minSlots: 5, maxSlots: 26,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("size", "Card height", 30, 80, 1, 55, "%"), c("gap", "Gap", 0.5, 8, 0.5, 3, "%"), c("offsetX", "X", -50, 50, 1, 0, "%"), c("offsetY", "Y", -50, 50, 1, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const span = ctx.viewH * p.span;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const off = fract(u * p.cycles + i / n) - 0.5;
        const a = Math.abs(off);
        card.group.position.set(0, off * span, -a * p.depth * 2.2);
        card.group.rotation.set(Math.sign(off) * Math.min(1, a * 2.5) * p.angle * DEG, 0, 0);
        card.group.scale.setScalar(p.cardSize * (1 - a * 0.4));
        const env = smooth(clamp((0.5 - a) / 0.12, 0, 1));
        card.opacity = env * (1 - a * 0.35);
        card.shadowOpacity = env * (1 - a * 0.5);
      }
    },
  },
  {
    id: "hero-reel",
    name: "Hero Reel",
    category: "carousel",
    description: "One large hero card holds the front while a reel of cards slides past behind it and hands on the hero role.",
    media: true, slots: 8, minSlots: 4, maxSlots: 22,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("lift", "Active lift", 0, 4, 0.1, 1.8), c("activeScale", "Active scale", 100, 120, 1, 108, "%"), c("gap", "Card spacing", 0, 6, 0.5, 2), c("heroOpacity", "Hero opacity", 0, 100, 5, 55, "%"), c("kenBurns", "Ken Burns", 0, 100, 5, 60, "%"), c("hold", "Hold", 20, 80, 5, 55, "%"), c("rows", "Rows", 1, 8, 1, 4), c("columns", "Columns", 1, 8, 1, 4), c("slats", "Slats", 2, 20, 1, 8), c("stagger", "Stagger", 0, 100, 5, 60, "%"), c("speedVariation", "Speed Variation", 0, 100, 5, 0, "%")],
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
        const pos = d - slide;
        const side = clamp(pos, -1, 1);
        const hero = Math.exp(-pos * pos * 3.2);
        const env = 1 - smooth(clamp((Math.abs(pos) - 0.62) / 0.38, 0, 1));
        card.group.position.set(side * ctx.viewW * 0.34 * (1 - hero), Math.sin(side * Math.PI * 0.5) * 0.08, hero * p.depth * 0.8 - Math.abs(side) * 0.7);
        card.group.rotation.set(0, -side * 0.5 * (1 - hero), 0);
        card.group.scale.setScalar(p.cardSize * (0.6 + 0.5 * hero));
        card.opacity = env;
        card.shadowOpacity = env * (0.4 + 0.6 * hero);
        card.visible = env > 0.001;
      }
    },
  },
];
