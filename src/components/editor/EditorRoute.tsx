"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { LogoMark } from "@/components/ui/Logo";
import { Spinner } from "@/components/ui/primitives";

const EditorShell = dynamic(() => import("./EditorShell").then((m) => m.EditorShell), {
  ssr: false,
  loading: () => <EditorBoot />,
});

export function EditorBoot() {
  return (
    <div className="flex h-screen items-center justify-center bg-base">
      <div className="flex flex-col items-center gap-3 text-center">
        <LogoMark className="h-12 w-12" />
        <div className="flex items-center gap-2 text-xs text-muted">
          <Spinner className="h-3.5 w-3.5" /> Loading the editor…
        </div>
      </div>
    </div>
  );
}

/** Client entry for the editor. Reads `?template=` for new projects; `projectId` wins when present. */
export function EditorRoute({ projectId }: { projectId?: string }) {
  const search = useSearchParams();
  const templateId = projectId ? undefined : (search.get("template") ?? undefined);
  return <EditorShell projectId={projectId} templateId={templateId} />;
}
