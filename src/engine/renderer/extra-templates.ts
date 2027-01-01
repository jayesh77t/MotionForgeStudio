/**
 * Extra canvas templates that follow the same render contract as the animos engine:
 *   render({ ctx, t, width, height, params, images, background })
 * t is loop progress in [0, 1). All animations are seamless loops.
 */

type Ctx = CanvasRenderingContext2D;

const TAU = Math.PI * 2;

function num(p: any, key: string, def: number): number {
  const v = p?.[key];
  const n = typeof v === "number" ? v : parseFloat(v);
  return Number.isFinite(n) ? n : def;
}

function str(p: any, key: string, def: string): string {
  const v = p?.[key];
  return typeof v === "string" && v ? v : def;
}

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function lerp(a: number, b: number, x: number): number {
  return a + (b - a) * x;
}

function ease(x: number): number {
  const c = clamp01(x);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function aspectNumber(value: string): number {
  if (!value || value === "auto") return 1;
  const parts = value.split(":");
  const a = Number(parts[0]);
  const b = Number(parts[1]);
  if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) return 1;
  return a / b;
}

function contentRect(width: number, height: number, p: any) {
  const m = Math.min(width, height);
  const pad = m * num(p, "padding", 6) / 100;
  return { x: pad, y: pad, w: Math.max(1, width - pad * 2), h: Math.max(1, height - pad * 2), m };
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function drawImageIn(ctx: Ctx, img: CanvasImageSource | undefined, x: number, y: number, w: number, h: number, radius: number, alpha = 1) {
  if (w <= 0 || h <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  roundRect(ctx, x, y, w, h, radius);
  ctx.clip();
  if (img) {
    const iw = (img as HTMLImageElement).naturalWidth || (img as HTMLVideoElement).videoWidth || (img as HTMLCanvasElement).width || 1;
    const ih = (img as HTMLImageElement).naturalHeight || (img as HTMLVideoElement).videoHeight || (img as HTMLCanvasElement).height || 1;
    const scale = Math.max(w / iw, h / ih);
    const sw = w / scale;
    const sh = h / scale;
    ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
  } else {
    ctx.fillStyle = "#1b1d23";
    ctx.fillRect(x, y, w, h);
  }
  ctx.restore();
}

function drawBackdrop(ctx: Ctx, width: number, height: number, p: any, background: CanvasImageSource | null | undefined) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = str(p, "background", "#101014");
  ctx.fillRect(0, 0, width, height);
  const type = str(p, "backgroundType", "color");
  if (type === "gradient") {
    try {
      const raw = str(p, "backgroundGradientCustom", "");
      const parsed = raw ? JSON.parse(raw) : null;
      const stops: { at: number; color: string }[] = parsed && Array.isArray(parsed.stops) ? parsed.stops : [];
      if (stops.length >= 2) {
        let grad: CanvasGradient;
        if (parsed.radial) {
          grad = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, Math.hypot(width, height) / 2);
        } else {
          const a = (Number(parsed.angle) || 0) * Math.PI / 180;
          const r = (Math.abs(Math.cos(a)) * width + Math.abs(Math.sin(a)) * height) / 2;
          const dx = Math.cos(a) * r;
          const dy = Math.sin(a) * r;
          grad = ctx.createLinearGradient(width / 2 - dx, height / 2 - dy, width / 2 + dx, height / 2 + dy);
        }
        for (const s of stops) grad.addColorStop(clamp01(Number(s.at) || 0), String(s.color));
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }
    } catch {
      /* keep flat colour */
    }
  } else if ((type === "image" || type === "preset") && background) {
    drawImageIn(ctx, background, 0, 0, width, height, 0);
  }
  ctx.restore();
}

interface RenderArg {
  ctx: Ctx;
  t: number;
  width: number;
  height: number;
  params: Record<string, any>;
  images: (CanvasImageSource | undefined)[];
  background?: CanvasImageSource | null;
}

