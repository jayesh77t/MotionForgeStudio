import * as THREE from "three";
import type { AnimationState } from "@/types/animation";
import type { CameraPose, CardHandle, TemplateContext, TemplateDef } from "../templates/types";
import { DESIGN_HEIGHT } from "../templates/types";
import { createAnimator } from "../keyframes";
import { mapTimelineTime } from "../animation/time";
import { placeholderTexture, shadowTexture } from "../media/placeholder";

const DEG = Math.PI / 180;
const BASE_FOV = 45;
const BASE_DIST = DESIGN_HEIGHT / 2 / Math.tan((BASE_FOV * DEG) / 2);
const FOV_REF_TAN = Math.tan((BASE_FOV * DEG) / 2);
const CARD_W = 1.6;
const CARD_H = 1.0;

function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  const rr = Math.max(0.0001, Math.min(r, w / 2, h / 2));
  s.moveTo(x + rr, y);
  s.lineTo(x + w - rr, y);
  s.absarc(x + w - rr, y + rr, rr, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - rr);
  s.absarc(x + w - rr, y + h - rr, rr, 0, Math.PI / 2, false);
  s.lineTo(x + rr, y + h);
  s.absarc(x + rr, y + h - rr, rr, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + rr);
  s.absarc(x + rr, y + rr, rr, Math.PI, (Math.PI * 3) / 2, false);
  return s;
}

function cardGeometry(radius: number): THREE.ShapeGeometry {
  const geo = new THREE.ShapeGeometry(roundedRectShape(CARD_W, CARD_H, radius), 10);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) + CARD_W / 2) / CARD_W, (pos.getY(i) + CARD_H / 2) / CARD_H);
  }
  uv.needsUpdate = true;
  return geo;
}

function borderGeometry(radius: number, border: number): THREE.ShapeGeometry {
  const outer = roundedRectShape(CARD_W + border * 2, CARD_H + border * 2, radius + border);
  const hole = roundedRectShape(CARD_W, CARD_H, radius);
  outer.holes.push(new THREE.Path(hole.getPoints(10).reverse()));
  return new THREE.ShapeGeometry(outer, 10);
}

interface Card extends CardHandle {
  faceMat: THREE.MeshBasicMaterial;
  borderMat: THREE.MeshBasicMaterial;
  shadowMat: THREE.MeshBasicMaterial;
  borderMesh: THREE.Mesh;
}

export interface SceneProjectInput {
  template: TemplateDef;
  animation: AnimationState;
  cardCount: number;
  aspect: number;
}

