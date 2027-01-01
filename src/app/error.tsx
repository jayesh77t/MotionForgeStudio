"use client";

import * as React from "react";
import Link from "next/link";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  React.useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-base px-4">
      <div className="flex max-w-md flex-col items-center gap-3 rounded-2xl border border-line bg-panel px-6 py-7 text-center">
        <p className="text-sm font-semibold text-ink">Something went wrong</p>
        <p className="text-xs leading-relaxed text-muted">
          This page could not be shown. Try again, or go back to the home page.
        </p>
        <div className="mt-1 flex gap-2">
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-8 cursor-pointer items-center rounded-lg bg-accent px-3 text-xs font-medium text-black"
          >
            Try again
          </button>
          <Link
            href="/"
            className="inline-flex h-8 items-center rounded-lg border border-line bg-base-2 px-3 text-xs font-medium text-ink"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}