function shadow(ctx: Ctx, x: number, y: number, w: number, h: number, radius: number, strength: number) {
  if (strength <= 0) return;
  ctx.save();
  ctx.shadowColor = `rgba(0,0,0,${Math.min(0.55, 0.4 * strength)})`;
  ctx.shadowBlur = Math.max(8, Math.min(w, h) * 0.14 * strength);
  ctx.shadowOffsetY = Math.max(4, Math.min(w, h) * 0.06 * strength);
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  roundRect(ctx, x, y, w, h, radius);
  ctx.fill();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* 1. Halo Ring (Orbit)                                                */
/* ------------------------------------------------------------------ */
function renderHaloRing({ ctx, t, width, height, params, images, background }: RenderArg) {
  drawBackdrop(ctx, width, height, params, background);
  const c = contentRect(width, height, params);
  const cx = c.x + c.w / 2;
  const cy = c.y + c.h / 2;
  const unit = Math.min(c.w, c.h);
  const rx = c.w * num(params, "ringSize", 78) / 100 * 0.46;
  const ry = rx * Math.cos(num(params, "tilt", 30) * Math.PI / 180);
  const ar = aspectNumber(str(params, "cardAspect", "1:1"));
  const base = unit * num(params, "cardSize", 17) / 100;
  const cw = ar >= 1 ? base : base * ar;
  const ch = ar >= 1 ? base / ar : base;
  const radius = unit * num(params, "cornerRadius", 3) / 100;
  const n = Math.max(3, images.length || 8);
  const spin = t * TAU;
  const items: { i: number; depth: number; x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const a = spin + (i / n) * TAU;
    const depth = (Math.sin(a) + 1) / 2;
    items.push({ i, depth, x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
  }
  items.sort((a, b) => a.depth - b.depth);
  for (const it of items) {
    const scale = lerp(0.55, 1.16, ease(it.depth));
    const w = cw * scale;
    const h = ch * scale;
    const x = it.x - w / 2;
    const y = it.y - h / 2;
    shadow(ctx, x, y, w, h, radius * scale, 0.35 + it.depth * 0.65);
    drawImageIn(ctx, images[it.i % images.length], x, y, w, h, radius * scale, lerp(0.42, 1, it.depth));
  }
}

/* ------------------------------------------------------------------ */
/* 2. Mosaic Flip (Grid)                                               */
/* ------------------------------------------------------------------ */
function renderMosaicFlip({ ctx, t, width, height, params, images, background }: RenderArg) {
  drawBackdrop(ctx, width, height, params, background);
  const c = contentRect(width, height, params);
  const n = Math.max(4, images.length || 9);
  const cols = Math.max(2, Math.ceil(Math.sqrt(n)));
  const rows = Math.max(1, Math.ceil(n / cols));
  const gap = c.m * num(params, "gap", 2.5) / 100;
  const cw = (c.w - gap * (cols - 1)) / cols;
  const ch = (c.h - gap * (rows - 1)) / rows;
  const radius = Math.min(cw, ch) * num(params, "cornerRadius", 4) / 100 * 2.2;
  const spin = num(params, "flipSpeed", 1);
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / cols);
    const col = i % cols;
    const x = c.x + col * (cw + gap);
    const y = c.y + r * (ch + gap);
    const phase = (((t * spin + (r + col) / (rows + cols)) % 1) + 1) % 1;
    const raw = Math.cos(phase * TAU);
    const sx = Math.max(0.06, Math.abs(raw));
    const showNext = raw < 0;
    const imgIdx = showNext ? (i + 1) % images.length : i % images.length;
    const lift = Math.sin(phase * Math.PI) * c.m * 0.012;
    ctx.save();
    ctx.translate(x + cw / 2, y + ch / 2 - lift);
    ctx.scale(sx, 1);
    shadow(ctx, -cw / 2, -ch / 2, cw, ch, radius, 0.35 + 0.45 * Math.sin(phase * Math.PI));
    drawImageIn(ctx, images[imgIdx], -cw / 2, -ch / 2, cw, ch, radius, 1);
    ctx.restore();
  }
}

/* ------------------------------------------------------------------ */
/* 4. Lens Spotlight (Spotlight)                                       */
/* ------------------------------------------------------------------ */
function renderLensSpotlight({ ctx, t, width, height, params, images, background }: RenderArg) {
  drawBackdrop(ctx, width, height, params, background);
  const c = contentRect(width, height, params);
  const unit = Math.min(c.w, c.h);
  const n = Math.max(3, images.length || 6);
  const cx = c.x + c.w / 2;
  const cy = c.y + c.h / 2;
  const ar = aspectNumber(str(params, "cardAspect", "4:5"));
  const base = unit * num(params, "cardSize", 46) / 100;
  const cw = ar >= 1 ? base : base * ar;
  const ch = ar >= 1 ? base / ar : base;
  const spacing = cw * num(params, "spacing", 46) / 100;
  const radius = unit * num(params, "cornerRadius", 3) / 100;
  const offset = t * n;
  const list: { i: number; rel: number }[] = [];
  for (let i = 0; i < n; i++) {
    let rel = (((i - offset) % n) + n) % n;
    if (rel > n / 2) rel -= n;
    if (Math.abs(rel) <= 3.2) list.push({ i, rel });
  }
  list.sort((a, b) => Math.abs(b.rel) - Math.abs(a.rel));
  for (const it of list) {
    const dist = Math.abs(it.rel);
    const focus = clamp01(1 - dist * 0.6);
    const scale = lerp(0.42, 1, ease(focus));
    const w = cw * scale;
    const h = ch * scale;
    const x = cx + it.rel * spacing - w / 2;
    const y = cy + dist * dist * unit * 0.012 - h / 2;
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(it.rel * 0.035);
    shadow(ctx, -w / 2, -h / 2, w, h, radius * scale, 0.25 + focus * 0.75);
    drawImageIn(ctx, images[it.i % images.length], -w / 2, -h / 2, w, h, radius * scale, lerp(0.35, 1, ease(clamp01(1 - dist / 3))));
    ctx.restore();
  }
}

/* ------------------------------------------------------------------ */
/* 5. Cascade Fan (Stack)                                              */
/* ------------------------------------------------------------------ */
function renderCascadeFan({ ctx, t, width, height, params, images, background }: RenderArg) {
  drawBackdrop(ctx, width, height, params, background);
  const c = contentRect(width, height, params);
  const unit = Math.min(c.w, c.h);
  const n = Math.max(3, images.length || 6);
  const ar = aspectNumber(str(params, "cardAspect", "4:5"));
  const base = unit * num(params, "cardSize", 26) / 100;
  const cw = ar >= 1 ? base : base * ar;
  const ch = ar >= 1 ? base / ar : base;
  const radius = unit * num(params, "cornerRadius", 3) / 100;
  const originX = c.x + c.w / 2;
  const originY = c.y + c.h * 0.98;
  const orbit = unit * num(params, "fanRadius", 70) / 100;
  const list: { i: number; p: number; angle: number }[] = [];
  for (let i = 0; i < n; i++) {
    const p = (((t + i / n) % 1) + 1) % 1;
    list.push({ i, p, angle: lerp(-1.02, 1.02, p) });
  }
  // Draw cards that are farther along the arc first so near cards stay on top.
  list.sort((a, b) => b.p - a.p);
  for (const it of list) {
    const arc = Math.sin(it.p * Math.PI);
    const alpha = clamp01(arc * 5);
    if (alpha < 0.02) continue;
    const scale = lerp(0.8, 1, arc);
    const w = cw * scale;
    const h = ch * scale;
    const cx = originX + Math.sin(it.angle) * orbit;
    const cy = originY - Math.cos(it.angle) * orbit * 0.78 - arc * unit * 0.02;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(it.angle * 0.36);
    shadow(ctx, -w / 2, -h / 2, w, h, radius * scale, 0.5 * alpha);
    drawImageIn(ctx, images[it.i % images.length], -w / 2, -h / 2, w, h, radius * scale, alpha);
    ctx.restore();
  }
}

/* ------------------------------------------------------------------ */
/* 6. Ribbon Flow (Carousel & Flow)                                    */
/* ------------------------------------------------------------------ */
function renderRibbonFlow({ ctx, t, width, height, params, images, background }: RenderArg) {
  drawBackdrop(ctx, width, height, params, background);
  const c = contentRect(width, height, params);
  const unit = Math.min(c.w, c.h);
  const ar = aspectNumber(str(params, "cardAspect", "4:3"));
  const gap = unit * num(params, "gap", 3) / 100;
  const rowH = (c.h - gap) / 2;
  const cw = rowH * ar;
  const step = cw + gap;
  const n = Math.max(3, images.length || 6);
  const radius = unit * num(params, "cornerRadius", 3) / 100;
  const bob = unit * num(params, "wave", 2) / 100;
  for (let r = 0; r < 2; r++) {
    const count = Math.max(n, Math.ceil(c.w / step) + 2);
    const span = step * count;
    const dir = r === 0 ? 1 : -1;
    const shift = ((t * span * dir) % span + span) % span;
    const y = c.y + r * (rowH + gap);
    for (let j = -1; j < count; j++) {
      let x = c.x + j * step + shift - step;
      if (x > c.x + c.w + step) continue;
      if (x + cw < c.x - step) continue;
      const idx = (j - r * 2) % n;
      const wrapped = images[((idx % n) + n) % n];
      const yy = y + Math.sin(TAU * (t + (j + r * 3) / count)) * bob;
      const visibleX = Math.max(c.x, x);
      const visibleW = Math.min(c.x + c.w, x + cw) - visibleX;
      if (visibleW <= 0) continue;
      ctx.save();
      roundRect(ctx, c.x, c.y, c.w, c.h, radius);
      ctx.clip();
      shadow(ctx, x, yy, cw, rowH, radius, 0.45);
      drawImageIn(ctx, wrapped, x, yy, cw, rowH, radius, 1);
      ctx.restore();
    }
  }
}

/* ------------------------------------------------------------------ */
/* 7. Wave Grid (Grid)                                                 */
/* ------------------------------------------------------------------ */
function renderWaveGrid({ ctx, t, width, height, params, images, background }: RenderArg) {
  drawBackdrop(ctx, width, height, params, background);
  const c = contentRect(width, height, params);
  const n = Math.max(4, images.length || 9);
  const cols = Math.max(2, Math.round(num(params, "columns", Math.ceil(Math.sqrt(n)))));
  const rows = Math.max(1, Math.ceil(n / cols));
  const gap = c.m * num(params, "gap", 3) / 100;
  const cw = (c.w - gap * (cols - 1)) / cols;
  const ch = (c.h - gap * (rows - 1)) / rows;
  const radius = Math.min(cw, ch) * num(params, "cornerRadius", 4) / 100 * 2.2;
  const amp = c.m * num(params, "amplitude", 4) / 100;
  const cycles = Math.max(1, Math.round(num(params, "cycles", 1)));
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / cols);
    const col = i % cols;
    const phase = TAU * (t * cycles + (r + col) / (rows + cols));
    const dy = Math.sin(phase) * amp;
    const sc = 1 + Math.sin(phase + Math.PI / 2) * 0.035;
    const w = cw * sc;
    const h = ch * sc;
    const x = c.x + col * (cw + gap) + (cw - w) / 2;
    const y = c.y + r * (ch + gap) + (ch - h) / 2 + dy;
    shadow(ctx, x, y, w, h, radius * sc, 0.5);
    drawImageIn(ctx, images[i % images.length], x, y, w, h, radius * sc, 1);
  }
}

