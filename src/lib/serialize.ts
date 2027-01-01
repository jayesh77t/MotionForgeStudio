export function serializeProject(doc: Record<string, unknown>) {
  return {
    _id: String(doc._id),
    name: doc.name as string,
    description: (doc.description as string) ?? "",
    templateId: doc.templateId as string,
    aspectRatio: doc.aspectRatio as string,
    duration: doc.duration as number,
    fps: doc.fps as number,
    thumbnail: (doc.thumbnail as string) ?? "",
    folder: (doc.folder as string) ?? "",
    favorite: !!doc.favorite,
    canvas: (doc.canvas as { width: number; height: number; background: unknown }) ?? { width: 1920, height: 1080, background: {} },
    animationState: doc.animationState ?? {},
    layerState: (doc.layerState as unknown[]) ?? [],
    mediaReferences: (doc.mediaReferences as unknown[]) ?? [],
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

export function projectSummary(doc: Record<string, unknown>) {
  const s = serializeProject(doc);
  return {
    _id: s._id,
    name: s.name,
    description: s.description,
    templateId: s.templateId,
    aspectRatio: s.aspectRatio,
    duration: s.duration,
    fps: s.fps,
    thumbnail: s.thumbnail,
    folder: s.folder,
    favorite: s.favorite,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
  };
}