export class SceneRenderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  private root: THREE.Group;
  private bgMesh: THREE.Mesh;
  private bgMat: THREE.MeshBasicMaterial;
  private bgImage: THREE.Texture | null = null;
  private gradientTex: THREE.Texture | null = null;
  private bgSig = "";
  private appearanceSig = "";
  private template: TemplateDef | null = null;
  private animation: AnimationState | null = null;
  private cards: Card[] = [];
  private slotCount = 0;
  private slotTextures: (THREE.Texture | null)[] = [];
  private aspect = 16 / 9;
  private faceGeo: THREE.ShapeGeometry | null = null;
  private borderGeo: THREE.ShapeGeometry | null = null;
  private geoRadius = -1;
  private geoBorder = -1;
  private shadowMap: THREE.Texture;
  private tmpVec = new THREE.Vector3();
  private framing: { zoom: number; nx: number; ny: number } = { zoom: 1, nx: 0, ny: 0 };
  private framingKey = "";
  private disposed = false;

  constructor(canvas: HTMLCanvasElement | OffscreenCanvas, antialias = true) {
    this.renderer = new THREE.WebGLRenderer({
      canvas: canvas as HTMLCanvasElement,
      antialias,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    this.renderer.setClearColor(0x000000, 1);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(BASE_FOV, 16 / 9, 0.1, 500);
    this.scene.add(this.camera);

    this.shadowMap = shadowTexture();
    this.bgMat = new THREE.MeshBasicMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      opacity: 1,
    });
    this.bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.bgMat);
    this.bgMesh.position.set(0, 0, -100);
    this.bgMesh.renderOrder = -100;
    this.bgMesh.frustumCulled = false;
    this.camera.add(this.bgMesh);

    this.root = new THREE.Group();
    this.scene.add(this.root);
  }

  setSize(width: number, height: number, pixelRatio = 1): void {
    this.renderer.setPixelRatio(Math.min(3, Math.max(0.25, pixelRatio)));
    this.renderer.setSize(width, height, false);
    this.aspect = width / Math.max(1, height);
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
  }

  setProject(input: SceneProjectInput): void {
    const cells = input.template.cells && input.template.cells > 0 ? input.template.cells : input.cardCount;
    const rebuild = !this.template || this.template.id !== input.template.id || this.cards.length !== cells;
    this.template = input.template;
    this.animation = input.animation;
    this.aspect = input.aspect;
    this.slotCount = Math.max(1, input.cardCount);
    if (rebuild) this.rebuildCards(cells);
    this.geoRadius = -1; // force geometry sync
    this.appearanceSig = "";
    this.bgSig = "";
  }

  updateAnimation(animation: AnimationState): void {
    this.animation = animation;
  }

  setCardTexture(index: number, texture: THREE.Texture | null): void {
    this.slotTextures[index] = texture;
  }

  setBackgroundImage(texture: THREE.Texture | null): void {
    if (this.bgImage === texture) return;
    this.bgImage = texture;
    this.bgSig = "";
  }

  private rebuildCards(count: number): void {
    for (const c of this.cards) {
      this.root.remove(c.group);
      c.faceMat.dispose();
      c.borderMat.dispose();
      c.shadowMat.dispose();
    }
    this.cards = [];
    for (let i = 0; i < count; i++) {
      const group = new THREE.Group();
      const shadowMat = new THREE.MeshBasicMaterial({
        map: this.shadowMap,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        color: 0x000000,
        opacity: 0.5,
      });
      const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadowMat);
      shadow.position.z = -0.06;
      shadow.renderOrder = 1;
      const faceMat = new THREE.MeshBasicMaterial({
        map: placeholderTexture(i),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      });
      const face = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), faceMat);
      face.renderOrder = 2;
      const borderMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      });
      const borderMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), borderMat);
      borderMesh.position.z = 0.004;
      borderMesh.renderOrder = 2;
      group.add(shadow, face, borderMesh);
      this.root.add(group);
      this.cards.push({
        index: i,
        group,
        face,
        shadow,
        borderMesh,
        faceMat,
        borderMat,
        shadowMat,
        opacity: 1,
        shadowOpacity: 1,
        visible: true,
      });
    }
    // Assign shared geometries (rebuilt in syncVisuals when radius changes).
    this.geoRadius = -1;
  }

  private syncVisuals(anim: AnimationState): void {
    const ap = anim.appearance;
    const radius = Math.max(0, Math.min(0.5, ap.radius));
    const border = Math.max(0, Math.min(0.12, ap.borderWidth));
    if (radius !== this.geoRadius || border !== this.geoBorder) {
      this.faceGeo?.dispose();
      this.borderGeo?.dispose();
      this.faceGeo = cardGeometry(radius);
      this.borderGeo = borderGeometry(radius, Math.max(0.0005, border));
      this.geoRadius = radius;
      this.geoBorder = border;
      for (const c of this.cards) {
        c.face.geometry = this.faceGeo;
        c.borderMesh.geometry = this.borderGeo;
      }
    }
    const sig = [ap.borderColor, ap.shadow, ap.shadowBlur, ap.shadowOffsetY, ap.backface, ap.radius, ap.borderWidth].join("|");
    if (sig !== this.appearanceSig) {
      this.appearanceSig = sig;
      for (const c of this.cards) {
        c.borderMat.color.set(ap.borderColor);
        c.borderMesh.visible = border > 0.0001;
        c.faceMat.side = ap.backface ? THREE.DoubleSide : THREE.FrontSide;
        c.faceMat.needsUpdate = true;
        const pad = 0.35 + ap.shadowBlur * 0.75;
        c.shadow.scale.set(CARD_W + pad, CARD_H + pad, 1);
        c.shadow.position.y = ap.shadowOffsetY;
      }
    }
    this.syncBackground(anim);
  }

  private syncBackground(anim: AnimationState): void {
    const bg = anim.background;
    const useImage = bg.mode === "image" && !!this.bgImage;
    const sig = useImage
      ? `image|${bg.opacity}|${this.bgImage ? this.bgImage.uuid : ""}`
      : bg.mode === "gradient"
        ? `gradient|${bg.color}|${bg.color2}|${bg.color3 ?? ""}|${bg.angle}|${bg.gradientType}|${bg.opacity}`
        : `solid|${bg.color}|${bg.opacity}`;
    if (sig === this.bgSig) return;
    this.bgSig = sig;
    this.bgMat.opacity = Math.max(0, Math.min(1, bg.opacity));
    if (useImage && this.bgImage) {
      this.bgMat.map = this.bgImage;
      this.bgMat.color.set(0xffffff);
      this.bgMat.needsUpdate = true;
      return;
    }
    if (bg.mode === "gradient") {
      const t = makeGradientTexture(bg.color, bg.color2, bg.color3, bg.angle, bg.gradientType);
      this.gradientTex?.dispose();
      this.gradientTex = t;
      this.bgMat.map = t;
      this.bgMat.color.set(0xffffff);
    } else {
      this.bgMat.map = null;
      this.bgMat.color.set(bg.color);
    }
    this.bgMat.needsUpdate = true;
  }

  /** Render one deterministic frame at the given timeline time (seconds). */
  renderAt(time: number): void {
    if (this.disposed) return;
    const anim = this.animation;
    const template = this.template;
    if (!anim || !template) return;

    this.ensureFraming();
    this.syncVisuals(anim);
    const { t, u } = mapTimelineTime(time, anim.timing);
    const animator = createAnimator(anim.tracks, time);

    // --- params (template controls + keyframe overrides)
    const p: Record<string, number> = {};
    for (const ctl of template.controls) {
      p[ctl.key] = animator("param", ctl.key, anim.params[ctl.key] ?? ctl.default);
    }

    // --- root transform
    const tr = anim.transform;
    this.root.position.set(animator("transform", "x", tr.x), animator("transform", "y", tr.y), animator("transform", "z", tr.z));
    this.root.rotation.set(
      animator("transform", "rotX", tr.rotX) * DEG,
      animator("transform", "rotY", tr.rotY) * DEG,
      animator("transform", "rotZ", tr.rotZ) * DEG,
    );
    this.root.scale.setScalar(Math.max(0.05, animator("transform", "scale", tr.scale)));

    // --- reset cards, run template
    for (const c of this.cards) {
      c.group.position.set(0, 0, 0);
      c.group.rotation.set(0, 0, 0);
      c.group.scale.set(1, 1, 1);
      c.group.visible = true;
      c.opacity = 1;
      c.shadowOpacity = 1;
      c.visible = true;
      c.slot = undefined;
    }
    const camPose: CameraPose = { distance: 1, azimuth: 0, elevation: 0, fovScale: 1, targetX: 0, targetY: 0, targetZ: 0 };
    const ctx: TemplateContext = {
      t,
      u,
      duration: anim.timing.duration,
      p,
      cards: this.cards,
      cardCount: this.cards.length,
      slotCount: this.slotCount,
      aspect: this.aspect,
      viewW: DESIGN_HEIGHT * this.aspect,
      viewH: DESIGN_HEIGHT,
      cam: camPose,
    };
    template.update(ctx);

    // --- map each cell to the texture of the image slot it shows
    for (const c of this.cards) {
      const raw = c.slot ?? c.index;
      const si = ((Math.trunc(raw) % this.slotCount) + this.slotCount) % this.slotCount;
      const tex = this.slotTextures[si] ?? placeholderTexture(si);
      if (c.faceMat.map !== tex) {
        c.faceMat.map = tex;
        c.faceMat.needsUpdate = true;
      }
    }

    // --- camera
    const cc = anim.camera;
    const persp = Math.max(5, Math.min(88, animator("camera", "perspective", cc.perspective)));
    const fov = Math.max(12, Math.min(100, (95 - persp) * camPose.fovScale));
    this.camera.fov = fov;
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
    const dist =
      BASE_DIST * (FOV_REF_TAN / Math.tan((fov * DEG) / 2)) * Math.max(0.05, camPose.distance) * Math.max(0.2, animator("camera", "distance", cc.distance));
    const az = (camPose.azimuth + animator("camera", "orbit", cc.orbit)) * DEG;
    const el = Math.max(-85, Math.min(88, camPose.elevation + animator("camera", "elevation", cc.elevation))) * DEG;
    const tx = camPose.targetX;
    const ty = camPose.targetY;
    const tz = camPose.targetZ;
    this.camera.position.set(
      tx + dist * Math.cos(el) * Math.sin(az),
      ty + dist * Math.sin(el),
      tz + dist * Math.cos(el) * Math.cos(az),
    );
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(tx, ty, tz);

    // --- static framing: centre and fit the template's default composition in the frame
    const fr = this.framing;
    if (fr.zoom !== 1 || fr.nx !== 0 || fr.ny !== 0) {
      this.camera.updateMatrixWorld(true);
      const me = this.camera.matrixWorld.elements;
      const halfH = dist * Math.tan((fov * DEG) / 2);
      const halfW = halfH * this.aspect;
      const panW = fr.nx * halfW;
      const panH = fr.ny * halfH;
      const px = me[0] * panW + me[4] * panH;
      const py = me[1] * panW + me[5] * panH;
      const pz = me[2] * panW + me[6] * panH;
      const ntx = tx + px;
      const nty = ty + py;
      const ntz = tz + pz;
      this.camera.position.x = ntx + (this.camera.position.x + px - ntx) / fr.zoom;
      this.camera.position.y = nty + (this.camera.position.y + py - nty) / fr.zoom;
      this.camera.position.z = ntz + (this.camera.position.z + pz - ntz) / fr.zoom;
      this.camera.lookAt(ntx, nty, ntz);
    }
    this.camera.rotateZ(animator("camera", "roll", cc.roll) * DEG);

    // --- background plane fills the frustum
    const bgDist = 100;
    const bh = 2 * bgDist * Math.tan((fov * DEG) / 2) * 1.04;
    // account for the background plane being a child of the camera: its own scale must account for camera scale (none)
    this.bgMesh.scale.set(bh * this.aspect, bh, 1);

    // --- per-card opacity
    this.root.updateMatrixWorld(true);
    this.camera.updateMatrixWorld(true);
    const ap = anim.appearance;
    const baseOpacity = Math.max(0, Math.min(1, animator("appearance", "opacity", ap.opacity)));
    const depthFade = Math.max(0, Math.min(1, ap.depthFade));
    for (const c of this.cards) {
      let fade = 1;
      if (depthFade > 0.001) {
        const wp = this.tmpVec.setFromMatrixPosition(c.group.matrixWorld);
        const d = wp.distanceTo(this.camera.position);
        fade = Math.max(0.04, 1 - depthFade * Math.max(0, (d - dist * 0.8) / Math.max(1, dist * 1.1)));
      }
      const op = Math.max(0, Math.min(1, c.opacity * baseOpacity * fade));
      c.group.visible = c.visible && op > 0.003;
      c.faceMat.opacity = op;
      c.borderMat.opacity = op;
      c.shadowMat.opacity = Math.max(0, Math.min(1, ap.shadow * c.shadowOpacity * baseOpacity * fade * 0.9));
    }

    this.renderer.render(this.scene, this.camera);
  }

  private ensureFraming(): void {
    const id = this.template ? this.template.id : "";
    const key = `${id}|${this.cards.length}|${this.aspect.toFixed(4)}`;
    if (key === this.framingKey) return;
    this.framingKey = key;
    this.framing = this.computeFraming();
  }

  /**
   * Sample the template's default animation over its loop and find the static
   * camera pan/zoom that keeps the whole composition centred and inside the frame.
   */
  private computeFraming(): { zoom: number; nx: number; ny: number } {
    const identity = { zoom: 1, nx: 0, ny: 0 };
    const template = this.template;
    const n = this.cards.length;
    if (!template || n === 0) return identity;
    const aspect = this.aspect;
    const viewW = DESIGN_HEIGHT * aspect;
    const viewH = DESIGN_HEIGHT;
    const duration = this.animation ? this.animation.timing.duration : 8;
    const p: Record<string, number> = {};
    for (const ctl of template.controls) p[ctl.key] = ctl.default;
    const SAMPLES = 32;
    const cam = new THREE.PerspectiveCamera(BASE_FOV, aspect, 0.1, 500);
    const v = new THREE.Vector3();
    const centers: number[][] = [];
    const halfExt: number[] = [];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let s = 0; s < SAMPLES; s++) {
      const u = (s + 0.5) / SAMPLES;
      for (const c of this.cards) {
        c.group.position.set(0, 0, 0);
        c.group.rotation.set(0, 0, 0);
        c.group.scale.set(1, 1, 1);
        c.group.visible = true;
        c.opacity = 1;
        c.shadowOpacity = 1;
        c.visible = true;
        c.slot = undefined;
      }
      const camPose: CameraPose = { distance: 1, azimuth: 0, elevation: 0, fovScale: 1, targetX: 0, targetY: 0, targetZ: 0 };
      const ctx: TemplateContext = {
        t: u * duration,
        u,
        duration,
        p,
        cards: this.cards,
        cardCount: n,
        slotCount: this.slotCount,
        aspect,
        viewW,
        viewH,
        cam: camPose,
      };
      template.update(ctx);
      // Same camera as renderAt with default camera controls (perspective 50 -> fov 45).
      const fov = Math.max(12, Math.min(100, 95 - 50));
      const tanH = Math.tan((fov * DEG) / 2);
      const dist = BASE_DIST * (FOV_REF_TAN / tanH) * Math.max(0.05, camPose.distance);
      const az = camPose.azimuth * DEG;
      const el = Math.max(-85, Math.min(88, camPose.elevation)) * DEG;
      const tx = camPose.targetX;
      const ty = camPose.targetY;
      const tz = camPose.targetZ;
      cam.fov = fov;
      cam.aspect = aspect;
      cam.updateProjectionMatrix();
      cam.position.set(
        tx + dist * Math.cos(el) * Math.sin(az),
        ty + dist * Math.sin(el),
        tz + dist * Math.cos(el) * Math.cos(az),
      );
      cam.up.set(0, 1, 0);
      cam.lookAt(tx, ty, tz);
      cam.updateMatrixWorld(true);
      const inv = cam.matrixWorldInverse;
      let sMinX = Infinity;
      let sMaxX = -Infinity;
      let sMinY = Infinity;
      let sMaxY = -Infinity;
      for (const c of this.cards) {
        if (!c.visible || c.opacity < 0.04 || !(c.group.scale.x > 0.001) || !(c.group.scale.y > 0.001)) continue;
        c.group.updateMatrix();
        for (let k = 0; k < 4; k++) {
          v.set(k % 2 ? CARD_W / 2 : -CARD_W / 2, k < 2 ? CARD_H / 2 : -CARD_H / 2, 0)
            .applyMatrix4(c.group.matrix)
            .applyMatrix4(inv);
          if (v.z > -0.3) continue;
          const nx = Math.max(-8, Math.min(8, v.x / (-v.z * tanH * aspect)));
          const ny = Math.max(-8, Math.min(8, v.y / (-v.z * tanH)));
          if (nx < sMinX) sMinX = nx;
          if (nx > sMaxX) sMaxX = nx;
          if (ny < sMinY) sMinY = ny;
          if (ny > sMaxY) sMaxY = ny;
        }
      }
      if (sMinX <= sMaxX && sMinY <= sMaxY) {
        if (sMinX < minX) minX = sMinX;
        if (sMaxX > maxX) maxX = sMaxX;
        if (sMinY < minY) minY = sMinY;
        if (sMaxY > maxY) maxY = sMaxY;
        centers.push([(sMinX + sMaxX) / 2, (sMinY + sMaxY) / 2]);
        halfExt.push(Math.max(sMaxX - sMinX, sMaxY - sMinY) / 2);
      }
    }
    if (!centers.length || !Number.isFinite(minX)) return identity;
    // Use the median frame centre so a single transiting card does not pull the framing.
    const col = (idx: number) => centers.map((c) => c[idx]).sort((a, b) => a - b);
    const xs = col(0);
    const ys = col(1);
    const medX = xs[Math.floor(xs.length / 2)];
    const medY = ys[Math.floor(ys.length / 2)];
    let devX = 0;
    let devY = 0;
    for (const [cx, cy] of centers) {
      devX = Math.max(devX, Math.abs(cx - medX));
      devY = Math.max(devY, Math.abs(cy - medY));
    }
    // Only re-frame compositions that stay put; moving cameras and travelling scenes keep their own move.
    const extRatio = Math.max(...halfExt) / Math.max(0.0001, Math.min(...halfExt));
    const stable = devX <= 0.2 && devY <= 0.2 && extRatio <= 1.3;
    const nx = stable ? Math.max(-0.6, Math.min(0.6, medX)) : 0;
    const ny = stable ? Math.max(-0.6, Math.min(0.6, medY)) : 0;
    const ext = Math.max(Math.max(maxX - nx, nx - minX), Math.max(maxY - ny, ny - minY));
    const FILL = 0.94;
    let zoom = 1;
    if (ext <= 1.0) {
      zoom = Math.max(1, Math.min(2.4, FILL / Math.max(0.0001, ext)));
    } else if (ext > 1.4 && ext <= 2.0 && stable) {
      zoom = Math.max(0.45, FILL / ext);
    }
    return { zoom, nx, ny };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const c of this.cards) {
      c.faceMat.dispose();
      c.borderMat.dispose();
      c.shadowMat.dispose();
    }
    this.faceGeo?.dispose();
    this.borderGeo?.dispose();
    this.gradientTex?.dispose();
    this.bgMat.dispose();
    this.bgMesh.geometry.dispose();
    this.renderer.dispose();
    // Release the WebGL context now. Browsers cap the number of live contexts,
    // so leaking them evicts the editor preview's context.
    try {
      this.renderer.forceContextLoss();
    } catch {
      /* context already lost */
    }
  }
}

export function makeGradientTexture(
  c1: string,
  c2: string,
  c3: string | undefined,
  angleDeg: number,
  type: "linear" | "radial",
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = c1;
  ctx.fillRect(0, 0, size, size);
  let g: CanvasGradient;
  if (type === "radial") {
    g = ctx.createRadialGradient(size * 0.5, size * 0.5, 0, size * 0.5, size * 0.5, size * 0.72);
  } else {
    const a = (angleDeg * Math.PI) / 180;
    const dx = Math.cos(a) * size * 0.5;
    const dy = Math.sin(a) * size * 0.5;
    g = ctx.createLinearGradient(size / 2 - dx, size / 2 - dy, size / 2 + dx, size / 2 + dy);
  }
  g.addColorStop(0, c1);
  if (c3) {
    g.addColorStop(0.5, c2);
    g.addColorStop(1, c3);
  } else {
    g.addColorStop(1, c2);
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
