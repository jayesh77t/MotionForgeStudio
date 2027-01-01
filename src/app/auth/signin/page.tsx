import { Suspense } from "react";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SignInCard } from "./SignInCard";

export const metadata: Metadata = {
  title: "Sign in — MotionForge Studio",
  description: "Sign in with Google to save projects to the cloud and sync export history.",
};

export default function SignInPage() {
  return (
    <div className="flex min-h-screen flex-col bg-base">
      <SiteHeader />
      <main className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-16">
        <div className="pointer-events-none absolute inset-0 mf-grid-bg" />
        <div className="pointer-events-none absolute left-1/2 top-1/3 h-[380px] w-[380px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/20 blur-[120px]" />
        <Suspense fallback={<div className="text-xs text-muted">Loading…</div>}>
          <SignInCard />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
