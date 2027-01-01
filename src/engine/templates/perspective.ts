import type { TemplateControl, TemplateDef } from "./types";
import { DEG, TAU, cameraAtDistance, clamp, easeInOut, fract, lerp, mod, rand, rot2, setBasis, smooth, srand, stage, stepIndex, windowEnv } from "./helpers";

const c = (key: string, label: string, min: number, max: number, step: number, def: number, unit?: string): TemplateControl => ({
  key, label, min, max, step, default: def, unit,
});

export const perspectiveTemplates: TemplateDef[] = [
  {
    id: "showcase-stream",
    name: "Showcase Stream",
    category: "3d",
    description: "Cards ride a tilted ring that streams past the camera with depth-based scaling.",
    media: true, slots: 10, minSlots: 4, maxSlots: 24,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("ringTilt", "Ring tilt", -60, 60, 1, -28, "°"), c("ringDepth", "Ring opening", 15, 85, 1, 55, "%"), c("ringWidth", "Ring size", 50, 95, 1, 80, "%"), c("cardSize", "Card size", 12, 32, 1, 21, "%"), c("backFade", "Back fade", 10, 95, 5, 70, "%"), c("perspective", "Perspective", 0, 40, 2, 18, "%"), c("offsetX", "X", -50, 50, 1, 0, "%"), c("offsetY", "Y", -50, 50, 1, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const T = p.tilt * DEG;
      const a0 = u * TAU * p.speed;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const a = a0 + (i / n) * TAU;
        const x = Math.sin(a) * p.radius;
        const y = Math.cos(a) * p.radius * Math.cos(T);
        const z = -Math.cos(a) * p.radius * Math.sin(T) + Math.cos(a) * p.radius * 0.35;
        card.group.position.set(x, y, z);
        // Face the camera so the ring reads as a fan of cards (a radial lookAt would be edge-on).
        card.group.lookAt(x * 0.15, y * 0.15, 30);
        const front = clamp((z / p.radius + 0.55) / 1.1, 0, 1);
        const s = p.cardSize * lerp(0.72, 1.12, front);
        card.group.scale.setScalar(s);
        card.opacity = lerp(0.5, 1, front);
        card.shadowOpacity = lerp(0.3, 1, front);
      }
    },
  },
  {
    id: "sphere-wall",
    name: "Sphere Wall",
    category: "3d",
    description: "Curved 3D wall of cards panning sideways.",
    media: true, slots: 8, minSlots: 4, maxSlots: 30,
    cells: 160,
    controls: [c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("zoom", "Zoom", 10, 50, 1, 20, "%"), c("tilt", "Tilt", -45, 45, 1, 0, "°"), c("padding", "Padding", 0, 20, 0.5, 13, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 0.5, "%"), c("curvature", "Curvature (concave ⟷ convex)", -150, 150, 5, -100, "%"), c("gap", "Gap", 0.5, 20, 0.25, 5, "%"), c("edgeFade", "Edge fade", 0, 100, 5, 0, "%"), c("stops", "Stops", 2, 12, 1, 5), c("focusZoom", "Focus zoom", 1.2, 4, 0.1, 2.8)],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const st = stage(ctx, 13);
      const d = clamp(Math.round(100 / Math.max(1, p.zoom)), 3, 8);
      const gap = st.unit * (p.gap / 100);
      const cardW = (st.content.w - (d - 1) * gap) / d;
      const cardH = cardW / (16 / 9);
      const curv = Math.abs(p.curvature) < 5 ? -5 : p.curvature;
      const dirSign = curv < 0 ? -1 : 1;
      const R = (st.unit * 110) / Math.abs(curv);
      const stepX = (cardW + gap) / 100 / R;
      const stepY = (cardH + gap) / 100 / R;
      cameraAtDistance(ctx, R * 1.5);
      const cols = 2 * Math.ceil((st.W / 2 + cardW) / (cardW + gap)) + 1;
      const rows = 2 * Math.ceil((st.H / 2 + cardH) / (cardH + gap)) + 1;
      const grid = Math.min(n, cols * rows);
      const ang = -(p.tilt || 0) * DEG;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        if (i >= grid) {
          card.visible = false;
          card.opacity = 0;
          continue;
        }
        const col0 = i % cols;
        const row = Math.floor(i / cols);
        const colPos = mod(col0 - u * p.speed * cols, cols) - (cols - 1) / 2;
        const lon = colPos * stepX;
        const lat = (row - (rows - 1) / 2) * stepY;
        const cl = Math.cos(lat), sl = Math.sin(lat), co = Math.cos(lon), so = Math.sin(lon);
        const depth = co * cl;
        if (depth < 0.15) {
          card.visible = false;
          card.opacity = 0;
          continue;
        }
        const pz = -dirSign * R * (1 - depth);
        let px = R * so * cl;
        let py = R * sl;
        let rx = co, ry = 0, rz = -so;
        let ux = -so * sl, uy = cl, uz = -co * sl;
        let nx = so * cl, ny = sl, nz = co * cl;
        if (ang !== 0) {
          [px, py] = rot2(px, py, ang);
          [rx, ry] = rot2(rx, ry, ang);
          [ux, uy] = rot2(ux, uy, ang);
          [nx, ny] = rot2(nx, ny, ang);
        }
        card.group.position.set(px, py, pz);
        setBasis(card, rx, ry, rz, ux, uy, uz, nx, ny, nz);
        card.group.scale.set(cardW / 100 / 1.6, cardH / 100, 1);
        card.opacity = 1;
        card.shadowOpacity = 1;
        card.visible = true;
      }
    },
  },
  {
    id: "card-globe",
    name: "Card Globe",
    category: "3d",
    description: "A spinning 360° globe of cards, back side showing through.",
    media: true, slots: 12, minSlots: 4, maxSlots: 30,
    cells: 190,
    controls: [c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 1, "%"), c("globeSize", "Globe size", 40, 95, 1, 70, "%"), c("cardSize", "Card size", 8, 30, 1, 20, "%"), c("gap", "Gap", 0.5, 8, 0.25, 2.5, "%"), c("backFade", "Back fade", 0, 90, 5, 55, "%"), c("tilt", "Tilt", -45, 45, 1, 0, "°"), c("stops", "Stops", 2, 12, 1, 5), c("zoom", "Zoom", 1.2, 4, 0.1, 2.8)],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const slots = Math.max(1, ctx.slotCount || n);
      const st = stage(ctx, 6);
      const radius = st.unit * (p.globeSize / 100);
      const cardW = st.unit * (p.cardSize / 100);
      const cardH = cardW / (16 / 9);
      const gap = st.unit * (p.gap / 100);
      const M = (cardH + gap) / Math.max(0.1, radius);
      const A = Math.max(1, Math.floor(1.15 / Math.max(1e-4, M)));
      const rowCount = A * 2 + 1;
      const zStep = Math.max(1, Math.round(slots / rowCount));
      const fade = p.backFade / 100;
      cameraAtDistance(ctx, radius * 1.5);
      const ang = -(p.tilt || 0) * DEG;
      let idx = 0;
      for (let row = 0; row < rowCount; row++) {
        const lat = (row - A) * M;
        const count = Math.max(3, Math.round((TAU * radius * Math.cos(lat)) / (cardW + gap)));
        const cl = Math.cos(lat), sl = Math.sin(lat);
        const q0 = u * TAU * p.speed + row * 0.37;
        for (let col = 0; col < count; col++) {
          if (idx >= n) break;
          const card = cards[idx++];
          const lon = q0 + (TAU * col) / count;
          const so = Math.sin(lon), co = Math.cos(lon);
          const depth = cl * co;
          const opacity = clamp(1 - fade * ((1 - depth) / 2), 0, 1);
          const nx0 = cl * so, ny0 = sl, nz0 = cl * co;
          let rx = nz0, ry = 0, rz = -nx0;
          const rl = Math.hypot(rx, ry, rz) || 1;
          rx /= rl;
          rz /= rl;
          let ux = ny0 * rz - nz0 * ry;
          let uy = nz0 * rx - nx0 * rz;
          let uz = nx0 * ry - ny0 * rx;
          let nx = nx0, ny = ny0, nz = nz0;
          if (depth < 0) {
            rx = -rx;
            rz = -rz;
            nx = -nx;
            ny = -ny;
            nz = -nz;
          }
          let px = radius * nx0;
          let py = radius * ny0;
          const pz = radius * nz0 - radius;
          if (ang !== 0) {
            [px, py] = rot2(px, py, ang);
            [rx, ry] = rot2(rx, ry, ang);
            [ux, uy] = rot2(ux, uy, ang);
            [nx, ny] = rot2(nx, ny, ang);
          }
          card.group.position.set(px, py, pz);
          setBasis(card, rx, ry, rz, ux, uy, uz, nx, ny, nz);
          card.group.scale.set(cardW / 100 / 1.6, cardH / 100, 1);
          card.slot = mod(col + row * zStep, slots);
          card.opacity = opacity;
          card.shadowOpacity = opacity;
          card.visible = opacity > 0.01;
        }
      }
      for (; idx < n; idx++) {
        cards[idx].visible = false;
        cards[idx].opacity = 0;
      }
    },
  },
  {
    id: "orbit-globe",
    name: "Orbit Globe",
    category: "3d",
    description: "Cards travel along inclined orbits in a spherical cloud, always facing the viewer.",
    media: true, slots: 14, minSlots: 6, maxSlots: 32,
    controls: [c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 1, "%"), c("globeSize", "Globe size", 40, 95, 1, 50, "%"), c("cardSize", "Card size", 8, 30, 1, 28, "%"), c("gap", "Gap", 0.5, 8, 0.25, 2.5, "%"), c("backFade", "Back fade", 0, 90, 5, 55, "%"), c("tilt", "Tilt", -45, 45, 1, 27, "°")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const rad = p.radius * lerp(1 - p.spread, 1, rand(i, 1));
        const incl = srand(i, 2) * 1.15;
        const node = rand(i, 3) * TAU + u * TAU * 0.18 * p.wobble;
        const a = u * TAU * p.speed * (1 + ((i % 3) - 1) * 0.12) + (i / n) * TAU;
        // Orbit in local XY plane, inclined around X, then rotated around Y by node.
        const lx = Math.cos(a) * rad;
        const ly = Math.sin(a) * rad * 0.8;
        const y1 = ly * Math.cos(incl);
        const z1 = ly * Math.sin(incl);
        const x2 = lx * Math.cos(node) + z1 * Math.sin(node);
        const z2 = -lx * Math.sin(node) + z1 * Math.cos(node);
        card.group.position.set(x2, y1, z2);
        const front = clamp((z2 / p.radius + 1) / 2, 0, 1);
        card.group.scale.setScalar(p.cardSize * lerp(0.72, 1.1, front));
        card.group.rotation.set(0, 0, Math.sin(a) * 0.08);
        card.opacity = lerp(0.5, 1, front);
      }
      ctx.cam.elevation = 8;
    },
  },
  {
    id: "sphere-cascade",
    name: "Sphere Cascade",
    category: "3d",
    description: "Curved 3D wall of cards scrolling vertically.",
    media: true, slots: 8, minSlots: 4, maxSlots: 30,
    cells: 160,
    controls: [c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("zoom", "Zoom", 10, 50, 1, 20, "%"), c("tilt", "Tilt", -45, 45, 1, 0, "°"), c("padding", "Padding", 0, 20, 0.5, 13, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 0.5, "%"), c("curvature", "Curvature (concave ⟷ convex)", -150, 150, 5, -100, "%"), c("gap", "Gap", 0.5, 20, 0.25, 5, "%"), c("edgeFade", "Edge fade", 0, 100, 5, 0, "%"), c("stops", "Stops", 2, 12, 1, 5), c("focusZoom", "Focus zoom", 1.2, 4, 0.1, 2.8)],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const st = stage(ctx, 13);
      const d = clamp(Math.round(100 / Math.max(1, p.zoom)), 3, 8);
      const gap = st.unit * (p.gap / 100);
      const cardW = (st.content.w - (d - 1) * gap) / d;
      const cardH = cardW / (16 / 9);
      const curv = Math.abs(p.curvature) < 5 ? -5 : p.curvature;
      const dirSign = curv < 0 ? -1 : 1;
      const R = (st.unit * 110) / Math.abs(curv);
      const stepX = (cardW + gap) / 100 / R;
      const stepY = (cardH + gap) / 100 / R;
      cameraAtDistance(ctx, R * 1.5);
      const cols = 2 * Math.ceil((st.W / 2 + cardW) / (cardW + gap)) + 1;
      const rows = 2 * Math.ceil((st.H / 2 + cardH) / (cardH + gap)) + 1;
      const grid = Math.min(n, cols * rows);
      const ang = -(p.tilt || 0) * DEG;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        if (i >= grid) {
          card.visible = false;
          card.opacity = 0;
          continue;
        }
        const col = i % cols;
        const row0 = Math.floor(i / cols);
        const rowPos = mod(row0 + u * p.speed * rows, rows) - (rows - 1) / 2;
        const lon = (col - (cols - 1) / 2) * stepX;
        const lat = rowPos * stepY;
        const cl = Math.cos(lat), sl = Math.sin(lat), co = Math.cos(lon), so = Math.sin(lon);
        const depth = co * cl;
        if (depth < 0.15) {
          card.visible = false;
          card.opacity = 0;
          continue;
        }
        const pz = -dirSign * R * (1 - depth);
        let px = R * so * cl;
        let py = R * sl;
        let rx = co, ry = 0, rz = -so;
        let ux = -so * sl, uy = cl, uz = -co * sl;
        let nx = so * cl, ny = sl, nz = co * cl;
        if (ang !== 0) {
          [px, py] = rot2(px, py, ang);
          [rx, ry] = rot2(rx, ry, ang);
          [ux, uy] = rot2(ux, uy, ang);
          [nx, ny] = rot2(nx, ny, ang);
        }
        card.group.position.set(px, py, pz);
        setBasis(card, rx, ry, rz, ux, uy, uz, nx, ny, nz);
        card.group.scale.set(cardW / 100 / 1.6, cardH / 100, 1);
        card.opacity = 1;
        card.shadowOpacity = 1;
        card.visible = true;
      }
    },
  },
  {
    id: "totem-wall",
    name: "Totem Wall",
    category: "3d",
    description: "A wall of cards, each turning around its own axis in a wave from column to column.",
    media: true, slots: 12, minSlots: 4, maxSlots: 30,
    controls: [c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("zoom", "Zoom", 10, 50, 1, 33, "%"), c("tilt", "Tilt", -45, 45, 1, 0, "°"), c("padding", "Padding", 0, 20, 0.5, 13, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 0.5, "%"), c("curvature", "Curvature (concave ⟷ convex)", -150, 150, 5, -100, "%"), c("gap", "Gap", 0.5, 20, 0.25, 4.5, "%"), c("edgeFade", "Edge fade", 0, 100, 5, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const cols = clamp(Math.round(p.columns), 1, n);
      const rows = Math.ceil(n / cols);
      const availW = ctx.viewW * 0.88;
      const availH = ctx.viewH * 0.84;
      const sx = availW / cols / 1.85;
      const sy = availH / rows / 1.22;
      const s = Math.min(sx, sy) * p.cardSize;
      const gapX = (1.6 * s + 0.1) * p.gap * 3;
      const gapY = (1.0 * s + 0.1) * p.gap * 3;
      const rowStep = 1.0 * s * 1.12 + gapY;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const col = i % cols;
        const row = Math.floor(i / cols);
        const rowCount = Math.min(cols, n - row * cols);
        const x = (col - (rowCount - 1) / 2) * (1.6 * s + gapX);
        const y = ((rows - 1) / 2 - row) * rowStep;
        const ph = u * TAU * p.speed - col * 0.75 - row * 0.55;
        card.group.position.set(x, y, Math.sin(ph) * 0.35);
        card.group.rotation.set(0, Math.sin(ph) * p.wave, 0);
        card.group.scale.setScalar(s);
        card.opacity = 0.72 + 0.28 * (0.5 + 0.5 * Math.cos(ph));
      }
    },
  },
  {
    id: "parallax-totem",
    name: "Parallax Totem",
    category: "3d",
    description: "A deep vertical totem that sways in 3D, revealing the depth between stacked cards.",
    media: true, slots: 9, minSlots: 4, maxSlots: 24,
    controls: [c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("zoom", "Zoom", 10, 50, 1, 50, "%"), c("scatter", "Scatter", 0, 100, 5, 70, "%"), c("sizeVar", "Size variation", 0, 50, 5, 30, "%"), c("parallax", "Parallax depth", 0, 100, 5, 50, "%"), c("padding", "Padding", 0, 20, 0.5, 13, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 0.5, "%"), c("curvature", "Curvature (concave ⟷ convex)", -150, 150, 5, -100, "%"), c("gap", "Gap", 0.5, 20, 0.25, 6.75, "%"), c("edgeFade", "Edge fade", 0, 100, 5, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const sway = Math.sin(u * TAU * p.speed) * p.sway;
      const cs = Math.cos(sway);
      const sn = Math.sin(sway);
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const s = p.cardSize * (1 - i * 0.02);
        const baseY = ((n - 1) / 2 - i) * p.spread;
        const lx = srand(i, 1) * 0.42;
        const lz = srand(i, 2) * p.depth * 1.8;
        const x = lx * cs + lz * sn;
        const z = -lx * sn + lz * cs;
        const bob = Math.sin(u * TAU * p.speed + i * 0.6) * 0.06;
        card.group.position.set(x, baseY + bob, z);
        card.group.rotation.set(Math.sin(u * TAU * p.speed + i) * 0.05, -sway * 0.85, srand(i, 3) * 0.04);
        card.group.scale.setScalar(s);
        card.opacity = lerp(1, 0.78, clamp(i / Math.max(1, n - 1), 0, 1));
      }
    },
  },
  {
    id: "card-tunnel",
    name: "Card Tunnel",
    category: "3d",
    description: "Cards line the walls of a tube and fly toward the camera while the tunnel twists.",
    media: true, slots: 16, minSlots: 6, maxSlots: 40,
    controls: [c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 1.5, "%"), c("tunnelSize", "Tunnel size", 60, 120, 2, 90, "%"), c("cardLength", "Card length", 30, 90, 5, 55, "%"), c("gap", "Gap", 2, 20, 1, 10, "%"), c("depthFade", "Depth fade", 0, 100, 5, 45, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const ph = fract(u * p.speed + i / n);
        const z = -p.tunnel + ph * p.tunnel;
        const a = (i / n) * TAU + ph * Math.PI * p.twist + u * 0.5;
        card.group.position.set(Math.cos(a) * p.radius, Math.sin(a) * p.radius, z);
        card.group.rotation.set(0, 0, a * 0.45 + Math.sin(ph * TAU) * 0.2);
        card.group.scale.setScalar(p.cardSize * (0.7 + ph * 0.45));
        const env = smooth(ph / 0.06) * smooth((1 - ph) / 0.16);
        card.opacity = env;
        card.shadowOpacity = env * 0.8;
      }
      ctx.cam.distance = 0.92;
    },
  },
  {
    id: "spiral-stream",
    name: "Spiral Stream",
    category: "3d",
    description: "A corkscrew of cards spirals out of the distance and expands toward the lens.",
    media: true, slots: 14, minSlots: 6, maxSlots: 36,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("turns", "Spiral turns", 1, 6, 0.25, 3.75), c("cardCount", "Card count", 8, 48, 1, 24), c("pulse", "Pulse strength", 10, 90, 5, 60, "%"), c("ringSize", "Spiral size", 35, 90, 1, 62, "%"), c("taper", "Taper", -90, 90, 5, 0, "%"), c("cardSize", "Card size", 12, 36, 1, 33, "%"), c("backFade", "Back fade", 10, 95, 5, 55, "%"), c("perspective", "Perspective", 0, 40, 2, 20, "%"), c("tilt", "Ring tilt", -45, 45, 1, 0, "°"), c("gap", "Card gap", 0, 50, 2, 28, "%"), c("scalePulse", "Scale pulse", 0, 60, 5, 0, "%"), c("offsetX", "X", -50, 50, 1, 0, "%"), c("offsetY", "Y", -50, 50, 1, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const ph = fract(u * p.speed + i / n);
        const z = -p.depth * 0.9 + ph * p.depth;
        const a = (i / n) * TAU * 2 + ph * TAU * p.turns;
        const r = p.radius * (0.35 + 0.85 * ph);
        card.group.position.set(Math.cos(a) * r, Math.sin(a) * r, z);
        card.group.rotation.set(Math.sin(a) * 0.2, Math.cos(a) * 0.55, a * 0.25);
        card.group.scale.setScalar(p.cardSize * (0.5 + 0.7 * ph));
        const env = smooth(ph / 0.1) * smooth((1 - ph) / 0.18);
        card.opacity = env;
        card.shadowOpacity = env;
      }
    },
  },
  {
    id: "depth-stack",
    name: "Depth Stack",
    category: "3d",
    description: "Cards recede into depth like a deck in space, floating at different speeds.",
    media: true, slots: 8, minSlots: 4, maxSlots: 20,
    controls: [c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("shadowX", "X", -10, 10, 0.5, 0, "%"), c("shadowY", "Y", -10, 10, 0.5, 1, "%"), c("shadowBlur", "Blur", 0, 10, 0.25, 1.5, "%"), c("shadowSpread", "Spread", -3, 3, 0.25, -0.25, "%"), c("shadowOpacity", "Opacity", 0, 100, 5, 40, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("size", "Card size", 20, 70, 1, 25, "%"), c("cardCount", "Card count", 4, 50, 1, 24), c("spacing", "Depth gap", 18, 80, 2, 32, "%"), c("spread", "Spread", 0, 120, 2, 74, "%"), c("spreadAngle", "Spread angle", -180, 180, 2, -58, "°"), c("wobble", "Wobble", 0, 100, 5, 0, "%"), c("depthFade", "Depth fade", 0, 100, 5, 45, "%"), c("blur", "Depth blur", 0, 8, 0.5, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const z = -i * p.layers + Math.sin(u * TAU + i * 0.75) * p.float;
        const x = srand(i, 1) * p.spread + Math.sin(u * TAU + i * 0.4) * p.float * 0.25;
        const y = srand(i, 2) * p.spread * 0.65 + Math.cos(u * TAU + i * 0.6) * p.float * 0.2;
        card.group.position.set(x, y, z);
        card.group.rotation.set(srand(i, 4) * 0.06, srand(i, 5) * 0.14, srand(i, 3) * 0.1);
        card.group.scale.setScalar(p.cardSize * (1 - i * 0.028));
        card.shadowOpacity = 1 - i * 0.05;
      }
      ctx.cam.azimuth = Math.sin(u * TAU) * 16 * p.orbit;
      ctx.cam.elevation = 4 + Math.sin(u * TAU * 0.5) * 4;
    },
  },
  {
    id: "cover-ring",
    name: "Cover Ring",
    category: "3d",
    description: "Flat cards rotate around one full 360° tilted 3D ring.",
    media: true, slots: 8, minSlots: 4, maxSlots: 16,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("cardSize", "Card size", 16, 100, 1, 37, "%"), c("ringSize", "Ring size", 50, 400, 1, 131, "%"), c("tilt", "Tilt", -60, 60, 1, 0, "°"), c("perspective", "Perspective", 0, 100, 5, 55, "%"), c("backFade", "Back fade", 0, 90, 5, 55, "%"), c("offsetX", "X", -50, 50, 1, 0, "%"), c("offsetY", "Y", -50, 50, 1, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = Math.max(1, cards.length);
      const st = stage(ctx, 6);
      const cardW = st.unit * (p.cardSize / 100);
      const ring = (Math.min(st.content.w, st.content.h) / 2) * (p.ringSize / 100);
      const tilt = (p.tilt || 0) * DEG;
      const cosT = Math.cos(tilt), sinT = Math.sin(tilt);
      const persp = clamp(p.perspective, 0, 100);
      cameraAtDistance(ctx, Math.max(1, ring * (8 - 5.6 * (persp / 100))));
      const back = 1 - clamp(p.backFade, 0, 90) / 100;
      const { index, local } = stepIndex(u, n);
      const eased = easeInOut(clamp(local / 0.55, 0, 1));
      const spin = (TAU * (index + eased)) / n;
      const zeta = (TAU * 0.1) / n;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const base = spin + (TAU * i) / n;
        const phi = base + zeta * Math.sin(base) * Math.sin(base);
        const so = Math.sin(phi), co = Math.cos(phi);
        const depth = co;
        const x = ring * so;
        const y = -ring * co * sinT;
        const z = ring * co * cosT;
        let nx = so, ny = -co * sinT, nz = co * cosT;
        const ux = 0, uy = cosT, uz = sinT;
        let rx = uy * nz - uz * ny;
        let ry = uz * nx - ux * nz;
        let rz = ux * ny - uy * nx;
        if (depth < 0) {
          rx = -rx;
          ry = -ry;
          rz = -rz;
          nx = -nx;
          ny = -ny;
          nz = -nz;
        }
        card.group.position.set(x, y, z);
        setBasis(card, rx, ry, rz, ux, uy, uz, nx, ny, nz);
        card.group.scale.set(cardW / 100 / 1.6, cardW / 100, 1);
        const a = clamp((depth + 0.3) / 0.6, 0, 1);
        card.opacity = back + (1 - back) * a;
        card.shadowOpacity = card.opacity;
        card.visible = true;
      }
    },
  },
  {
    id: "cover-ring-vertical",
    name: "Cover Ring Vertical",
    category: "3d",
    description: "A vertical wheel of cards spins in place, each card rotating with the rim.",
    media: true, slots: 10, minSlots: 5, maxSlots: 26,
    controls: [c("padding", "Padding", 0, 20, 0.5, 6, "%"), c("cornerRadius", "Corner radius", 0, 12, 0.5, 3, "%"), c("glassSize", "Size", 20, 200, 1, 60, "%"), c("glassWidth", "Width", 1, 25, 0.5, 8, "%"), c("glassStrength", "Refraction", 0, 100, 1, 60, "%"), c("glassDispersion", "Dispersion", 0, 100, 1, 50, "%"), c("cardSize", "Card size", 16, 100, 1, 37, "%"), c("ringSize", "Ring size", 50, 400, 1, 131, "%"), c("rotate", "Rotate", -60, 60, 1, 0, "°"), c("tilt", "Tilt", -60, 60, 1, 0, "°"), c("perspective", "Perspective", 0, 100, 5, 55, "%"), c("backFade", "Back fade", 0, 90, 5, 55, "%"), c("offsetX", "X", -50, 50, 1, 0, "%"), c("offsetY", "Y", -50, 50, 1, 0, "%")],
    update(ctx) {
      const { cards, p, u } = ctx;
      const n = cards.length;
      const a0 = u * TAU * p.speed;
      for (let i = 0; i < n; i++) {
        const card = cards[i];
        const a = a0 + (i / n) * TAU;
        const x = Math.sin(a) * p.radius;
        const y = Math.cos(a) * p.radius;
        const z = Math.sin(a) * p.skew + (i % 2 ? 0.08 : -0.08);
        card.group.position.set(x, y, z);
        card.group.rotation.set(0, 0, -a);
        const low = clamp(y / p.radius * 0.5 + 0.5, 0, 1);
        card.group.scale.setScalar(p.cardSize);
        card.opacity = lerp(0.55, 1, low);
      }
    },
  },
];
