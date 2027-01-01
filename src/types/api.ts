export interface CloudProject {
  _id: string;
  name: string;
  description?: string;
  templateId: string;
  aspectRatio: string;
  duration: number;
  fps: number;
  thumbnail?: string | null;
  folder?: string;
  favorite?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CloudProjectDetail extends CloudProject {
  canvas: { width: number; height: number; background: unknown };
  animationState: unknown;
  layerState?: unknown;
  mediaReferences?: { slot: number; mediaId: string | null; name?: string; kind?: string }[];
}

export interface ApiError {
  error: string;
  code?: string;
}
