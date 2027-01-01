"use client";

import * as React from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { PanelLeft, PanelRight, User as UserIcon } from "lucide-react";
import { LogoMark } from "@/components/ui/Logo";
import { IconButton } from "@/components/ui/primitives";
import { useEditorStore } from "@/stores/editor-store";
import { cn } from "@/lib/utils";

export interface TopBarProps {
  onOpenExport: () => void;
  saving: boolean;
  leftOpen: boolean;
  rightOpen: boolean;
  onToggleLeft: () => void;
  onToggleRight: () => void;
}

export function TopBar({ onOpenExport, saving, leftOpen, rightOpen, onToggleLeft, onToggleRight }: TopBarProps) {
  const project = useEditorStore((s) => s.project);
  const saveState = useEditorStore((s) => s.saveState);
  const saveMessage = useEditorStore((s) => s.saveMessage);
  const { data: session, status } = useSession();

  if (!project) return null;

  return (
    <header className="relative z-50 flex h-14 shrink-0 items-center gap-3 border-b border-white/[0.08] bg-black/60 px-4 backdrop-blur-xl">
      <div className="flex shrink-0 items-center gap-3 justify-self-start">
        <Link href="/" className="flex items-center gap-2 opacity-90 transition-opacity hover:opacity-100" aria-label="MotionForge Studio home" title="Back to home">
          <LogoMark className="h-6 w-6" />
          <span className="hidden text-[16px] font-bold tracking-[-0.03em] text-white sm:inline">MotionForge</span>
          <span className="rounded-full bg-white/[0.06] px-1.5 py-px text-[10px] font-medium text-white/60 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)]">beta</span>
        </Link>
        <span className="mx-2 hidden h-5 w-px bg-line md:block" />
        <Link href="/dashboard" title="All projects" className="hidden items-center gap-1.5 text-[13px] font-medium text-muted transition-colors hover:text-ink md:inline-flex">
          Projects
        </Link>
      </div>

      <IconButton onClick={onToggleLeft} active={leftOpen} aria-label={leftOpen ? "Hide templates panel" : "Show templates panel"} title="Templates" className="h-8 w-8 lg:hidden">
        <PanelLeft className="h-4 w-4" />
      </IconButton>

      <div className="ml-auto flex shrink-0 items-center gap-3 justify-self-end">
        <span
          className={cn(
            "hidden text-[11px] md:inline",
            saveState === "error" ? "text-red-400" : "text-white/40",
          )}
          title={saveMessage ?? "Autosave on"}
          aria-live="polite"
        >
          {saving || saveState === "saving" ? "Saving…" : saveState === "error" ? "Save failed" : "Autosaved"}
        </span>

        <button
          type="button"
          onClick={onOpenExport}
          disabled={saving}
          title="Export video"
          className="inline-flex h-8 cursor-pointer items-center justify-center rounded-full bg-white px-4 text-[13px] font-semibold text-black transition-all hover:bg-white/90 active:scale-[0.98] disabled:opacity-50"
        >
          Export
        </button>

        {status === "authenticated" ? (
          <Link
            href="/dashboard"
            title={session.user?.name ? `${session.user.name} · Dashboard` : "Dashboard"}
            className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/[0.08] text-[11px] font-semibold text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.14)] hover:bg-white/[0.14]"
          >
            {session.user?.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={session.user.image} alt={session.user.name ?? "Account"} className="h-full w-full object-cover" referrerPolicy="no-referrer" />
            ) : (
              (session.user?.name?.slice(0, 1) ?? <UserIcon className="h-3.5 w-3.5" />)
            )}
          </Link>
        ) : (
          <Link
            href="/auth/signin"
            className="hidden items-center gap-1 text-[12px] text-muted transition-colors hover:text-ink md:inline-flex"
          >
            <UserIcon className="h-3.5 w-3.5" /> Sign in
          </Link>
        )}

        <IconButton onClick={onToggleRight} active={rightOpen} aria-label={rightOpen ? "Hide properties panel" : "Show properties panel"} title="Properties" className="h-8 w-8 lg:hidden">
          <PanelRight className="h-4 w-4" />
        </IconButton>
      </div>
    </header>
  );
}