/* ------------------------------------------------------------------ */
/* 8. Curtain Reveal (Reveal & Wipe)                                   */
/* ------------------------------------------------------------------ */
function renderCurtainReveal({ ctx, t, width, height, params, images, background }: RenderArg) {
  drawBackdrop(ctx, width, height, params, background);
  const c = contentRect(width, height, params);
  const n = Math.max(3, images.length || 6);
  const cols = Math.max(3, Math.round(num(params, "columns", 5)));
  const gap = c.w * num(params, "gap", 1) / 100;
  const cw = (c.w - gap * (cols - 1)) / cols;
  const radius = c.m * num(params, "cornerRadius", 3) / 100;
  const depth = num(params, "reveal", 70) / 100;
  for (let i = 0; i < cols; i++) {
    const phase = (((t + i / cols) % 1) + 1) % 1;
    const open = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(phase * TAU));
    const x = c.x + i * (cw + gap);
    const hFull = c.h;
    const h = hFull * lerp(1 - depth, 1, open);
    const y = c.y + (hFull - h) * (0.5 + 0.15 * Math.sin(phase * TAU));
    const img = images[i % n];
    const zoom = lerp(1.12, 1.0, open);
    ctx.save();
    roundRect(ctx, x, c.y, cw, c.h, radius);
    ctx.clip();
    shadow(ctx, x, y, cw, h, radius, 0.5);
    const w = cw * zoom;
    const hh = h * zoom;
    drawImageIn(ctx, img, x - (w - cw) / 2, y - (hh - h) / 2, w, hh, radius, 1);
    ctx.restore();
  }
}

