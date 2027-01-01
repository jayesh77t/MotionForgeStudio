import type { TemplateControl, TemplateDef } from "./types";
import { DEG, TAU, bezierEase, clamp, easeInOut, easeOutBack, easeOutElastic, fitRect, fract, lerp, mod, placeFlat, ramp, rand, sequencePhase, smooth, srand, stage } from "./helpers";

const c = (key: string, label: string, min: number, max: number, step: number, def: number, unit?: string): TemplateControl => ({
  key, label, min, max, step, default: def, unit,
});

export const multisceneTemplates: TemplateDef[] = [
  {
    id: "flyby-rolodex",
    name: "Flyby Rolodex",
    category: "multiscene",
    description: "A rolodex drum flips cards over the top while the camera glides sideways.",
    media: true, slots: 10, minSlots: 5, maxSlots: 24,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("pulse", "Pulse strength", 10, 90, 5, 60, "%"), c("columns", "Cards per turn", 8, 20, 1, 12), c("perspective", "Perspective", 0, 40, 2, 20, "%"), c("turns", "Spiral turns", 1, 6, 0.25, 3.75), c("spiralSize", "Spiral size", 35, 90, 1, 62, "%"), c("taper", "Taper", -90, 90, 5, 0, "%"), c("cardSize", "Card size", 12, 36, 1, 33, "%"), c("gap", "Card gap", 0, 50, 2, 28, "%"), c("tilt", "Ring tilt", -45, 45, 1, 0, "°"), c("backFade", "Back fade", 10, 95, 5, 55, "%"), c("scalePulse", "Scale pulse", 0, 60, 5, 0, "%"), c("wallSize", "Wall size", 25, 80, 1, 55, "%"), c("wallGap", "Wall gap", 0, 8, 0.5, 2.5, "%"), c("stops", "Zoom stops", 1, 5, 1, 3), c("focusSize", "Zoomed card", 40, 95, 5, 80, "%"), c("totemSize", "Card size", 22, 50, 1, 34, "%"), c("totemGap", "Gap", 1, 8, 0.5, 2.5, "%"), c("totemCurve", "3D curve (out / in)", -100, 100, 5, 70, "%"), c("offsetX", "X", -50, 50, 1, 0, "%"), c("offsetY", "Y", -50, 50, 1, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const a0 = -u * TAU * p.speed;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const a = a0 + (i / n) * TAU;
        card.group.position.set(0, Math.sin(a) * p.radius, Math.cos(a) * p.radius);
        card.group.rotation.set(-a, 0, 0);
        card.opacity = 1;
      }
      ctx.cam.azimuth = Math.sin(u * TAU) * 22 * p.flyby + 8 * p.flyby;
      ctx.cam.targetX = Math.sin(u * TAU) * 0.8 * p.flyby;
      ctx.cam.elevation = 6;
    },
  },
  {
    id: "bloom-belt",
    name: "Bloom Belt",
    category: "multiscene",
    description: "A belt of cards opens and closes like a flower, each petal delayed by one step.",
    media: true, slots: 12, minSlots: 6, maxSlots: 28,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("pulse", "Pulse strength", 10, 90, 5, 65, "%"), c("ringWidth", "Ring width", 30, 90, 1, 78, "%"), c("ringHeight", "Ring depth", 8, 60, 1, 44, "%"), c("ringTilt", "Ring tilt", -45, 45, 1, 42, "°"), c("spread", "Spread", 0, 100, 1, 100, "%"), c("cardSize", "Card size", 12, 34, 1, 22, "%"), c("perspective", "Perspective", 0, 100, 5, 55, "%"), c("backFade", "Back fade", 0, 90, 5, 45, "%"), c("stripSize", "Strip card size", 22, 48, 1, 32, "%"), c("gap", "Strip gap", 1, 8, 0.5, 2.5, "%"), c("tickerZoom", "Ticker zoom", 15, 60, 1, 32, "%"), c("tickerTilt", "Ticker tilt", -55, 55, 1, 30, "°"), c("tickerRowGap", "Ticker row gap", 1, 10, 0.5, 4, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const bloom = 0.5 + 0.5 * Math.sin(u * TAU * p.speed - i * p.delay * 2);
        const r = p.radius * (0.35 + 0.65 * bloom);
        const a = (i / n) * TAU + u * TAU * 0.12;
        card.group.position.set(Math.sin(a) * r, Math.cos(a) * r * 0.82, Math.sin(a * 3) * 0.3 - 1);
        card.group.rotation.set(0, 0, -a * 0.85);
        card.group.scale.setScalar(p.cardSize * (0.72 + 0.35 * bloom));
        card.opacity = 1;
      }
    },
  },
  {
    id: "lens-orbit",
    name: "Lens Orbit",
    category: "multiscene",
    description: "Cards circle in front of the lens on different paths, passing close and far.",
    media: true, slots: 10, minSlots: 5, maxSlots: 24,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("ringRadius", "Ring size", 40, 120, 1, 80, "%"), c("ringSize", "Ring card size", 10, 32, 1, 21, "%"), c("ringGap", "Ring card gap", -10, 15, 0.5, 0, "%"), c("stripSize", "Strip card size", 22, 48, 1, 32, "%"), c("gap", "Strip gap", 1, 8, 0.5, 2.5, "%"), c("ringTilt", "Ring tilt", -60, 60, 1, -28, "°"), c("backFade", "Back fade", 10, 95, 5, 70, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const dir = i % 2 === 0 ? 1 : -1;
        const a = u * TAU * p.speed * (1 + (i % 3) * 0.2) * dir + (i / n) * TAU;
        const rx = p.radius * lerp(0.55, 1, rand(i, 1));
        const z = Math.sin(a * 1.0 + i) * p.depth * 0.5;
        card.group.position.set(Math.cos(a) * rx, Math.sin(a) * rx * 0.52, z - 0.5);
        card.group.rotation.set(0, -Math.sin(a) * 0.4, Math.sin(a) * 0.12);
        const near = clamp((z / Math.max(0.1, p.depth) + 0.5), 0, 1);
        card.group.scale.setScalar(p.cardSize * lerp(0.72, 1.22, near));
        card.opacity = lerp(0.5, 1, near);
      }
      ctx.cam.distance = 1.05;
    },
  },
  {
    id: "stairway",
    name: "Stairway",
    category: "multiscene",
    description: "Cards climb a diagonal staircase through depth and wrap back to the bottom step.",
    media: true, slots: 10, minSlots: 5, maxSlots: 24,
    controls: [c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 1, "%"), c("globeSize", "Globe size", 40, 95, 1, 70, "%"), c("cardSize", "Card size", 10, 26, 1, 16, "%"), c("gap", "Gap", 0.5, 8, 0.25, 2.5, "%"), c("wallRows", "Wall rows", 3, 8, 0.5, 5), c("stops", "Zoom stops", 1, 5, 1, 3), c("focusSize", "Zoomed card", 20, 80, 5, 40, "%"), c("backFade", "Back fade", 0, 90, 5, 55, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const s = fract(u * p.steps + i / n);
        const x = lerp(-ctx.viewW * 0.5 * p.width, ctx.viewW * 0.5 * p.width, s);
        const y = lerp(-ctx.viewH * 0.5 * p.rise, ctx.viewH * 0.5 * p.rise, s) + srand(i, 2) * 0.12;
        const z = -s * 5.5 - (i % 3) * 0.12;
        card.group.position.set(x, y, z);
        card.group.rotation.set(0, -0.22 * Math.sin(s * Math.PI), srand(i, 3) * 0.05);
        card.group.scale.setScalar(p.cardSize * lerp(0.62, 1.05, s));
        const env = smooth(s / 0.1) * smooth((1 - s) / 0.1);
        card.opacity = env * lerp(0.65, 1, s);
        card.shadowOpacity = env;
      }
      ctx.cam.elevation = 9;
    },
  },
  {
    id: "grid-dive",
    name: "Grid Dive",
    category: "multiscene",
    description: "The camera dives through endless frames of cards, one grid of panels after another.",
    media: true, slots: 12, minSlots: 6, maxSlots: 36,
    controls: [c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("cardSize", "Card size", 50, 130, 5, 100, "%"), c("spread", "Spread", 50, 150, 5, 100, "%"), c("depth", "Depth", 50, 150, 5, 100, "%"), c("columnSize", "Column size", 20, 60, 1, 35, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const cols = Math.max(1, Math.round(p.columns));
      const rows = Math.max(1, Math.round(p.rows));
      const perFrame = cols * rows;
      const frames = Math.ceil(n / perFrame);
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const frame = Math.floor(i / perFrame);
        const local = i % perFrame;
        const col = local % cols;
        const row = Math.floor(local / cols);
        const ph = fract(u * p.speed + frame / frames);
        const z = -frames * p.depth + ph * frames * p.depth + 1.5;
        const sx = (ctx.viewW * 0.86) / cols / 1.6;
        const sy = (ctx.viewH * 0.8) / rows / 1.0;
        const s = Math.min(sx, sy) * 0.86 * p.cardSize * (0.5 + ph * 0.75);
        card.group.position.set((col - (cols - 1) / 2) * (1.6 * s + 0.25), ((rows - 1) / 2 - row) * (1.0 * s * 1.15 + 0.2), z);
        card.group.scale.setScalar(s);
        card.group.rotation.z = (1 - ph) * 0.06 * srand(i, 1);
        const env = smooth(ph / 0.08) * smooth((1 - ph) / 0.2);
        card.opacity = env;
        card.shadowOpacity = env;
      }
    },
  },
  {
    id: "pop-parade",
    name: "Pop Parade",
    category: "multiscene",
    description: "Cards march along a single line; whichever card reaches the centre pops forward.",
    media: true, slots: 8, minSlots: 4, maxSlots: 20,
    controls: [c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("cardSize", "Card size", 50, 150, 5, 100, "%"), c("spread", "Spread", 50, 150, 5, 100, "%"), c("focusSize", "Focus size", 50, 130, 5, 100, "%"), c("ringSize", "Ring size", 50, 150, 5, 100, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const span = ctx.viewW * 1.15;
      const spacing = span / Math.max(1, n);
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const x = (fract(i / n + u * p.steps * 1.0) - 0.5) * span;
        const d = Math.abs(x / Math.max(0.3, spacing));
        const lift = Math.exp(-d * d * 1.4) * p.pop;
        card.group.position.set(x, Math.sin((x / span) * Math.PI) * p.curve + lift * 0.5, lift * 1.8);
        card.group.rotation.set(0, 0, -x * 0.035);
        card.group.scale.setScalar(p.cardSize * (0.82 + lift * 0.5));
        const env = smooth(clamp((span / 2 - Math.abs(x)) / (spacing * 0.6), 0, 1));
        card.opacity = env;
        card.shadowOpacity = env * (0.5 + lift);
      }
    },
  },
  {
    id: "triple-scene",
    name: "Triple Scene",
    category: "multiscene",
    description: "Three separate card scenes sit side by side and the camera cuts between them.",
    media: true, slots: 9, minSlots: 6, maxSlots: 24,
    controls: [c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("cardSize", "Card size", 60, 140, 5, 100, "%"), c("lensStrength", "Lens strength", 0, 100, 5, 50, "%"), c("focusSize", "Focus size", 80, 160, 5, 115, "%"), c("cardGap", "Card gap", -40, 40, 1, -20, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const W = ctx.viewW;
      const groups = 3;
      const centers = [-W * 0.9 * (p.spacing / 2.6), 0, W * 0.9 * (p.spacing / 2.6)];
      const q = u * groups;
      const idx = Math.floor(q) % groups;
      const f = fract(q);
      const panT = smooth(clamp((f - p.hold) / (1 - p.hold), 0, 1));
      ctx.cam.targetX = lerp(centers[idx], centers[0], 0) * (1 - panT) + centers[(idx + 1) % groups] * panT;
      // when panning from scene 3 back to scene 1, pan across the whole set
      if (idx === 2 && panT > 0) {
        ctx.cam.targetX = lerp(centers[2], centers[0], panT);
      }
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const g = i % groups;
        const local = Math.floor(i / groups);
        const localCount = Math.floor((n - 1 - g) / groups) + 1;
        const inGroup = idx === g ? 1 : 0;
        const a = (local / localCount) * TAU + u * TAU * 0.6 * p.orbit + g * 1.1;
        const r = 1.15 + g * 0.15;
        const active = inGroup ? 1 : 0.35;
        card.group.position.set(centers[g] + Math.cos(a) * r, Math.sin(a * 2 + local) * 0.35 + Math.sin(a) * 0.4, Math.sin(a) * r - local * 0.15);
        card.group.rotation.set(0, Math.sin(a) * 0.5 - 0.1 * local, Math.sin(a * 2) * 0.06);
        const activeThis = idx === g ? 1 : 0;
        card.group.scale.setScalar(p.cardSize * (0.82 + 0.22 * activeThis) * (1 - local * 0.04));
        card.opacity = 0.4 + 0.6 * activeThis;
        void active;
      }
    },
  },
  {
    id: "collage-reel",
    name: "Collage Reel",
    category: "multiscene",
    description: "A staggered collage parts into one hero card, flicks through every image, then reassembles.",
    media: true, slots: 8, minSlots: 3, maxSlots: 24,
    cells: 160,
    controls: [c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("tileSize", "Tile size", 60, 140, 5, 100, "%"), c("gap", "Grid gap", 0, 30, 0.5, 14, "%"), c("stairGap", "Stair gap", 0, 100, 1, 0, "%"), c("cameraZoom", "Camera zoom", 0, 150, 5, 100, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const slots = Math.max(2, ctx.slotCount || n);
      const st = stage(ctx, p.padding);
      const ratio = 16 / 9;
      const wallW = st.content.w * (p.zoom / 100);
      const wallH = wallW / ratio;
      const heroW = fitRect(st.content, ratio).w * (p.heroSize / 100);
      const heroH = heroW / ratio;
      const stepX = wallW * (p.stagger / 100);
      const stepY = wallH * (p.pitch / 100);
      const bandX = Math.max(wallW * 0.25, wallW * 1.86);
      const travel = st.H / 2 + Math.hypot(heroW, heroH) / 2;
      const spin = ((p.spin || 0) * Math.PI) / 180;
      const Ra = 30, go = 40, sl = 57, Es = 25, Fs = 10, L1 = 15, Ws = 40;
      const total = Ra + go + slots * sl + L1 + Ws;
      const t = u * total;
      const collapse = bezierEase(0.88, 0.14, 0.12, 0.86);
      const curveW = bezierEase(0.26, 1, 0.48, 1);
      const curveIn = bezierEase(0.64, 0, 0.78, 0);
      const c = collapse(ramp(t, Ra, Ra + go)) - collapse(ramp(t, total - Ws, total));
      const heroCount = slots + 1;
      const DR = 5, PR = 4;
      const wallCols = PR * 2 + 1;
      const wallCount = (DR * 2 + 1) * wallCols;
      // hero reel: the centre card flicks each image out in turn
      for (let ci = 0; ci <= slots; ci++) {
        const card = cards[ci];
        if (!card) continue;
        const iT = Ra + go + ci * sl;
        let l = 0;
        let show = true;
        if (t < iT) {
          if (ci > 0) {
            const v = ramp(t, iT - Es, iT);
            if (v <= 0) show = false;
            else l = curveW(v) - 1;
          }
        } else if (ci < slots) {
          const v = ramp(t, iT + Fs, iT + Fs + Es);
          if (v >= 1) show = false;
          else l = curveIn(v);
        }
        if (!show) {
          card.visible = false;
          card.opacity = 0;
          continue;
        }
        const w = lerp(wallW, heroW, c);
        placeFlat(card, ctx, st.cx, st.cy - travel * l, w, w / ratio, l * spin, 0.05 + (slots - ci) * 0.005, 1);
        card.slot = ci === slots ? 0 : ci;
        card.shadowOpacity = 1;
        card.visible = true;
      }
      // diagonal staggered collage wall
      const aScale = lerp(1, 3.2, c);
      const wSize = wallW * lerp(1, 1.5, c);
      const hSize = wSize / ratio;
      for (let gi = 0; gi < DR * 2 + 1; gi++) {
        const dRow = gi - DR;
        for (let gj = 0; gj < wallCols; gj++) {
          const pCol = gj - PR;
          const idx = heroCount + gi * wallCols + gj;
          const card = cards[idx];
          if (!card) continue;
          if (c >= 1 || (dRow === 0 && pCol === 0)) {
            card.visible = false;
            card.opacity = 0;
            continue;
          }
          const m = (dRow * stepX + pCol * bandX) * aScale;
          const yOff = dRow * stepY * aScale;
          const left = st.cx + m - wSize / 2;
          const top = st.cy + yOff - hSize / 2;
          if (left > st.W || left + wSize < 0 || top > st.H || top + hSize < 0) {
            card.visible = false;
            card.opacity = 0;
            continue;
          }
          placeFlat(card, ctx, st.cx + m, st.cy + yOff, wSize, hSize, 0, 0.0005 + gi * 0.0004 + gj * 0.00002, 1);
          card.slot = 1 + mod(dRow * 5 + pCol * 3 + dRow * pCol, slots - 1);
          card.shadowOpacity = 1;
          card.visible = true;
        }
      }
      const active = Math.min(n, heroCount + wallCount);
      for (let i = active; i < n; i++) {
        cards[i].visible = false;
        cards[i].opacity = 0;
      }
    },
  },
  {
    id: "fan-shuffle",
    name: "Fan Shuffle",
    category: "multiscene",
    description: "Cards open like a hand of playing cards, ripple-shuffling as the fan breathes.",
    media: true, slots: 7, minSlots: 4, maxSlots: 18,
    controls: [c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("tileSize", "Tile size", 60, 140, 5, 100, "%"), c("gap", "Gap", 0, 30, 0.5, 8.5, "%"), c("cameraZoom", "Camera zoom", 0, 150, 5, 100, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const pivotY = -p.radius * 0.72;
      const fan = (0.8 + 0.2 * Math.sin(u * TAU)) * p.spread * DEG;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const t = n === 1 ? 0.5 : i / (n - 1);
        const theta = Math.PI + Math.PI / 2 + (t - 0.5) * fan; // rotate around up-pointing base
        const angle = (t - 0.5) * fan; // deviation from straight up
        const lift = Math.max(0, Math.sin(u * TAU * 2 - i * 0.7)) * p.shuffle;
        const r = p.radius + lift * 0.55;
        card.group.position.set(Math.sin(angle) * r, pivotY + Math.cos(angle) * r, lift * 0.6 + t * 0.1);
        card.group.rotation.set(0, Math.sin(u * TAU + i * 0.5) * 0.06, -angle + Math.sin(u * TAU * 2 - i * 0.7) * 0.04 * p.shuffle);
        card.group.scale.setScalar(p.cardSize * (0.92 + (t - 0.5) * 0.12 + lift * 0.06));
        card.opacity = 1;
        void theta;
      }
    },
  },
  {
    id: "sweep-ring",
    name: "Sweep Ring",
    category: "multiscene",
    description: "A ring of cards with a wave that sweeps around it, lifting and enlarging cards as it passes.",
    media: true, slots: 12, minSlots: 6, maxSlots: 32,
    controls: [c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("cardSize", "Card size", 60, 140, 5, 100, "%"), c("cameraZoom", "Camera zoom", 0, 150, 5, 100, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const waveA = u * TAU * p.sweeps;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const a = (i / n) * TAU;
        let d = Math.abs(((a - waveA) % TAU + TAU) % TAU);
        if (d > Math.PI) d = TAU - d;
        const lift = Math.exp(-d * d * 2.2) * p.lift;
        card.group.position.set(Math.sin(a) * p.radius, Math.cos(a) * p.radius * 0.8 + lift * 0.5, Math.cos(a) * 0.5 + lift * 1.4);
        card.group.rotation.set(0, Math.sin(a) * 0.5, -a * 0.75);
        card.group.scale.setScalar(p.cardSize * (0.88 + lift * 0.4));
        card.opacity = 0.62 + 0.38 * Math.min(1, lift / Math.max(0.2, p.lift) + 0.35);
      }
    },
  },
  {
    id: "scatter-dial",
    name: "Scatter Dial",
    category: "multiscene",
    description: "Cards scattered around a rotating dial at different radii and depths.",
    media: true, slots: 10, minSlots: 5, maxSlots: 24,
    controls: [c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("padding", "Padding", 0, 20, 0.5, 2, "%"), c("heroSize", "Hero size", 30, 100, 2, 58, "%"), c("heroGap", "Hero spacing", 0, 40, 1, 4, "%"), c("columns", "Columns", 2, 5, 1, 3), c("perColumn", "Cards per column", 3, 10, 1, 6), c("gap", "Card gap", 0, 8, 0.25, 1.5, "%"), c("columnDrift", "Column drift", 0, 50, 1, 22, "%"), c("rowTilt", "Row tilt", -40, 40, 1, 17, "%"), c("rowRise", "Row rise", 0, 40, 1, 12, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const rot = u * TAU * p.speed;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const a = rot + (i / n) * TAU + srand(i, 4) * 0.15;
        const r = p.radius * lerp(1 - p.scatter, 1, rand(i, 1));
        const z = srand(i, 2) * p.depth;
        card.group.position.set(Math.cos(a) * r, Math.sin(a) * r * 0.62, z);
        card.group.rotation.set(srand(i, 3) * 0.1, srand(i, 5) * 0.25, srand(i, 6) * 0.22);
        const front = clamp((z / Math.max(0.1, p.depth) + 1) / 2, 0, 1);
        card.group.scale.setScalar(p.cardSize * lerp(0.72, 1.08, front) * lerp(0.85, 1, rand(i, 7)));
        card.opacity = lerp(0.6, 1, front);
      }
      ctx.cam.elevation = 5;
    },
  },
  {
    id: "spread-rows",
    name: "Spread Rows",
    category: "multiscene",
    description: "Rows of cards start stacked in the centre, then spread outward one row after another.",
    media: true, slots: 12, minSlots: 6, maxSlots: 30,
    controls: [c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("padding", "Padding", 0, 20, 0.5, 2, "%"), c("heroSize", "Hero size", 25, 100, 1, 52, "%"), c("zoom", "Zoom", 15, 80, 1, 40, "%"), c("staggerX", "Row stagger", 0, 150, 1, 68, "%"), c("rowPitch", "Row pitch", 25, 150, 1, 61, "%"), c("cardSpacing", "Card spacing", 60, 300, 2, 186, "%"), c("reelSpin", "Spin", 0, 180, 5, 90, "°")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const rowsN = clamp(Math.round(p.rows), 1, n);
      const counts: number[] = new Array(rowsN).fill(0);
      for (let i = 0; i < n; i++) counts[i % rowsN]++;
      const seen: number[] = new Array(rowsN).fill(0);
      const maxCols = Math.max(...counts);
      const spacing = (ctx.viewW * p.spread * 0.92) / maxCols / 1.6;
      const s = Math.min(spacing, (ctx.viewH * 0.82) / rowsN / 1.12) * p.cardSize;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const row = i % rowsN;
        const col = seen[row]++;
        const rc = counts[row];
        const ph = fract(u * p.cycles + row * p.stagger / Math.max(1, rowsN));
        const open = easeInOut(clamp(ph / 0.42, 0, 1)) * (1 - easeInOut(clamp((ph - 0.8) / 0.2, 0, 1)));
        const x = (col - (rc - 1) / 2) * (1.6 * s + 0.12) * open + (1 - open) * srand(col, row + 9) * 0.12;
        const y = ((rowsN - 1) / 2 - row) * 1.0 * s * 1.16;
        card.group.position.set(x, y, (col - (rc - 1) / 2) * 0.06 * open);
        card.group.rotation.set(0, (1 - open) * srand(col, 3) * 0.35, 0);
        card.group.scale.setScalar(s);
        card.opacity = 1;
      }
    },
  },
  {
    id: "spiral-to-wall",
    name: "Spiral to Wall",
    category: "multiscene",
    description: "A twisting spiral of cards unwinds and settles into a neat wall, then winds back into the spiral.",
    media: true, slots: 12, minSlots: 6, maxSlots: 30,
    controls: [c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("deckCards", "Deck cards", 2, 10, 1, 6), c("fanSpread", "Fan spread", 0, 25, 0.2, 7.8, "%"), c("fanAngle", "Fan angle", -90, 90, 1, -47, "°"), c("columns", "Columns", 2, 6, 1, 3), c("gap", "Card gap", 0, 8, 0.25, 2.5, "%"), c("rowShift", "Row shift", 0, 150, 1, 77, "%"), c("gridZoom", "Wall pull-back", 50, 100, 1, 80, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const cols = clamp(Math.round(p.columns), 1, n);
      const rows = Math.ceil(n / cols);
      const s = Math.min((ctx.viewW * 0.82) / cols / 1.8, (ctx.viewH * 0.8) / rows / 1.25) * p.cardSize;
      // 0 = spiral, 1 = flat wall
      const B = smooth(0.5 - 0.5 * Math.cos(u * TAU * p.cycles));
      const spin = u * TAU;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const t = n === 1 ? 0.5 : i / n;
        const a = t * TAU * p.turns + spin;
        const r = 0.7 + t * 1.9;
        const sx = Math.cos(a) * r;
        const sy = Math.sin(a) * r * 0.62 + (0.5 - t) * 2.2;
        const sz = Math.sin(a) * r * 0.7 - 1.4;
        const col = i % cols;
        const row = Math.floor(i / cols);
        const rowCount = Math.min(cols, n - row * cols);
        const wx = (col - (rowCount - 1) / 2) * 1.8 * s;
        const wy = ((rows - 1) / 2 - row) * 1.26 * s;
        card.group.position.set(lerp(sx, wx, B), lerp(sy, wy, B), lerp(sz, 0, B));
        card.group.rotation.set(lerp(Math.sin(a) * 0.3, 0, B), lerp(a + Math.PI / 2, 0, B), lerp(Math.cos(a) * 0.35, 0, B));
        card.group.scale.setScalar(lerp(s * 0.9, s, B));
        card.opacity = 1;
        card.shadowOpacity = 1;
      }
      ctx.cam.elevation = lerp(10, 0, B);
    },
  },
  {
    id: "orbit-to-ticker",
    name: "Orbit to Ticker",
    category: "multiscene",
    description: "Cards circle in an orbit ring, then break out into scrolling ticker rows and come back together.",
    media: true, slots: 12, minSlots: 6, maxSlots: 30,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("rowCard", "Row card size", 20, 100, 1, 60, "%"), c("cardGap", "Card gap", 0, 12, 0.5, 4, "%"), c("deckDepth", "Deck depth", 0, 15, 1, 5, "%"), c("ringCard", "Ring card size", 10, 60, 1, 30, "%"), c("ringSize", "Ring size", 10, 60, 1, 36, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const rows = clamp(Math.round(p.rows), 1, n);
      const counts: number[] = new Array(rows).fill(0);
      for (let i = 0; i < n; i++) counts[i % rows]++;
      // 0 = orbit, 1 = ticker rows
      const B = smooth(clamp((0.5 - 0.5 * Math.cos(u * TAU * p.cycles) - 0.25) / 0.5, 0, 1));
      const rowH = (ctx.viewH * 0.8) / rows;
      const s = Math.min(rowH / 1.15, (ctx.viewW * 0.86) / Math.max(...counts) / 1.9) * p.cardSize;
      const orbitSpin = u * TAU * p.speed;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const a = orbitSpin + (i / n) * TAU;
        const ox = Math.sin(a) * p.radius;
        const oy = Math.sin(a * 2 + i * 0.3) * 0.2 + Math.cos(a) * p.radius * 0.28;
        const oz = Math.cos(a) * p.radius - 0.4;
        const row = i % rows;
        const k = Math.floor(i / rows);
        const cnt = counts[row];
        const step = 1.9 * s;
        const loopLen = Math.max(step * cnt, ctx.viewW + step * 1.6);
        const spacing = loopLen / cnt;
        const dir = row % 2 === 0 ? 1 : -1;
        // Whole card steps per loop so the ticker scroll is seamless.
        const steps = Math.max(1, Math.round(p.speed * cnt));
        const tx = ((((k * spacing + u * steps * spacing * dir) % loopLen) + loopLen) % loopLen) - loopLen / 2;
        const ty = ((rows - 1) / 2 - row) * rowH;
        card.group.position.set(lerp(ox, tx, B), lerp(oy, ty, B), lerp(oz, 0, B));
        card.group.rotation.set(0, lerp(-Math.sin(a) * 0.4, 0, B), 0);
        const front = clamp((Math.cos(a) + 1) / 2, 0, 1);
        card.group.scale.setScalar(lerp(s * (0.75 + 0.25 * front), s, B));
        card.opacity = 1;
        card.shadowOpacity = 1;
      }
    },
  },
  {
    id: "ring-to-strip",
    name: "Ring to Strip",
    category: "multiscene",
    description: "A ring of cards facing the camera flattens out into a straight strip, then curls back into a ring.",
    media: true, slots: 10, minSlots: 5, maxSlots: 26,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("scatterSize", "Scatter card size", 15, 50, 1, 30, "%"), c("cardSize", "Ring card size", 15, 80, 1, 30, "%"), c("ringSize", "Ring size", 15, 60, 1, 36, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      // 0 = ring, 1 = flat strip
      const B = smooth(0.5 - 0.5 * Math.cos(u * TAU * p.cycles));
      const T = p.tilt * DEG;
      const s = Math.min((ctx.viewW * 0.86) / n / 1.7, ctx.viewH / 5.2) * p.cardSize;
      const spacing = (ctx.viewW * 0.82) / Math.max(1, n);
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const a = (i / n) * TAU;
        const rx = Math.sin(a) * p.radius;
        const ry = Math.cos(a) * p.radius;
        const rz = Math.sin(a) * 0.5;
        const t = n === 1 ? 0 : i / (n - 1) - 0.5;
        const tx = t * spacing;
        const ty = Math.sin(t * Math.PI * 2) * 0.25 * p.tilt * DEG;
        card.group.position.set(lerp(rx, tx, B), lerp(ry, ty, B), lerp(rz, 0, B) + B * 0);
        card.group.rotation.set(B * T, 0, lerp(-a, 0, B));
        card.group.scale.setScalar(s);
        card.opacity = lerp(lerp(0.6, 1, clamp((Math.cos(a) + 1) / 2, 0, 1)), 1, B);
        card.shadowOpacity = card.opacity;
      }
      ctx.cam.elevation = lerp(5, 2, B);
    },
  },
  {
    id: "globe-dive",
    name: "Globe Dive",
    category: "multiscene",
    description: "Cards wrap a rotating globe while the camera dives toward it, then pulls back for the next loop.",
    media: true, slots: 14, minSlots: 6, maxSlots: 36,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("zoom", "Zoom", 1.2, 3, 0.1, 2), c("gridGap", "Gap", 0, 8, 0.5, 2, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const dive = 0.5 - 0.5 * Math.cos(u * TAU * p.cycles);
      const spin = u * TAU * p.spin;
      const r = p.radius * (1 - dive * 0.3);
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const y = 1 - (2 * (i + 0.5)) / n;
        const rad = Math.sqrt(Math.max(0, 1 - y * y));
        const a = i * 2.399963 + spin;
        const x = Math.cos(a) * rad * r;
        const yy = y * r;
        const z = Math.sin(a) * rad * r;
        card.group.position.set(x, yy, z);
        card.group.lookAt(x * 2, yy * 2, z * 2);
        const front = clamp((z / Math.max(0.1, p.radius) + 1) / 2, 0, 1);
        card.group.scale.setScalar(p.cardSize * (0.78 + 0.26 * front));
        card.opacity = lerp(0.45, 1, front);
        card.shadowOpacity = lerp(0.35, 1, front);
      }
      ctx.cam.distance = 1.02 - p.dive * 0.42 * dive;
      ctx.cam.elevation = 6;
    },
  },
  {
    id: "grid-zoom-strip",
    name: "Grid Zoom Strip",
    category: "multiscene",
    description: "A wall of cards zooms in until it turns into a single scrolling strip across the frame, then zooms back.",
    media: true, slots: 12, minSlots: 6, maxSlots: 30,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("rows", "Rows", 1, 7, 1, 3), c("rowsOdd", "Rows", 1, 7, 2, 3), c("rowGap", "Row gap", 0, 12, 0.5, 3, "%"), c("cardGap", "Card gap", 0, 12, 0.5, 3, "%"), c("stackScale", "Stack size", 10, 100, 5, 50, "%"), c("zoom", "Camera zoom", 0, 120, 5, 50, "%"), c("drift", "Drift", 0, 40, 1, 16, "%"), c("rowDelay", "Row delay", 0, 12, 1, 4, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const cols = clamp(Math.round(p.columns), 1, n);
      const rows = Math.ceil(n / cols);
      const gs = Math.min((ctx.viewW * 0.8) / cols / 1.85, (ctx.viewH * 0.78) / rows / 1.3) * p.cardSize;
      const ss = Math.min((ctx.viewW * 0.8) / n / 1.85, (ctx.viewH * 0.7) / 1.15) * p.cardSize;
      const step = 1.85 * ss;
      const loopLen = Math.max(step * n, ctx.viewW + step * 1.6);
      const spacing = loopLen / n;
      // Each card keeps its place in the strip: the strip order is the grid read
      // left to right and top to bottom. Both layouts then share one order, so
      // cards can never slide over each other while the grid turns into a strip.
      const gx: number[] = new Array(n);
      const gy: number[] = new Array(n);
      for (let i = 0; i < n; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const rowCount = Math.min(cols, n - row * cols);
        gx[i] = (col - (rowCount - 1) / 2) * 1.85 * gs;
        gy[i] = ((rows - 1) / 2 - row) * 1.3 * gs;
      }
      const byPlace = Array.from({ length: n }, (_, i) => i).sort((a, b) => gx[a] - gx[b] || gy[b] - gy[a] || a - b);
      const rank: number[] = new Array(n);
      for (let r = 0; r < n; r++) rank[byPlace[r]] = r;
      // One strip pass per morph cycle, with the strip centred at mid cycle.
      // It slides in from the left and out to the right, so nothing wraps on screen.
      const cyc = Math.max(1, Math.round(p.cycles));
      const phase = fract(u * cyc);
      // 0 = grid, 1 = strip. X spreads first, then Y folds, so neighbours never overlap.
      const B = smooth(0.5 - 0.5 * Math.cos(phase * TAU));
      const Bx = smooth(clamp(B * 1.8, 0, 1));
      const shift = (phase - 0.5) * loopLen * p.speed;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const sx = (rank[i] - (n - 1) / 2) * spacing + shift;
        card.group.position.set(lerp(gx[i], sx, Bx), lerp(gy[i], 0, B), 0);
        card.group.rotation.set(0, 0, 0);
        card.group.scale.setScalar(lerp(gs, ss, B));
        card.opacity = 1;
        card.shadowOpacity = 1;
      }
      ctx.cam.distance = lerp(1.06, 0.92, B);
    },
  },
  {
    id: "spread-columns",
    name: "Spread Columns",
    category: "multiscene",
    description: "Columns of cards start stacked together in the centre and spread outward one column after another.",
    media: true, slots: 12, minSlots: 6, maxSlots: 30,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("rows", "Columns", 1, 7, 1, 3), c("rowsOdd", "Columns", 1, 7, 2, 3), c("rowGap", "Column gap", 0, 12, 0.5, 3, "%"), c("cardGap", "Card gap", 0, 12, 0.5, 3, "%"), c("stackScale", "Stack size", 10, 100, 5, 50, "%"), c("zoom", "Camera zoom", 0, 120, 5, 50, "%"), c("drift", "Drift", 0, 40, 1, 16, "%"), c("rowDelay", "Column delay", 0, 12, 1, 4, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const colsN = clamp(Math.round(p.columns), 1, n);
      const counts: number[] = new Array(colsN).fill(0);
      for (let i = 0; i < n; i++) counts[i % colsN]++;
      const seen: number[] = new Array(colsN).fill(0);
      const maxRows = Math.max(...counts);
      const spacing = (ctx.viewH * p.spread * 0.86) / maxRows / 1.05;
      const s = Math.min(spacing, (ctx.viewW * 0.84) / colsN / 1.95) * p.cardSize;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const col = i % colsN;
        const row = seen[col]++;
        const rc = counts[col];
        const ph = fract(u * p.cycles + col * p.stagger / Math.max(1, colsN));
        const open = easeInOut(clamp(ph / 0.42, 0, 1)) * (1 - easeInOut(clamp((ph - 0.8) / 0.2, 0, 1)));
        const y = ((row - (rc - 1) / 2) * (1.05 * s + 0.1) * open) + (1 - open) * srand(row, col + 9) * 0.12;
        const x = ((colsN - 1) / 2 - col) * 1.95 * s;
        card.group.position.set(x, y, (row - (rc - 1) / 2) * 0.05 * open);
        card.group.rotation.set((1 - open) * srand(row, 3) * 0.35, 0, 0);
        card.group.scale.setScalar(s);
        card.opacity = 1;
      }
    },
  },
];

void (easeOutBack as unknown);
void (easeOutElastic as unknown);
void (sequencePhase as unknown);
