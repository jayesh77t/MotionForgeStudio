import * as THREE from "three";
import type { CardHandle, TemplateContext } from "./types";

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

export function clamp(v: number, a: number, b: number): number {
  return Math.min(b, Math.max(a, v));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Fractional part, always in [0, 1). */
export function fract(x: number): number {
  return x - Math.floor(x);
}

export function smooth(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

export function easeOut(t: number): number {
  const x = clamp(t, 0, 1);
  return 1 - Math.pow(1 - x, 3);
}

export function easeIn(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * x;
}

export function easeInOut(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutBack(t: number): number {
  const x = clamp(t, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

export function easeOutElastic(t: number): number {
  const x = clamp(t, 0, 1);
  if (x === 0 || x === 1) return x;
  return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * (TAU / 3)) + 1;
}

/** Deterministic pseudo-random in [0,1) from an integer index and salt. */
export function rand(index: number, salt = 0): number {
  const x = Math.sin(index * 127.1 + salt * 311.7 + 0.123) * 43758.5453;
  return x - Math.floor(x);
}

/** Signed deterministic value in [-1,1). */
export function srand(index: number, salt = 0): number {
  return rand(index, salt) * 2 - 1;
}

/**
 * Envelope that fades in over `inFrac`, holds, and fades out over `outFrac`.
 * `phase` is a local cycle progress in [0,1). Returns 0..1.
 */
export function windowEnv(phase: number, inFrac = 0.15, outFrac = 0.15): number {
  const p = fract(phase);
  if (p < inFrac) return smooth(p / inFrac);
  if (p > 1 - outFrac) return smooth((1 - p) / outFrac);
  return 1;
}

/**
 * Per-item local loop progress for staggered sequences.
 * `cycles` full sequence cycles per loop, `stagger` is the fraction of a cycle between items.
 * The returned progress is wrapped to [0,1) and each item is visible for `life` of the cycle.
 */
export function sequencePhase(u: number, i: number, count: number, cycles: number, stagger: number): number {
  const offset = count > 1 ? (i / count) * clamp(stagger, 0, 1) : 0;
  return fract(u * cycles - offset);
}

/** Billboarding helper: face a card toward the camera position. */
export function faceCamera(card: CardHandle, camX: number, camY: number, camZ: number): void {
  card.group.lookAt(camX, camY, camZ);
}

/** Reset helper used by templates that want a clean card state mid-loop. */
export function resetCard(card: CardHandle): void {
  card.group.position.set(0, 0, 0);
  card.group.rotation.set(0, 0, 0);
  card.group.scale.set(1, 1, 1);
  card.group.visible = true;
  card.opacity = 1;
  card.shadowOpacity = 1;
  card.visible = true;
}

/** Simple 2D value-noise-like smooth wave. */
export function wave(x: number): number {
  return Math.sin(x * TAU);
}

/** Clamp to [0,1]. */
export function sat(x: number): number {
  return clamp(x, 0, 1);
}

/** Ramp from a to b, clamped to 0..1. */
export function ramp(v: number, a: number, b: number): number {
  return b <= a ? (v >= b ? 1 : 0) : sat((v - a) / (b - a));
}

/** Positive modulo. */
export function mod(v: number, m: number): number {
  return ((v % m) + m) % m;
}

/** Index and local progress for u split into `count` equal steps. */
export function stepIndex(u: number, count: number): { index: number; local: number } {
  const s = sat(u) * count;
  let index = Math.floor(s);
  if (index >= count) index = count - 1;
  return { index, local: s - index };
}

/** Deterministic seeded PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let e = seed >>> 0;
  return () => {
    e = (e + 0x6d2b79f5) | 0;
    let s = Math.imul(e ^ (e >>> 15), 1 | e);
    s = (s + Math.imul(s ^ (s >>> 7), 61 | s)) ^ s;
    return ((s ^ (s >>> 14)) >>> 0) / 4294967296;
  };
}

/** Strong ease-out-back with overshoot. */
export function springOut(t: number): number {
  const x = sat(t);
  return 1 + 3.2 * Math.pow(x - 1, 3) + 2.2 * Math.pow(x - 1, 2);
}

/** Ease-in-exponential. */
export function easeInExpo(t: number): number {
  const x = sat(t);
  return x <= 0 ? 0 : Math.pow(2, 10 * x - 10);
}

/** Cubic-bezier easing solver, like CSS cubic-bezier(x1, y1, x2, y2). */
export function bezierEase(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const slopeX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (t: number) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let x = t;
    for (let i = 0; i < 6; i++) {
      const dx = sampleX(x) - t;
      if (Math.abs(dx) < 1e-5) break;
      const d = slopeX(x);
      if (Math.abs(d) < 1e-6) break;
      x -= dx / d;
    }
    return sampleY(x);
  };
}

// ---------------------------------------------------------------------------
// Layout helpers shared by the templates ported from animos.
// Coordinates are virtual pixels: 100 px = 1 world unit, Y points down.
// ---------------------------------------------------------------------------

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Stage {
  W: number;
  H: number;
  /** Pixels per 1% of the canvas short side. */
  unit: number;
  content: Rect;
  cx: number;
  cy: number;
}

export function stage(ctx: TemplateContext, paddingPct: number): Stage {
  const W = ctx.viewW * 100;
  const H = ctx.viewH * 100;
  const unit = Math.min(W, H) / 100;
  const p = unit * paddingPct;
  return { W, H, unit, content: { x: p, y: p, w: W - 2 * p, h: H - 2 * p }, cx: W / 2, cy: H / 2 };
}

/** Fit a rectangle of the given aspect ratio inside `r`, centred. */
export function fitRect(r: Rect, aspect: number): Rect {
  let w = r.w;
  let h = r.h;
  if (w / h > aspect) w = h * aspect;
  else h = w / aspect;
  return { x: r.x + (r.w - w) / 2, y: r.y + (r.h - h) / 2, w, h };
}

/** Scale a rect around its centre. */
export function scaleRect(r: Rect, s: number): Rect {
  const w = r.w * s;
  const h = r.h * s;
  return { x: r.x + (r.w - w) / 2, y: r.y + (r.h - h) / 2, w, h };
}

/** Place a flat card cell at a virtual-pixel centre. Rotation is clockwise radians. */
export function placeFlat(
  card: CardHandle,
  ctx: TemplateContext,
  cxPx: number,
  cyPx: number,
  wPx: number,
  hPx: number,
  rotation = 0,
  z = 0,
  opacity = 1,
): void {
  card.group.position.set(cxPx / 100 - ctx.viewW / 2, ctx.viewH / 2 - cyPx / 100, z);
  card.group.rotation.set(0, 0, -rotation);
  card.group.scale.set(wPx / 100 / 1.6, hPx / 100, 1);
  card.opacity = opacity;
}

const _bx = new THREE.Vector3();
const _by = new THREE.Vector3();
const _bz = new THREE.Vector3();
const _basis = new THREE.Matrix4();

/** Orient a card from its right, up and normal vectors. */
export function setBasis(
  card: CardHandle,
  rx: number, ry: number, rz: number,
  ux: number, uy: number, uz: number,
  nx: number, ny: number, nz: number,
): void {
  _bx.set(rx, ry, rz);
  _by.set(ux, uy, uz);
  _bz.set(nx, ny, nz);
  _basis.makeBasis(_bx, _by, _bz);
  card.group.quaternion.setFromRotationMatrix(_basis);
}

/** Set the camera so the visible height at z = 0 stays viewH while the camera sits E units from z = 0. */
export function cameraAtDistance(ctx: TemplateContext, E: number): void {
  ctx.cam.fovScale = (2 * Math.atan((ctx.viewH / 2) / Math.max(0.5, E))) / (45 * DEG);
}

/** Rotate a 2D vector around the origin. */
export function rot2(x: number, y: number, angle: number): [number, number] {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [x * c - y * s, x * s + y * c];
}