function wrapRel(x: number, period: number): number {
  let r = ((x % period) + period) % period;
  if (r > period / 2) r -= period;
  return r;
}

function highlightBox(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, strength: number) {
  if (strength <= 0.02) return;
  ctx.save();
  ctx.shadowColor = `rgba(255,255,255,${0.45 * strength})`;
  ctx.shadowBlur = Math.min(w, h) * 0.16 * strength;
  ctx.strokeStyle = `rgba(255,255,255,${0.92 * strength})`;
  ctx.lineWidth = Math.max(2, Math.min(w, h) * 0.022);
  roundRect(ctx, x, y, w, h, r);
  ctx.stroke();
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* 8. Card Dance (Grid) - After Effects Card Dance style               */
/* ------------------------------------------------------------------ */
function renderCardDance({ ctx, t, width, height, params, images, background }: RenderArg) {
  drawBackdrop(ctx, width, height, params, background);
  const c = contentRect(width, height, params);
  const len = images.length;
  const n = Math.max(4, len || 8);
  const cols = Math.max(2, Math.min(6, Math.round(num(params, "columns", 4))));
  const rows = Math.max(1, Math.ceil(n / cols));
  const gap = c.m * num(params, "gap", 2) / 100;
  const lift = c.m * num(params, "lift", 6) / 100;
  const radius = c.m * num(params, "cornerRadius", 3) / 100;
  const speed = Math.max(1, Math.round(num(params, "dances", 1)));
  const cw = (c.w - gap * (cols - 1)) / cols;
  const chh = (c.h - gap * (rows - 1)) / rows;
  const img = (k: number) => (len ? images[((k % len) + len) % len] : undefined);

  const items: { i: number; col: number; row: number; wave: number }[] = [];
  for (let i = 0; i < n; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const phase = t * speed * TAU + col * 0.85 + row * 1.35;
    items.push({ i, col, row, wave: Math.sin(phase) });
  }
  // Far (low) cards first, lifted cards on top for depth.
  items.sort((a, b) => a.wave - b.wave);
  for (const it of items) {
    const d = (0.5 + 0.5 * it.wave);
    const scale = lerp(0.84, 1.08, ease(d));
    const w = cw * scale;
    const h = chh * scale;
    const x = c.x + it.col * (cw + gap) + cw / 2;
    const y = c.y + it.row * (chh + gap) + chh / 2 - it.wave * lift;
    const rot = Math.sin(t * speed * TAU + it.col * 0.85 + it.row * 1.35 + 0.7) * 0.055;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    shadow(ctx, -w / 2, -h / 2, w, h, radius * scale, 0.3 + d * 0.55);
    drawImageIn(ctx, img(it.i), -w / 2, -h / 2, w, h, radius * scale, lerp(0.72, 1, d));
    ctx.restore();
  }
}

/* ------------------------------------------------------------------ */
/* 9. Card Wipe (Reveal) - After Effects Card Wipe style               */
/* ------------------------------------------------------------------ */
function renderCardWipe({ ctx, t, width, height, params, images, background }: RenderArg) {
  drawBackdrop(ctx, width, height, params, background);
  const c = contentRect(width, height, params);
  const len = images.length;
  const n = Math.max(4, len || 9);
  const cols = Math.max(2, Math.min(6, Math.round(num(params, "columns", 3))));
  const rows = Math.max(1, Math.ceil(n / cols));
  const gap = c.m * num(params, "gap", 1.5) / 100;
  const radius = c.m * num(params, "cornerRadius", 3) / 100;
  const speed = Math.max(1, Math.round(num(params, "flips", 1)));
  const spread = num(params, "spread", 55) / 100;
  const cw = (c.w - gap * (cols - 1)) / cols;
  const chh = (c.h - gap * (rows - 1)) / rows;
  const img = (k: number) => (len ? images[((k % len) + len) % len] : undefined);

  for (let i = 0; i < n; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const delay = ((col + row) / Math.max(1, cols + rows - 1)) * spread;
    const phase = ((((t * speed + delay) % 1) + 1) % 1);
    const ang = phase * TAU;
    const cs = Math.cos(ang);
    const sy = Math.max(0.04, Math.abs(cs));
    const showBack = cs < 0;
    const edge = 1 - sy;
    const cx = c.x + col * (cw + gap) + cw / 2;
    const cy = c.y + row * (chh + gap) + chh / 2;
    ctx.save();
    ctx.translate(cx, cy);
    shadow(ctx, -cw / 2, -chh / 2, cw, chh * sy, radius, 0.3 + edge * 0.5);
    ctx.scale(1, sy);
    drawImageIn(ctx, img(showBack ? i + 1 : i), -cw / 2, -chh / 2, cw, chh, radius / Math.max(0.2, sy), lerp(1, 0.78, edge));
    ctx.restore();
  }
}

/* ------------------------------------------------------------------ */
/* 10. Card Orbit 3D (Carousel) - After Effects 3D carousel style      */
/* ------------------------------------------------------------------ */
function renderCardOrbit3D({ ctx, t, width, height, params, images, background }: RenderArg) {
  drawBackdrop(ctx, width, height, params, background);
  const c = contentRect(width, height, params);
  const cx = c.x + c.w / 2;
  const cy = c.y + c.h / 2;
  const unit = Math.min(c.w, c.h);
  const len = images.length;
  const n = Math.max(4, len || 8);
  const ar = aspectNumber(str(params, "cardAspect", "4:5"));
  const base = unit * num(params, "cardSize", 32) / 100;
  const cw = ar >= 1 ? base : base * ar;
  const chh = ar >= 1 ? base / ar : base;
  const radius = unit * num(params, "cornerRadius", 3) / 100 * 1.2;
  const orbit = Math.min(c.w * 0.48, c.w * num(params, "orbit", 58) / 100);
  const img = (k: number) => (len ? images[((k % len) + len) % len] : undefined);

  const items: { i: number; z: number; x: number; face: number }[] = [];
  for (let i = 0; i < n; i++) {
    const a = t * TAU + (i / n) * TAU;
    const z = Math.cos(a);
    items.push({ i, z, x: Math.sin(a) * orbit, face: Math.abs(z) });
  }
  items.sort((a, b) => a.z - b.z);
  for (const it of items) {
    const depth = (it.z + 1) / 2;
    const scale = lerp(0.62, 1, ease(depth));
    const w = cw * scale * Math.max(0.16, it.face);
    const h = chh * scale;
    const x = cx + it.x;
    const y = cy - it.z * unit * 0.035;
    const hi = clamp01((it.z - 0.86) / 0.12);
    ctx.save();
    ctx.translate(x, y);
    shadow(ctx, -w / 2, -h / 2, w, h, radius * scale, 0.25 + depth * 0.65);
    drawImageIn(ctx, img(it.i), -w / 2, -h / 2, w, h, radius * scale, lerp(0.35, 1, depth));
    if (hi > 0.02) {
      ctx.save();
      ctx.scale(Math.max(0.2, it.face), 1);
      roundRect(ctx, -cw * scale / 2, -h / 2, cw * scale, h, radius * scale);
      ctx.restore();
      highlightBox(ctx, -w / 2, -h / 2, w, h, radius * scale, hi);
    }
    ctx.restore();
  }
}

/* ------------------------------------------------------------------ */
/* 11. Card Tilt (3D) - After Effects 3D card tilt + gloss style       */
/* ------------------------------------------------------------------ */
function renderCardTilt({ ctx, t, width, height, params, images, background }: RenderArg) {
  drawBackdrop(ctx, width, height, params, background);
  const c = contentRect(width, height, params);
  const cx = c.x + c.w / 2;
  const cy = c.y + c.h / 2;
  const unit = Math.min(c.w, c.h);
  const len = images.length;
  const n = Math.max(1, len || 6);
  const ar = aspectNumber(str(params, "cardAspect", "4:5"));
  let base = unit * num(params, "cardSize", 64) / 100;
  const maxW = c.w * 0.86;
  const maxH = c.h * 0.88;
  const cw0 = ar >= 1 ? base : base * ar;
  const ch0 = ar >= 1 ? base / ar : base;
  const fit = Math.min(1, maxW / cw0, maxH / ch0);
  base *= fit;
  const cw = ar >= 1 ? base : base * ar;
  const chh = ar >= 1 ? base / ar : base;
  const radius = unit * num(params, "cornerRadius", 3.5) / 100 * 1.4;
  const tiltDeg = num(params, "tilt", 16) * Math.PI / 180;
  const gloss = clamp01(num(params, "gloss", 60) / 100);
  const angleY = Math.sin(t * TAU) * tiltDeg;
  const angleX = Math.sin(t * TAU + 1.2) * tiltDeg * 0.42;
  const img = (k: number) => (len ? images[((k % len) + len) % len] : undefined);

  // Photo crossfade between slots across the loop.
  const pos = t * n;
  const i0 = Math.floor(pos) % n;
  const frac = pos - Math.floor(pos);
  const fade = ease(clamp01((frac - 0.78) / 0.22));
  const i1 = (i0 + 1) % n;

  ctx.save();
  ctx.translate(cx + Math.sin(t * TAU) * unit * 0.012, cy + Math.cos(t * TAU) * unit * 0.018);
  ctx.rotate(Math.sin(t * TAU + 0.4) * 0.035);
  ctx.transform(Math.max(0.5, Math.cos(angleY)), 0, 0, Math.max(0.7, Math.cos(angleX)), 0, 0);
  shadow(ctx, -cw / 2, -chh / 2, cw, chh, radius, 0.9);
  ctx.save();
  roundRect(ctx, -cw / 2, -chh / 2, cw, chh, radius);
  ctx.clip();
  const zoom = 1.12;
  const px = -Math.sin(t * TAU + 0.5) * cw * 0.035;
  const py = Math.cos(t * TAU + 0.8) * chh * 0.025;
  const zw = cw * zoom;
  const zh = chh * zoom;
  drawImageIn(ctx, img(i0), -zw / 2 + px, -zh / 2 + py, zw, zh, radius, 1);
  if (fade > 0.001) drawImageIn(ctx, img(i1), -zw / 2 + px, -zh / 2 + py, zw, zh, radius, fade);
  // Glossy light sweep across the card.
  if (gloss > 0.01) {
    const sx = lerp(-cw * 1.1, cw * 1.1, t);
    const band = cw * 0.22;
    ctx.save();
    ctx.translate(sx, 0);
    ctx.rotate(-0.42);
    const g = ctx.createLinearGradient(-band, 0, band, 0);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.5, `rgba(255,255,255,${0.22 * gloss})`);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-band, -chh * 1.6, band * 2, chh * 3.2);
    ctx.restore();
  }
  ctx.restore();
  highlightBox(ctx, -cw / 2, -chh / 2, cw, chh, radius, 0.85);
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Param sets + template registry                                      */
/* ------------------------------------------------------------------ */
function control(id: string, label: string, def: number, min: number, max: number, step = 1, unit?: string) {
  return { type: "number", id, label, default: def, min, max, step, unit };
}
function select(id: string, label: string, def: string, options: string[]) {
  return { type: "select", id, label, default: def, options: options.map((value) => ({ value, label: value })) };
}

