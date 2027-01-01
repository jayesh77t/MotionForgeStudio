import { Suspense } from "react";
import type { Metadata } from "next";
import { EditorBoot, EditorRoute } from "@/components/editor/EditorRoute";

export const metadata: Metadata = {
  title: "Project — MotionForge Studio",
};

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Suspense fallback={<EditorBoot />}>
      <EditorRoute projectId={id} />
    </Suspense>
  );
}
