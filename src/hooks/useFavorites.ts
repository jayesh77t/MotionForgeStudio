"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";

const KEY = "mf_favorites_v1";

export function useFavorites() {
  const { status } = useSession();
  const [ids, setIds] = useState<string[]>([]);

  useEffect(() => {
    let local: string[] = [];
    try {
      local = JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[];
    } catch {
      local = [];
    }
    setIds(local);
    if (status === "authenticated") {
      fetch("/api/favorites")
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { templateIds?: string[] } | null) => {
          if (!data?.templateIds?.length) return;
          setIds((cur) => {
            const merged = Array.from(new Set([...cur, ...(data.templateIds ?? [])]));
            try {
              localStorage.setItem(KEY, JSON.stringify(merged));
            } catch {
              /* ignore */
            }
            // Push local-only favorites to the cloud.
            for (const id of cur) {
              if (!data.templateIds!.includes(id)) {
                void fetch("/api/favorites", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ templateId: id }) });
              }
            }
            return merged;
          });
        })
        .catch(() => undefined);
    }
  }, [status]);

  const toggle = useCallback(
    (id: string) => {
      setIds((cur) => {
        const has = cur.includes(id);
        const next = has ? cur.filter((x) => x !== id) : [...cur, id];
        try {
          localStorage.setItem(KEY, JSON.stringify(next));
        } catch {
          /* ignore */
        }
        if (status === "authenticated") {
          if (has) void fetch(`/api/favorites/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => undefined);
          else
            void fetch("/api/favorites", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ templateId: id }),
            }).catch(() => undefined);
        }
        return next;
      });
    },
    [status],
  );

  return { ids, toggle, isFavorite: (id: string) => ids.includes(id) };
}
