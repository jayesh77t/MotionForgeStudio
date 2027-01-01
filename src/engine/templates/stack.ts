import type { TemplateControl, TemplateContext, TemplateDef } from "./types";
import { TAU, clamp, easeIn, easeInExpo, easeInOut, easeOut, easeOutBack, fitRect, fract, lerp, placeFlat, ramp, rand, scaleRect, smooth, springOut, srand, stage } from "./helpers";

const c = (key: string, label: string, min: number, max: number, step: number, def: number, unit?: string): TemplateControl => ({
  key, label, min, max, step, default: def, unit,
});

function grid(ctx: TemplateContext, colsParam: number, sizeParam: number, gap = 0.24) {
  const count = ctx.cards.length;
  const cols = clamp(Math.round(colsParam), 1, count);
  const rows = Math.ceil(count / cols);
  const sx = (ctx.viewW * 0.84) / cols / (1.6 + gap);
  const sy = (ctx.viewH * 0.8) / rows / (1.0 + gap);
  const s = Math.min(sx, sy) * sizeParam;
  return { cols, rows, s, cellW: (1.6 + gap) * s, cellH: (1.0 + gap) * s, count };
}

export const stackTemplates: TemplateDef[] = [
  {
    id: "stack-slide",
    name: "Stack Slide",
    category: "stack",
    description: "Cards leave a tidy stack one after another, sliding off to the right with a turn.",
    media: true, slots: 8, minSlots: 4, maxSlots: 22,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("inset", "Card inset", 0, 15, 0.5, 4, "%"), c("depthScale", "Depth scale", 0.85, 1, 0.01, 0.95), c("offsetX", "X", -50, 50, 1, 0, "%"), c("offsetY", "Y", -50, 50, 1, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const ph = fract(u * p.cycles + i / n + 0.001);
        const slide = easeInOut(clamp(ph / 0.36, 0, 1));
        const bx = (i - (n - 1) / 2) * 0.05;
        const by = ((n - 1) / 2 - i) * 0.045;
        const bz = -i * 0.06;
        const env = smooth(clamp((1 - ph) / 0.1, 0, 1));
        card.group.position.set(bx + slide * ctx.viewW * 0.44 * p.distance, by + slide * 0.35, bz + slide * 1.35);
        card.group.rotation.set(0, -slide * 0.55 * p.turn, -slide * 0.34 * p.turn);
        card.group.scale.setScalar(p.cardSize);
        card.opacity = env * (1 - smooth(clamp((slide - 0.62) / 0.38, 0, 1)));
        card.shadowOpacity = env;
        card.visible = card.opacity > 0.001;
      }
      ctx.cam.elevation = 5;
    },
  },
  {
    id: "cascade-drop",
    name: "Cascade Drop",
    category: "stack",
    description: "Cards tumble into a loose stack, then sweep away.",
    media: true, slots: 4, minSlots: 2, maxSlots: 8,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("rotation", "Rotation", 0, 200, 5, 100, "%"), c("cardSize", "Card size", 50, 95, 1, 78, "%"), c("offsetX", "X", -50, 50, 1, 0, "%"), c("offsetY", "Y", -50, 50, 1, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const st = stage(ctx, 6);
      const r = scaleRect(st.content, p.cardSize / 100);
      const d = fitRect(r, 1);
      const f = Math.max(2, n);
      const rotAmp = p.rotation / 100;
      const tilts = [-3, 2, -1.5, 2.5];
      const enterT = ramp(u, 0, 0.62);
      const sweep = easeInExpo(ramp(u, 0.82, 1)) * (st.H + d.h);
      const span = 1 / (f - (f - 1) * 0.35);
      const lead = span * (1 - 0.35);
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const g = ramp(enterT, i * lead, i * lead + span);
        const settle = g <= 0 ? 0 : springOut(g);
        if (settle <= 0.0001) {
          card.visible = false;
          card.opacity = 0;
          continue;
        }
        const w = (tilts[i % tilts.length] * rotAmp * Math.PI) / 180;
        const y = lerp(-(d.h + d.y + st.unit * 5), d.y, settle) + sweep;
        const ang = lerp(w * 2.5, w, Math.min(1, settle));
        const off = (i % 2 === 0 ? -1 : 1) * st.unit * 1.4 * i * 0.4;
        placeFlat(card, ctx, d.x + d.w / 2 + off, y + d.h / 2, d.w, d.h, ang, i * 0.02, 1);
        card.shadowOpacity = 1;
        card.visible = true;
      }
    },
  },
  {
    id: "cascade-deck",
    name: "Cascade Deck",
    category: "stack",
    description: "A held deck fans out into a downward cascade and gathers back into a single pile.",
    media: true, slots: 8, minSlots: 4, maxSlots: 22,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("cardSize", "Card size", 45, 100, 1, 80, "%"), c("overlap", "Overlap", 40, 85, 1, 70, "%"), c("offsetX", "X", -50, 50, 1, 0, "%"), c("offsetY", "Y", -50, 50, 1, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const fan = easeInOut(0.5 - 0.5 * Math.cos(u * TAU * p.cycles));
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const t = n === 1 ? 0.5 : i / (n - 1);
        const a = (t - 0.5) * p.spread * (0.25 + 0.75 * fan) * (Math.PI / 180);
        const R = p.radius * (0.35 + 0.65 * fan);
        card.group.position.set(Math.sin(a) * R, R - Math.cos(a) * R - p.radius * 0.28, (1 - fan) * i * 0.04 + Math.sin(t * Math.PI) * 0.2);
        card.group.rotation.set(0, Math.sin(a) * 0.25, -a);
        card.group.scale.setScalar(p.cardSize);
        card.opacity = 1;
      }
      ctx.cam.elevation = 6;
    },
  },
  {
    id: "image-trail",
    name: "Image Trail",
    category: "stack",
    description: "Cards follow a lead card along a looping path, leaving a fading trail behind it.",
    media: true, slots: 12, minSlots: 5, maxSlots: 30,
    controls: [c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 0, "%"), c("cardSize", "Card size", 10, 32, 0.5, 19, "%"), c("trailLength", "Trail length", 8, 24, 1, 18), c("popFrom", "Pop from", 0, 80, 5, 50, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const trailCount = Math.max(2, Math.round(n * p.trail));
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        if (i >= trailCount) {
          card.visible = false;
          continue;
        }
        const t = u - i * p.spacing;
        const x = Math.sin(t * TAU) * ctx.viewW * 0.36 * p.ampX;
        const y = Math.sin(t * TAU * 2) * ctx.viewH * 0.22 * p.ampY;
        const dx = Math.cos(t * TAU) * ctx.viewW * 0.36 * p.ampX;
        const dy = Math.cos(t * TAU * 2) * ctx.viewH * 0.22 * p.ampY * 2;
        const fade = Math.pow(1 - i / trailCount, 1.35);
        // Smooth direction signal: no jump when the path reaches its left and right ends.
        const mag = Math.abs(dx) + Math.abs(dy) + 1e-6;
        const turn = dy / mag;
        const lean = dx / mag;
        const w = 0.4 + 0.6 * fade;
        card.group.position.set(x, y, -i * 0.08 + 0.5);
        card.group.rotation.set(0, -lean * 0.3 * w, turn * 0.5 * w);
        card.group.scale.setScalar(p.cardSize * (0.52 + 0.5 * fade));
        card.opacity = clamp(fade * 1.5 + 0.05, 0, 1);
        card.shadowOpacity = fade;
        card.visible = fade > 0.01;
      }
    },
  },
  {
    id: "poster-burst",
    name: "Poster Burst",
    category: "stack",
    description: "Cards burst out of a single point to spread positions, tumbling as they fly, then return.",
    media: true, slots: 12, minSlots: 5, maxSlots: 30,
    controls: [c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("overlap", "Stagger overlap", 20, 100, 5, 60, "%"), c("groupSize", "Volley group", 2, 10, 1, 3), c("hold", "Hold time", 0, 60, 5, 30, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const B = easeInOut(0.5 - 0.5 * Math.cos(u * TAU * p.cycles));
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const ring = Math.floor(Math.sqrt(i)) / Math.sqrt(n);
        const ang = i * 2.399963 + rand(i, 2) * 0.3;
        const rx = Math.cos(ang) * (0.3 + 0.7 * ring) * ctx.viewW * 0.4 * p.distance;
        const ry = Math.sin(ang) * (0.3 + 0.7 * ring) * ctx.viewH * 0.4 * p.distance;
        const scatter = 0.82 + rand(i, 5) * 0.3;
        card.group.position.set(rx * B * scatter, ry * B * scatter, B * (0.4 + rand(i, 6) * 0.9) - 0.3);
        card.group.rotation.set(B * srand(i, 7) * 0.5, B * srand(i, 8) * 0.8, srand(i, 1) * p.spin * (0.35 + B * 0.75));
        card.group.scale.setScalar(p.cardSize * (0.45 + 0.55 * B));
        card.opacity = 0.35 + 0.65 * B;
        card.shadowOpacity = B;
      }
      ctx.cam.elevation = 4;
    },
  },
  {
    id: "card-toss",
    name: "Card Toss",
    category: "stack",
    description: "Cards are tossed from a pile in the corner, arc through the air, and land in a neat grid.",
    media: true, slots: 10, minSlots: 4, maxSlots: 24,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("cardSize", "Card size", 14, 45, 1, 26, "%"), c("sizeVar", "Size variation", 0, 50, 5, 20, "%"), c("throwHeight", "Throw height", 40, 95, 5, 75, "%"), c("spread", "Horizontal spread", 0, 100, 5, 70, "%"), c("spin", "Spin", 0, 45, 1, 12, "°"), c("offsetX", "X", -50, 50, 1, 0, "%"), c("offsetY", "Y", -50, 50, 1, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const g = grid(ctx, p.columns, p.cardSize, 0.3);
      const pileX = -ctx.viewW * 0.44;
      const pileY = -ctx.viewH * 0.42;
      for (let i = 0; i < g.count; i++) {
        const card = cards[i];
        const col = i % g.cols;
        const row = Math.floor(i / g.cols);
        const rowCount = Math.min(g.cols, g.count - row * g.cols);
        const tx = (col - (rowCount - 1) / 2) * g.cellW + ctx.viewW * 0.04;
        const ty = ((g.rows - 1) / 2 - row) * g.cellH + 0.1;
        const delay = (i / g.count) * 0.5;
        const ph = fract(u * p.cycles - delay);
        const fly = clamp(ph / 0.2, 0, 1);
        const e = easeOut(fly);
        const out = clamp((ph - 0.88) / 0.12, 0, 1);
        const x = lerp(pileX, tx, e);
        const y = lerp(pileY, ty, e) + Math.sin(fly * Math.PI) * ctx.viewH * 0.42 * p.arc;
        card.group.position.set(x, y - easeIn(out) * 0.4, e * 0.4 + Math.sin(fly * Math.PI) * 0.8);
        card.group.rotation.set(0, (1 - e) * (srand(i, 2) * 1.2 + 0.6), (1 - e) * srand(i, 1) * 2.2 + Math.sin(fly * Math.PI) * srand(i, 5) * 0.7);
        card.group.scale.setScalar(g.s * (0.75 + 0.25 * e));
        card.opacity = clamp(ph * 20, 0, 1) * (1 - out);
        card.shadowOpacity = clamp(e * 0.7 + Math.sin(fly * Math.PI) * 0.6, 0, 1) * (1 - out);
        card.visible = card.opacity > 0.001;
      }
    },
  },
  {
    id: "position-dance",
    name: "Position Dance",
    category: "stack",
    description: "Cards in a grid swap places with their mirror partner in a rhythmic, arcing dance.",
    media: true, slots: 12, minSlots: 4, maxSlots: 30,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 4, "%"), c("cardSize", "Card size", 16, 42, 1, 28, "%"), c("spacing", "Spacing", -20, 20, 1, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const g = grid(ctx, p.columns, p.cardSize, 0.26);
      for (let i = 0; i < g.count; i++) {
        const card = cards[i];
        const col = i % g.cols;
        const row = Math.floor(i / g.cols);
        const rowCount = Math.min(g.cols, g.count - row * g.cols);
        const homeX = (col - (rowCount - 1) / 2) * g.cellW;
        const homeY = ((g.rows - 1) / 2 - row) * g.cellH;
        const partnerCol = rowCount - 1 - col;
        const mid = (rowCount - 1) / 2;
        const dist = Math.abs(col - mid);
        const pairPhase = row * 0.45 - Math.abs(mid - col) * 0.32;
        const sw = 0.5 - 0.5 * Math.cos((u * p.speed + pairPhase / (TAU * 1.0)) * TAU);
        const partnerX = (partnerCol - (rowCount - 1) / 2) * g.cellW;
        const dir = Math.sign(homeX - partnerX) || (col < mid ? -1 : 1);
        const x = lerp(homeX, partnerX, sw);
        const arc = Math.sin(sw * Math.PI);
        const y = homeY + arc * p.lift * 0.6;
        card.group.position.set(x, y, arc * p.lift * 1.3);
        card.group.rotation.set(arc * 0.12 * dir, arc * 0.3 * dir, (sw - 0.5) * 0.32 * dir);
        card.group.scale.setScalar(g.s * (0.9 + arc * 0.18));
        card.opacity = 1;
        card.shadowOpacity = 0.7 + arc * 0.6;
        void dist;
      }
    },
  },
];
