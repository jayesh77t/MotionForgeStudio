"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { getLenis } from "@/lib/smoothScroll";

/** Starts app-wide Lenis smooth scroll and keeps it measured on every page. */
export function SmoothScroll() {
  const pathname = usePathname();
  const first = React.useRef(true);

  // Route change: jump to the top of the new page and re-measure the scroll length.
  React.useEffect(() => {
    let dead = false;
    void getLenis().then((l) => {
      if (dead || !l) return;
      if (!first.current) l.scrollTo(0, { immediate: true, force: true });
      first.current = false;
      l.resize();
    });
    return () => {
      dead = true;
    };
  }, [pathname]);

  // Page height can change after images and previews load: keep the Lenis limit up to date.
  React.useEffect(() => {
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      void getLenis().then((l) => l?.resize());
    });
    ro.observe(document.body);
    return () => ro.disconnect();
  }, []);

  return null;
}
