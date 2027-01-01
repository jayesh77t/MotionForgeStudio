"use client";

import type { AnimationState } from "@/types/animation";
import type { TemplateDef } from "@/engine/templates/types";
import { defaultPadding } from "@/engine/universal";
import { EXTRA_TEMPLATES } from "./extra-templates";

/** App template ids whose animos engine id differs. */
const ANIMOS_ID_ALIAS: Record<string, string> = {
  "card-globe": "sphere-globe",
  "depth-stack": "depth-stack-scroll",
};

let animosModulePromise: Promise<any> | null = null;
function loadAnimos(): Promise<any> {
  if (!animosModulePromise) animosModulePromise = import("@/engine/animos/engine");
  return animosModulePromise;
}

function findAnimosTemplate(mod: any, id: string): any {
  const cats = mod?.A ?? [];
  for (const c of cats) {
    const t = (c.templates ?? []).find((x: any) => x.id === id);
    if (t) return t;
  }
  return null;
}

function findTemplate(mod: any, id: string): any {
  const extra = EXTRA_TEMPLATES.find((t) => t.id === id);
  if (extra) return extra;
  return findAnimosTemplate(mod, ANIMOS_ID_ALIAS[id] ?? id);
}

function defaultsFrom(template: any): Record<string, any> {
  const out: Record<string, any> = {};
  for (const p of template?.params ?? []) {
    if (p && p.id !== undefined) out[p.id] = p.default;
  }
  return out;
}

function typesFrom(template: any): Record<string, string> {
  const out: Record<string, string> = {};
  for (const p of template?.params ?? []) {
    if (p && p.id !== undefined && p.type) out[p.id] = String(p.type);
  }
  return out;
}

