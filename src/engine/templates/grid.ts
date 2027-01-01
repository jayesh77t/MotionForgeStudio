import type { TemplateControl, TemplateContext, TemplateDef } from "./types";
import { DEG, TAU, clamp, easeInOut, easeOut, fract, lerp, mod, placeFlat, smooth, stage } from "./helpers";

const c = (key: string, label: string, min: number, max: number, step: number, def: number, unit?: string): TemplateControl => ({
  key, label, min, max, step, default: def, unit,
});

interface GridInfo {
  cols: number;
  rows: number;
  s: number;
  cellW: number;
  cellH: number;
  count: number;
}

function gridInfo(ctx: TemplateContext, colsParam: number, sizeParam: number, gap = 0.14): GridInfo {
  const count = ctx.cards.length;
  const cols = clamp(Math.round(colsParam), 1, count);
  const rows = Math.ceil(count / cols);
  const availW = ctx.viewW * 0.86;
  const availH = ctx.viewH * 0.84;
  const sx = availW / cols / (1.6 + gap);
  const sy = availH / rows / (1.0 + gap);
  const s = Math.min(sx, sy) * sizeParam;
  return { cols, rows, s, cellW: (1.6 + gap) * s, cellH: (1.0 + gap) * s, count };
}

/** Column/row for index i, centred per row. */
function cellXY(g: GridInfo, i: number): { col: number; row: number; x: number; y: number } {
  const col = i % g.cols;
  const row = Math.floor(i / g.cols);
  const rowCount = Math.min(g.cols, g.count - row * g.cols);
  return {
    col,
    row,
    x: (col - (rowCount - 1) / 2) * g.cellW,
    y: ((g.rows - 1) / 2 - row) * g.cellH,
  };
}

