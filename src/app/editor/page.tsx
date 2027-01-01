import { Suspense } from "react";
import type { Metadata } from "next";
import { EditorBoot, EditorRoute } from "@/components/editor/EditorRoute";

export const metadata: Metadata = {
  title: "Editor — MotionForge Studio",
  description: "Build 3D motion graphics in your browser: templates, media, text, card controls and video export.",
};

export default function EditorPage() {
  return (
    <Suspense fallback={<EditorBoot />}>
      <EditorRoute />
    </Suspense>
  );
}
