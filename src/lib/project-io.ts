import type { AnimationState, ProjectState } from "@/types/animation";
import type { CloudProjectDetail } from "@/types/api";
import type { MediaRecord } from "@/types/media";
import { getTemplate } from "@/engine/templates";
import { createSlots, defaultAnimation } from "@/engine/defaults";
import { loadMediaMap } from "@/stores/media-store";
import { idb } from "./indexeddb";
import { newId } from "./utils";

export async function saveLocalProject(p: ProjectState): Promise<void> {
  await idb.put("projects", p);
}

export async function getLocalProject(id: string): Promise<ProjectState | null> {
  const p = await idb.get<ProjectState>("projects", id);
  return p ?? null;
}

export async function listLocalProjects(): Promise<ProjectState[]> {
  try {
    const all = await idb.getAll<ProjectState>("projects");
    return all.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export async function deleteLocalProject(id: string): Promise<void> {
  await idb.delete("projects", id);
}

export function mediaIdsOf(p: ProjectState): string[] {
  const ids = new Set<string>();
  for (const s of p.slots) if (s.mediaId) ids.add(s.mediaId);
  const bg = p.animation.background;
  if (bg.mode === "image" && bg.imageId) ids.add(bg.imageId);
  for (const l of p.animation.layers) if (l.type === "logo" && l.mediaId) ids.add(l.mediaId);
  return Array.from(ids);
}

export async function loadProjectMedia(p: ProjectState): Promise<Map<string, MediaRecord>> {
  return loadMediaMap(mediaIdsOf(p));
}

export interface CloudPayload {
  name: string;
  templateId: string;
  aspectRatio: string;
  duration: number;
  fps: number;
  canvas: { width: number; height: number; background: unknown };
  animationState: AnimationState;
  layerState: unknown[];
  mediaReferences: { slot: number; mediaId: string | null; name?: string; kind?: string }[];
  thumbnail: string;
  folder: string;
  favorite: boolean;
}

/** Build the cloud metadata payload. Media blobs never leave the device; only ids and names are referenced. */
export function cloudPayload(p: ProjectState, media: Map<string, MediaRecord>, thumbnail?: string | null): CloudPayload {
  return {
    name: p.name,
    templateId: p.templateId,
    aspectRatio: p.aspectRatio,
    duration: p.animation.timing.duration,
    fps: p.fps,
    canvas: { width: p.width, height: p.height, background: p.animation.background },
    animationState: p.animation,
    layerState: [],
    mediaReferences: p.slots.map((s) => ({
      slot: s.index,
      mediaId: s.mediaId,
      name: s.mediaId ? media.get(s.mediaId)?.name : undefined,
      kind: s.mediaId ? media.get(s.mediaId)?.kind : undefined,
    })),
    thumbnail: thumbnail ?? p.thumbnail ?? "",
    folder: p.folder ?? "",
    favorite: !!p.favorite,
  };
}

/** Rebuild an editable project from a cloud record. Media stays local; missing ids simply show placeholders. */
export function projectFromCloud(cloud: CloudProjectDetail): ProjectState {
  const canvas = cloud.canvas ?? { width: 1920, height: 1080 };
  const def = getTemplate(cloud.templateId);
  const base = defaultAnimation(def);
  const saved = (cloud.animationState ?? {}) as Partial<AnimationState>;
  const animation: AnimationState = {
    ...base,
    ...saved,
    templateId: cloud.templateId,
    params: { ...base.params, ...(saved.params ?? {}) },
    transform: { ...base.transform, ...(saved.transform ?? {}) },
    camera: { ...base.camera, ...(saved.camera ?? {}) },
    appearance: { ...base.appearance, ...(saved.appearance ?? {}) },
    timing: { ...base.timing, ...(saved.timing ?? {}) },
    background: { ...base.background, ...(saved.background ?? {}) },
    layers: Array.isArray(saved.layers) ? saved.layers : [],
    tracks: Array.isArray(saved.tracks) ? saved.tracks : [],
  };
  if (cloud.duration) animation.timing.duration = cloud.duration;
  const refs = cloud.mediaReferences ?? [];
  const count = Math.max(def.minSlots, Math.min(def.maxSlots, refs.length || def.slots));
  const slots = createSlots(count);
  for (const ref of refs) {
    if (ref.slot >= 0 && ref.slot < slots.length) slots[ref.slot].mediaId = ref.mediaId ?? null;
  }
  return {
    id: cloud._id,
    cloudId: cloud._id,
    name: cloud.name || "Untitled project",
    templateId: def.id,
    aspectRatio: cloud.aspectRatio || "16:9",
    width: canvas.width || 1920,
    height: canvas.height || 1080,
    fps: cloud.fps || 30,
    duration: animation.timing.duration,
    animation,
    slots,
    folder: cloud.folder ?? "",
    favorite: !!cloud.favorite,
    createdAt: cloud.createdAt ? Date.parse(cloud.createdAt) : Date.now(),
    updatedAt: Date.now(),
    thumbnail: cloud.thumbnail || null,
  };
}

/** A brand new local project id. */
export function newProjectId(): string {
  return newId("prj");
}