export const gridTemplates: TemplateDef[] = [
  {
    id: "grid-reveal",
    name: "Grid Reveal",
    category: "grid",
    description: "Cards appear one by one from a chosen direction with a 3D turn, hold, then clear.",
    media: true, slots: 12, minSlots: 4, maxSlots: 36,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("gap", "Gap", 0, 10, 0.5, 3, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const g = gridInfo(ctx, p.columns, p.cardSize);
      const th = p.angle * DEG;
      const diag = g.cols + g.rows - 2 || 1;
      for (let i = 0; i < g.count; i++) {
        const card = cards[i];
        const { col, row, x, y } = cellXY(g, i);
        const key = ((col * Math.cos(th) + row * Math.sin(th)) / diag + 1) / 1;
        const k = clamp(((col * Math.cos(th) + row * Math.sin(th)) / diag) * 0.75 + 0.125, 0, 1);
        const ph = fract(u * p.cycles - k * p.stagger);
        const reveal = easeOut(clamp(ph / 0.28, 0, 1));
        const exit = easeInOut(clamp((ph - 0.84) / 0.16, 0, 1));
        const v = reveal * (1 - exit);
        card.group.position.set(x, y, v * 0.3 - (1 - reveal) * 1.2);
        card.group.rotation.set(0, (1 - reveal) * 1.15 - exit * 0.6, 0);
        card.group.scale.setScalar(g.s * Math.max(0.0001, v));
        card.opacity = clamp(reveal * 1.2, 0, 1) * (1 - exit);
        card.shadowOpacity = v;
        card.visible = v > 0.001;
        void key;
      }
    },
  },
  {
    id: "spotlight-zoom",
    name: "Spotlight Zoom",
    category: "grid",
    description: "The camera glides across a grid and pushes in on each card in turn like a spotlight.",
    media: true, slots: 9, minSlots: 4, maxSlots: 25,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("gap", "Gap", 0, 10, 0.5, 3, "%"), c("dimming", "Background dim", 0, 80, 5, 45, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const g = gridInfo(ctx, p.columns, p.cardSize, 0.3);
      const n = g.count;
      const q = u * n;
      const idx = Math.floor(q) % n;
      const f = fract(q);
      // Serpentine order: the camera moves to a neighbour card, never across the whole grid.
      const order: number[] = [];
      for (let row = 0; row < g.rows; row++) {
        for (let col = 0; col < g.cols; col++) {
          const i = row * g.cols + (row % 2 === 0 ? col : g.cols - 1 - col);
          if (i < n) order.push(i);
        }
      }
      const cur = cellXY(g, order[idx]);
      const next = cellXY(g, order[(idx + 1) % n]);
      // One step: zoom in, hold, zoom out, then glide to the next card at the wide view.
      const free = 1 - p.hold;
      const zin = free * 0.5;
      const zout = free * 0.25;
      const pan = free * 0.25;
      let z = 1;
      let k = 0;
      if (f < zin) {
        z = smooth(f / zin);
      } else if (f < 1 - zout - pan) {
        z = 1;
      } else if (f < 1 - pan) {
        z = 1 - smooth((f - (1 - zout - pan)) / zout);
      } else {
        z = 0;
        k = smooth((f - (1 - pan)) / pan);
      }
      ctx.cam.targetX = lerp(cur.x, next.x, k);
      ctx.cam.targetY = lerp(cur.y, next.y, k);
      ctx.cam.distance = 1 - p.zoom * z * 0.55;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const { x, y } = cellXY(g, i);
        const active = i === order[idx];
        card.group.position.set(x, y, active ? z * 0.45 : 0);
        card.group.rotation.set(0, 0, 0);
        card.group.scale.setScalar(g.s * (active ? 1 + z * 0.08 : 1));
        card.opacity = active ? 1 : lerp(0.55, 0.28, z);
        card.shadowOpacity = active ? 1 : 0.5;
      }
    },
  },
  {
    id: "flip-grid",
    name: "Flip Grid",
    category: "grid",
    description: "A flat grid where every card flips around its vertical axis in a diagonal wave.",
    media: true, slots: 12, minSlots: 4, maxSlots: 36,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("gap", "Gap", 0, 10, 0.5, 3, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const g = gridInfo(ctx, p.columns, p.cardSize, 0.2);
      for (let i = 0; i < g.count; i++) {
        const card = cards[i];
        const { col, row, x, y } = cellXY(g, i);
        const ph = u * TAU * p.speed - (col + row) * p.wave;
        const a = Math.sin(ph) * p.flip * DEG;
        card.group.position.set(x, y, Math.abs(Math.sin(a)) * 0.35);
        card.group.rotation.set(0, a, Math.sin(ph) * 0.04);
        card.group.scale.setScalar(g.s);
        card.opacity = 0.68 + 0.32 * Math.abs(Math.cos(a));
        card.shadowOpacity = 0.6 + 0.4 * Math.abs(Math.cos(a));
      }
      ctx.cam.elevation = 5;
    },
  },
  {
    id: "pop-grid",
    name: "Pop Grid",
    category: "grid",
    description: "Cards pop forward from the centre of the grid in expanding ripples.",
    media: true, slots: 12, minSlots: 4, maxSlots: 36,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("gap", "Gap", 0, 10, 0.5, 3, "%"), c("visible", "Visible share", 30, 85, 1, 62, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const g = gridInfo(ctx, p.columns, p.cardSize, 0.16);
      for (let i = 0; i < g.count; i++) {
        const card = cards[i];
        const { col, row, x, y } = cellXY(g, i);
        const d = Math.hypot(col - (g.cols - 1) / 2, row - (g.rows - 1) / 2);
        const ph = u * TAU * p.speed - d * p.delay;
        const lift = Math.pow(0.5 + 0.5 * Math.sin(ph), 2.2);
        card.group.position.set(x, y + lift * 0.1, lift * p.pop * 1.8);
        card.group.rotation.set(0, 0, Math.sin(ph) * 0.06);
        card.group.scale.setScalar(g.s * (0.86 + lift * p.pop * 0.55));
        card.opacity = 1;
        card.shadowOpacity = 0.55 + lift * 0.6;
      }
      ctx.cam.elevation = 6;
    },
  },
  {
    id: "ticker-loop",
    name: "Ticker Loop",
    category: "grid",
    description: "Rows of cards slide past in alternating directions like a wall of news tickers.",
    media: true, slots: 20, minSlots: 6, maxSlots: 40,
    controls: [c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("zoom", "Zoom", 18, 70, 1, 45, "%"), c("angle", "Tilt", -15, 15, 1, -6, "°"), c("rowGap", "Row gap", 1, 10, 0.5, 4, "%"), c("pulseCount", "Pulses / loop", 1, 8, 1, 3), c("zoomPulseAmount", "Zoom pulse amount", 5, 60, 1, 25, "%"), c("stops", "Stops", 2, 12, 1, 5), c("waypointZoom", "Zoom amount", 1.2, 3, 0.1, 1.8), c("creepSpeed", "Creep speed", 0, 50, 1, 15, "%"), c("pause", "Pause", 0, 70, 1, 35, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const rows = clamp(Math.round(p.rows), 1, n);
      const counts: number[] = new Array(rows).fill(0);
      for (let i = 0; i < n; i++) counts[i % rows]++;
      const rowH = (ctx.viewH * 0.88) / rows;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const row = i % rows;
        const k = Math.floor(i / rows);
        const cnt = counts[row];
        const gapUnits = 1.6 + p.gap * 3.0;
        // Size cards so a full row covers the frame.
        const sByRow = rowH / 1.04;
        const sByWidth = cnt > 1 ? (ctx.viewW * 1.04) / (cnt * gapUnits - 1.6) : sByRow;
        const s = Math.min(sByRow, sByWidth) * p.cardSize;
        const step = gapUnits * s;
        // Even spacing over the whole loop length, so cards wrap outside the frame.
        const loopLen = Math.max(step * cnt, ctx.viewW + step * 1.6);
        const spacing = loopLen / cnt;
        const dir = row % 2 === 0 ? 1 : -1;
        // Whole card steps per loop: the scroll continues seamlessly when the loop restarts.
        const steps = Math.max(1, Math.round(p.speed * cnt));
        const x = ((((k * spacing + u * steps * spacing * dir) % loopLen) + loopLen) % loopLen) - loopLen / 2;
        const y = ((rows - 1) / 2 - row) * rowH;
        card.group.position.set(x, y, 0);
        card.group.scale.setScalar(s);
        card.opacity = 1;
        card.shadowOpacity = 1;
      }
    },
  },
  {
    id: "ticker-tilt",
    name: "Ticker Tilt",
    category: "grid",
    description: "Ticker rows scroll on a plane tilted into depth, so the top rows recede behind the bottom.",
    media: true, slots: 12, minSlots: 6, maxSlots: 36,
    controls: [c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("zoom", "Zoom", 15, 60, 1, 32, "%"), c("tilt", "Tilt", -55, 55, 1, 30, "°"), c("perspective", "Perspective", 0, 100, 5, 60, "%"), c("rowGap", "Row gap", 1, 10, 0.5, 4, "%"), c("staggerDelay", "Row delay", 2, 20, 1, 8, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const rows = clamp(Math.round(p.rows), 1, n);
      const counts: number[] = new Array(rows).fill(0);
      for (let i = 0; i < n; i++) counts[i % rows]++;
      const T = p.tilt * DEG;
      const rowSpacing = 1.34;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const row = i % rows;
        const k = Math.floor(i / rows);
        const cnt = counts[row];
        const s = p.cardSize * Math.min(0.78, (ctx.viewW * 1.15) / Math.max(3, cnt * 1.5) / 1.6 + 0.25);
        const step = (1.6 + p.gap * 2.6) * s;
        const total = step * cnt;
        const dir = row % 2 === 0 ? 1 : -1;
        const run = (((k * step + u * total * p.speed * dir) % total) + total) % total - total / 2 + step / 2;
        const yRow = ((rows - 1) / 2 - row) * rowSpacing;
        const x = run;
        const y = yRow * Math.cos(T) * 0.9;
        const z = -yRow * Math.sin(T) * 1.5 - 0.5;
        const env = smooth(clamp((ctx.viewW * 0.68 - Math.abs(run)) / (step * 0.55), 0, 1));
        card.group.position.set(x, y, z);
        card.group.rotation.set(T * 0.35, 0, 0);
        card.group.scale.setScalar(s);
        card.opacity = env;
        card.shadowOpacity = env;
      }
      ctx.cam.elevation = 14;
      ctx.cam.distance = 1.06;
    },
  },
  {
    id: "column-drift",
    name: "Column Drift",
    category: "grid",
    description: "Three card columns drifting in counter-flow.",
    media: true, slots: 12, minSlots: 9, maxSlots: 18,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("gap", "Gap", 1, 8, 0.5, 3, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const cols = 3;
      const st = stage(ctx, 6);
      const gap = st.unit * (p.gap / 100);
      const colW = (st.content.w - gap * (cols - 1)) / cols;
      const cardH = colW;
      const rows = Math.max(1, Math.round(n / cols));
      const pitchY = cardH + gap;
      const strip = rows * pitchY;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const col = i % cols;
        const row = Math.floor(i / cols);
        const dir = col === 1 ? -1 : 1;
        const w = mod(row * pitchY + u * p.speed * strip * dir, strip);
        let top = st.content.y + w - strip * Math.ceil((w + st.content.h) / strip);
        if (top + cardH < st.content.y) top += strip;
        if (top > st.content.y + st.content.h) {
          card.visible = false;
          card.opacity = 0;
          continue;
        }
        const x = st.content.x + col * (colW + gap) + colW / 2;
        placeFlat(card, ctx, x, top + cardH / 2, colW, cardH, 0, 0, 1);
        card.visible = true;
      }
    },
  },
  {
    id: "feed-scroll",
    name: "Feed Scroll",
    category: "grid",
    description: "A single vertical column scrolls upward like a social feed; the card at the centre is in focus.",
    media: true, slots: 8, minSlots: 4, maxSlots: 24,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("cardSize", "Card size", 30, 80, 1, 52, "%"), c("spacing", "Spacing", 40, 140, 1, 70, "%"), c("lanes", "Lane spread", 0, 100, 1, 100, "%"), c("move", "Flick length", 20, 100, 5, 55, "%"), c("fade", "Fade in", 10, 100, 5, 50, "%"), c("stagger", "Stagger", 0, 100, 5, 0, "%"), c("offsetX", "X", -50, 50, 1, 0, "%"), c("offsetY", "Y", -50, 50, 1, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const span = ctx.viewH * 1.3;
      const sigma = ctx.viewH * p.focus;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const y = (fract(u * p.speed + i / n) - 0.5) * span;
        const f = Math.exp(-(y * y) / (2 * sigma * sigma));
        const env = smooth(clamp((span * 0.5 - Math.abs(y)) / (span * 0.07), 0, 1));
        card.group.position.set(0, -y, f * 1.1);
        card.group.rotation.set(0, 0, Math.sin(i) * 0.02);
        card.group.scale.setScalar(p.cardSize * (0.6 + 0.52 * f));
        card.opacity = env * lerp(0.45, 1, f);
        card.shadowOpacity = env * lerp(0.35, 1, f);
      }
    },
  },
];