export class AnimosCanvasRenderer {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  private templateId: string | null = null;
  private animosTemplate: any = null;
  private paramDefaults: Record<string, any> = {};
  private paramTypes: Record<string, string> = {};
  private animation: AnimationState | null = null;
  private aspect = 16 / 9;
  private slotCount = 0;
  private images: (HTMLImageElement | HTMLVideoElement)[] = [];
  private backgroundImage: CanvasImageSource | null = null;
  private loadToken = 0;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas not available");
    this.ctx = ctx;
  }

  setSize(width: number, height: number, pixelRatio = 1): void {
    this.width = Math.max(1, Math.round(width));
    this.height = Math.max(1, Math.round(height));
    this.dpr = pixelRatio;
    this.canvas.width = this.width;
    this.canvas.height = this.height;
  }

  setProject(input: { template: TemplateDef; animation: AnimationState; cardCount: number; aspect: number }): void {
    const id = input.template.id;
    this.templateId = id;
    this.animation = input.animation;
    this.aspect = input.aspect;
    this.slotCount = input.cardCount;

    const extra = EXTRA_TEMPLATES.find((t) => t.id === id);
    if (extra) {
      this.animosTemplate = extra;
      this.paramDefaults = defaultsFrom(extra);
      this.paramTypes = typesFrom(extra);
      this.applyUniversalDefaults();
      return;
    }

    // Keep the current template while the engine chunk loads if it is the same one.
    const sameLoaded = this.animosTemplate && this.animosTemplate.id === id && !extra;
    if (sameLoaded) {
      this.paramDefaults = defaultsFrom(this.animosTemplate);
      this.paramTypes = typesFrom(this.animosTemplate);
      this.applyUniversalDefaults();
      return;
    }
    this.animosTemplate = null;
    const token = ++this.loadToken;
    loadAnimos()
      .then((mod) => {
        if (this.disposed || token !== this.loadToken) return;
        const found = findTemplate(mod, this.templateId ?? id);
        if (!found) return;
        this.animosTemplate = found;
        this.paramDefaults = defaultsFrom(found);
        this.paramTypes = typesFrom(found);
        this.applyUniversalDefaults();
      })
      .catch((e) => console.error("loadAnimos failed", e));
  }

  /** Every template gets a padding default, even when the template does not declare one. */
  private applyUniversalDefaults(): void {
    if (this.paramDefaults.padding === undefined) this.paramDefaults.padding = defaultPadding(this.templateId ?? "");
  }

  updateAnimation(animation: AnimationState): void {
    this.animation = animation;
  }

  setImages(images: (HTMLImageElement | HTMLVideoElement)[]): void {
    this.images = images;
  }

  setBackgroundImage(image: CanvasImageSource | null): void {
    this.backgroundImage = image;
  }

  isReady(): boolean {
    return !!this.animosTemplate;
  }

  private mapBackground(params: Record<string, any>, animation: AnimationState): void {
    const bg = animation.background;
    if (!bg) return;
    if (bg.mode === "solid") {
      params.backgroundType = "color";
      params.background = bg.color || "#101014";
      return;
    }
    if (bg.mode === "gradient") {
      const stops: { at: number; color: string }[] = [
        { at: 0, color: bg.color || "#08080a" },
        { at: 1, color: bg.color2 || "#16161a" },
      ];
      if (bg.color3) stops.splice(1, 0, { at: 0.5, color: bg.color3 });
      params.backgroundType = "gradient";
      params.background = bg.color || "#08080a";
      params.backgroundGradient = "custom";
      params.backgroundGradientCustom = JSON.stringify({
        radial: bg.gradientType === "radial",
        angle: bg.angle ?? 135,
        stops,
      });
      return;
    }
    if (bg.mode === "image") {
      params.backgroundType = "image";
    }
  }

  private loopProgress(time: number, animation: AnimationState): number {
    const timing = animation.timing ?? ({} as AnimationState["timing"]);
    const duration = Math.max(0.1, Number(timing.duration) || 8);
    const speed = Math.max(0.05, Number(timing.speed) || 1);
    const delay = Math.max(0, Number(timing.startDelay) || 0);
    const local = time * speed - delay;
    let t: number;
    if (timing.loop === "pingpong") {
      const cycle = duration * 2;
      const m = ((local % cycle) + cycle) % cycle;
      t = m <= duration ? m / duration : 2 - m / duration;
    } else {
      t = (((local % duration) + duration) % duration) / duration;
    }
    if (timing.reverse) t = 1 - t;
    return t;
  }

  renderAt(time: number): void {
    if (this.disposed || !this.ctx || !this.animation || !this.animosTemplate) return;
    const anim = this.animation;
    const t = this.loopProgress(time, anim);
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.fillStyle = "#08080a";
    ctx.fillRect(0, 0, this.width, this.height);

    // Start from the template's own defaults so every engine param has a value.
    const params: Record<string, any> = { ...this.paramDefaults };
    for (const [k, v] of Object.entries(anim.params ?? {})) {
      if (v !== undefined && v !== null) params[k] = v;
    }
    this.mapBackground(params, anim);

    // Ensure there are enough images for the template to read.
    // Engine booleans are strict (typeof === "boolean") and selects need strings.
    for (const [k, v0] of Object.entries(anim.params ?? {})) {
      const v: unknown = v0;
      const type = this.paramTypes[k];
      if (type === "toggle") params[k] = v === true || v === 1 || v === "1" || v === "true";
      else if (type === "select" || type === "color" || type === "text") params[k] = String(v);
    }

    let imgs: (HTMLImageElement | HTMLVideoElement)[] = this.images ?? [];
    if (imgs.length > 0 && imgs.length < this.slotCount) {
      const padded = [...imgs];
      while (padded.length < this.slotCount) padded.push(imgs[padded.length % imgs.length]);
      imgs = padded;
    }

    try {
      this.animosTemplate.render({
        ctx,
        t,
        width: this.width,
        height: this.height,
        params,
        images: imgs,
        background: this.backgroundImage,
      });
    } catch (e) {
      // eslint-disable-next-line no-console
      console.error("animos render error", e);
    }
  }

  dispose(): void {
    this.disposed = true;
  }
}