const CARD_ASPECTS = ["auto", "1:1", "4:3", "3:4", "4:5", "16:9", "9:16"];

export const EXTRA_TEMPLATES: any[] = [
  {
    id: "halo-ring",
    name: "Halo Ring",
    description: "Cards orbit a tilted halo; near cards grow and far cards fade for depth.",
    slotCount: 8,
    slotRange: { min: 4, max: 16 },
    defaultDuration: 10,
    params: [
      control("padding", "Padding", 6, 0, 20, 0.5, "%"),
      control("ringSize", "Ring size", 78, 45, 96, 1, "%"),
      control("tilt", "Ring tilt", 30, -30, 65, 1, "°"),
      control("cardSize", "Card size", 17, 8, 34, 1, "%"),
      control("cornerRadius", "Corner radius", 3, 0, 12, 0.5, "%"),
      select("cardAspect", "Card ratio", "1:1", CARD_ASPECTS),
    ],
    render: renderHaloRing,
  },
  {
    id: "mosaic-flip",
    name: "Mosaic Flip",
    description: "A grid of tiles flips in a diagonal wave, swapping photos as each tile turns.",
    slotCount: 9,
    slotRange: { min: 4, max: 24 },
    defaultDuration: 8,
    params: [
      control("padding", "Padding", 6, 0, 20, 0.5, "%"),
      control("gap", "Gap", 2.5, 0, 10, 0.25, "%"),
      control("cornerRadius", "Corner radius", 4, 0, 14, 0.5, "%"),
      control("flipSpeed", "Flips per loop", 1, 1, 3, 1),
    ],
    render: renderMosaicFlip,
  },
    {
    id: "lens-spotlight",
    name: "Lens Spotlight",
    description: "A sliding row keeps one card sharp and centered while neighbors shrink and fade.",
    slotCount: 6,
    slotRange: { min: 3, max: 12 },
    defaultDuration: 10,
    params: [
      control("padding", "Padding", 6, 0, 20, 0.5, "%"),
      control("cardSize", "Card size", 46, 20, 72, 1, "%"),
      control("spacing", "Spacing", 46, 25, 85, 1, "%"),
      control("cornerRadius", "Corner radius", 3, 0, 12, 0.5, "%"),
      select("cardAspect", "Card ratio", "4:5", CARD_ASPECTS),
    ],
    render: renderLensSpotlight,
  },
  {
    id: "cascade-fan",
    name: "Cascade Fan",
    description: "Cards sweep through a fan arc from left to right and loop without a seam.",
    slotCount: 6,
    slotRange: { min: 3, max: 12 },
    defaultDuration: 9,
    params: [
      control("padding", "Padding", 6, 0, 20, 0.5, "%"),
      control("cardSize", "Card size", 26, 12, 50, 1, "%"),
      control("fanRadius", "Fan radius", 70, 40, 90, 1, "%"),
      control("cornerRadius", "Corner radius", 3, 0, 12, 0.5, "%"),
      select("cardAspect", "Card ratio", "4:5", CARD_ASPECTS),
    ],
    render: renderCascadeFan,
  },
  {
    id: "ribbon-flow",
    name: "Ribbon Flow",
    description: "Two photo ribbons glide in opposite directions with a gentle wave.",
    slotCount: 6,
    slotRange: { min: 4, max: 16 },
    defaultDuration: 10,
    params: [
      control("padding", "Padding", 6, 0, 20, 0.5, "%"),
      control("gap", "Gap", 3, 0, 10, 0.25, "%"),
      control("cornerRadius", "Corner radius", 3, 0, 12, 0.5, "%"),
      control("wave", "Wave", 2, 0, 8, 0.25, "%"),
      select("cardAspect", "Card ratio", "4:3", CARD_ASPECTS),
    ],
    render: renderRibbonFlow,
  },
  {
    id: "wave-grid",
    name: "Wave Grid",
    description: "A clean photo grid breathes in a smooth, staggered up-and-down wave.",
    slotCount: 9,
    slotRange: { min: 4, max: 24 },
    defaultDuration: 8,
    params: [
      control("padding", "Padding", 6, 0, 20, 0.5, "%"),
      control("columns", "Columns", 3, 2, 6, 1),
      control("gap", "Gap", 3, 0, 10, 0.25, "%"),
      control("amplitude", "Amplitude", 4, 0, 12, 0.5, "%"),
      control("cornerRadius", "Corner radius", 4, 0, 14, 0.5, "%"),
      control("cycles", "Waves per loop", 1, 1, 3, 1),
    ],
    render: renderWaveGrid,
  },
  {
    id: "curtain-reveal",
    name: "Curtain Reveal",
    description: "Vertical panels open and close like curtains, revealing photos in a smooth stagger.",
    slotCount: 5,
    slotRange: { min: 3, max: 12 },
    defaultDuration: 9,
    params: [
      control("padding", "Padding", 6, 0, 20, 0.5, "%"),
      control("columns", "Columns", 5, 3, 8, 1),
      control("gap", "Gap", 1, 0, 6, 0.25, "%"),
      control("reveal", "Reveal", 70, 20, 100, 1, "%"),
      control("cornerRadius", "Corner radius", 3, 0, 12, 0.5, "%"),
    ],
        render: renderCurtainReveal,
  },
  {
    id: "card-dance",
    name: "Card Dance",
    description: "Cards in a grid rise and fall in a smooth wave with depth, like the After Effects Card Dance effect.",
    slotCount: 8,
    slotRange: { min: 4, max: 16 },
    defaultDuration: 8,
    params: [
      control("padding", "Padding", 6, 0, 20, 0.5, "%"),
      control("columns", "Columns", 4, 2, 6, 1),
      control("gap", "Gap", 2, 0, 10, 0.25, "%"),
      control("lift", "Dance height", 6, 0, 16, 0.5, "%"),
      control("cornerRadius", "Corner radius", 3, 0, 12, 0.5, "%"),
      control("dances", "Dances per loop", 1, 1, 3, 1),
    ],
    render: renderCardDance,
  },
  {
    id: "card-wipe",
    name: "Card Wipe",
    description: "A grid of card tiles flips in a diagonal wipe, showing the next photo as each tile turns, like the After Effects Card Wipe effect.",
    slotCount: 9,
    slotRange: { min: 4, max: 24 },
    defaultDuration: 8,
    params: [
      control("padding", "Padding", 6, 0, 20, 0.5, "%"),
      control("columns", "Columns", 3, 2, 6, 1),
      control("gap", "Gap", 1.5, 0, 8, 0.25, "%"),
      control("cornerRadius", "Corner radius", 3, 0, 12, 0.5, "%"),
      control("flips", "Flips per loop", 1, 1, 3, 1),
      control("spread", "Wipe spread", 55, 0, 100, 1, "%"),
    ],
    render: renderCardWipe,
  },
  {
    id: "card-orbit-3d",
    name: "Card Orbit 3D",
    description: "A 3D carousel of cards turns on a round stage; the front card is big and bright and the back cards fade.",
    slotCount: 8,
    slotRange: { min: 4, max: 16 },
    defaultDuration: 10,
    params: [
      control("padding", "Padding", 6, 0, 20, 0.5, "%"),
      control("cardSize", "Card size", 32, 12, 50, 1, "%"),
      control("orbit", "Orbit width", 58, 30, 90, 1, "%"),
      control("cornerRadius", "Corner radius", 3, 0, 12, 0.5, "%"),
      select("cardAspect", "Card ratio", "4:5", CARD_ASPECTS),
    ],
    render: renderCardOrbit3D,
  },
  {
    id: "card-tilt",
    name: "Card Tilt",
    description: "One big hero card tilts in 3D with a moving photo, a soft shadow and a glossy light sweep, changing photo as it turns.",
    slotCount: 6,
    slotRange: { min: 3, max: 12 },
    defaultDuration: 9,
    params: [
      control("padding", "Padding", 6, 0, 20, 0.5, "%"),
      control("cardSize", "Card size", 64, 30, 92, 1, "%"),
      control("tilt", "Tilt", 16, 0, 30, 1, "°"),
      control("gloss", "Gloss", 60, 0, 100, 1, "%"),
      control("cornerRadius", "Corner radius", 3.5, 0, 12, 0.5, "%"),
      select("cardAspect", "Card ratio", "4:5", CARD_ASPECTS),
    ],
    render: renderCardTilt,
  },
];
