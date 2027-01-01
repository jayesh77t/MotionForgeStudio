"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  AlertCircle,
  ArrowUpRight,
  Copy,
  Download,
  Film,
  FolderOpen,
  HardDrive,
  Heart,
  Info,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { ProjectState } from "@/types/animation";
import type { CloudProject } from "@/types/api";
import { getTemplate } from "@/engine/templates";
import {
  deleteLocalProject,
  getLocalProject,
  listLocalProjects,
  newProjectId,
  saveLocalProject,
} from "@/lib/project-io";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { Badge, Button, EmptyState, Modal, Select, Spinner } from "@/components/ui/primitives";
import { cn, formatRelative } from "@/lib/utils";

interface Item {
  key: string;
  localId?: string;
  cloudId?: string;
  name: string;
  templateId: string;
  aspectRatio: string;
  duration: number;
  fps: number;
  thumbnail: string | null;
  folder: string;
  favorite: boolean;
  createdAt: number;
  updatedAt: number;
  source: "local" | "cloud" | "both";
}

interface ExportRow {
  _id: string;
  projectId: string | null;
  projectName: string;
  format: string;
  resolution: string;
  frameRate: number;
  duration: number;
  status: string;
  width: number;
  height: number;
  createdAt: string;
}

type SortKey = "updated" | "created" | "name";

export default function DashboardPage() {
  const router = useRouter();
  const { status, data: session } = useSession();
  const [local, setLocal] = React.useState<ProjectState[]>([]);
  const [localLoading, setLocalLoading] = React.useState(true);
  const [cloud, setCloud] = React.useState<CloudProject[]>([]);
  const [exports, setExports] = React.useState<ExportRow[]>([]);
  const [cloudLoading, setCloudLoading] = React.useState(false);
  const [reloadKey, setReloadKey] = React.useState(0);
  const [query, setQuery] = React.useState("");
  const [sort, setSort] = React.useState<SortKey>("updated");
  const [folder, setFolder] = React.useState<string>("all");
  const [notice, setNotice] = React.useState<{ kind: "info" | "error" | "success"; text: string } | null>(null);
  const [pendingDelete, setPendingDelete] = React.useState<Item | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [busyKey, setBusyKey] = React.useState<string | null>(null);

  const refreshLocal = React.useCallback(async () => {
    try {
      setLocal(await listLocalProjects());
    } catch {
      setLocal([]);
    } finally {
      setLocalLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void refreshLocal();
  }, [refreshLocal]);

  React.useEffect(() => {
    if (status !== "authenticated") {
      setCloud([]);
      setExports([]);
      setCloudLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      setCloudLoading(true);
      try {
        const [pr, er] = await Promise.all([fetch("/api/projects?limit=50"), fetch("/api/exports?limit=20")]);
        if (cancelled) return;
        if (pr.ok) {
          const d = (await pr.json()) as { projects?: CloudProject[] };
          setCloud(d.projects ?? []);
        } else {
          const d = (await pr.json().catch(() => null)) as { error?: string } | null;
          setNotice({ kind: "error", text: d?.error ?? "Cloud projects could not be loaded. Local projects are safe." });
        }
        if (er.ok) {
          const d = (await er.json()) as { exports?: ExportRow[] };
          setExports(d.exports ?? []);
        }
      } catch {
        if (!cancelled) setNotice({ kind: "error", text: "Cloud storage is not reachable right now. Local projects are safe." });
      } finally {
        if (!cancelled) setCloudLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [status, reloadKey]);

  const items = React.useMemo<Item[]>(() => {
    const byCloudId = new Map<string, ProjectState>();
    for (const p of local) if (p.cloudId) byCloudId.set(p.cloudId, p);
    const out: Item[] = local.map((p) => ({
      key: p.id,
      localId: p.id,
      cloudId: p.cloudId ?? undefined,
      name: p.name || "Untitled project",
      templateId: p.templateId,
      aspectRatio: p.aspectRatio,
      duration: p.animation.timing.duration,
      fps: p.fps,
      thumbnail: p.thumbnail ?? null,
      folder: p.folder ?? "",
      favorite: !!p.favorite,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
      source: p.cloudId ? "both" : "local",
    }));
    for (const c of cloud) {
      if (byCloudId.has(c._id)) continue;
      out.push({
        key: `cloud_${c._id}`,
        cloudId: c._id,
        name: c.name || "Untitled project",
        templateId: c.templateId,
        aspectRatio: c.aspectRatio,
        duration: c.duration,
        fps: c.fps,
        thumbnail: c.thumbnail || null,
        folder: c.folder ?? "",
        favorite: !!c.favorite,
        createdAt: Date.parse(c.createdAt) || 0,
        updatedAt: Date.parse(c.updatedAt) || 0,
        source: "cloud",
      });
    }
    // When signed in, cloud records are the source of truth for projects that exist in both.
    if (status === "authenticated") {
      const cloudMap = new Map(cloud.map((c) => [c._id, c]));
      for (const it of out) {
        if (it.cloudId && cloudMap.has(it.cloudId)) {
          const c = cloudMap.get(it.cloudId)!;
          it.name = c.name || it.name;
          it.thumbnail = c.thumbnail || it.thumbnail;
          it.folder = c.folder ?? it.folder;
          it.favorite = !!c.favorite;
          it.updatedAt = Math.max(it.updatedAt, Date.parse(c.updatedAt) || 0);
          it.source = "both";
        }
      }
    }
    return out;
  }, [local, cloud, status]);

  const folders = React.useMemo(() => Array.from(new Set(items.map((i) => i.folder).filter(Boolean))).sort(), [items]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((it) => {
      if (folder !== "all" && it.folder !== folder) return false;
      if (!q) return true;
      return (
        it.name.toLowerCase().includes(q) ||
        it.templateId.toLowerCase().includes(q) ||
        getTemplate(it.templateId).name.toLowerCase().includes(q)
      );
    });
    list.sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "created") return b.createdAt - a.createdAt;
      return b.updatedAt - a.updatedAt;
    });
    return list;
  }, [items, query, folder, sort]);

  const open = (it: Item) => {
    const id = it.localId ?? it.cloudId;
    if (id) router.push(`/projects/${encodeURIComponent(id)}`);
  };

  const toggleFavorite = async (it: Item) => {
    setBusyKey(it.key);
    setNotice(null);
    try {
      const next = !it.favorite;
      if (it.localId) {
        const p = await getLocalProject(it.localId);
        if (p) await saveLocalProject({ ...p, favorite: next, updatedAt: Date.now() });
      }
      if (it.cloudId) {
        const res = await fetch(`/api/projects/${encodeURIComponent(it.cloudId)}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ favorite: next }),
        });
        if (!res.ok && !it.localId) throw new Error("Could not update the favorite in the cloud.");
      }
      await refreshLocal();
      setReloadKey((k) => k + 1);
    } catch (err) {
      setNotice({ kind: "error", text: err instanceof Error ? err.message : "Could not update the favorite." });
    } finally {
      setBusyKey(null);
    }
  };

  const duplicate = async (it: Item) => {
    setBusyKey(it.key);
    setNotice(null);
    try {
      if (it.localId) {
        const p = await getLocalProject(it.localId);
        if (!p) throw new Error("The local copy of this project was not found.");
        const now = Date.now();
        const copy: ProjectState = {
          ...structuredClone(p),
          id: newProjectId(),
          cloudId: null,
          name: `${p.name || "Untitled project"} (copy)`.slice(0, 100),
          favorite: false,
          createdAt: now,
          updatedAt: now,
        };
        await saveLocalProject(copy);
        await refreshLocal();
        setNotice({ kind: "success", text: `Created "${copy.name}" on this device.` });
      } else if (it.cloudId) {
        const res = await fetch(`/api/projects/${encodeURIComponent(it.cloudId)}/duplicate`, { method: "POST" });
        const d = (await res.json().catch(() => null)) as { error?: string } | null;
        if (!res.ok) throw new Error(d?.error ?? "Could not duplicate the project.");
        setReloadKey((k) => k + 1);
        setNotice({ kind: "success", text: "Project duplicated in the cloud." });
      }
    } catch (err) {
      setNotice({ kind: "error", text: err instanceof Error ? err.message : "Could not duplicate the project." });
    } finally {
      setBusyKey(null);
    }
  };

  const confirmDelete = async () => {
    const it = pendingDelete;
    if (!it) return;
    setDeleting(true);
    setNotice(null);
    try {
      if (it.cloudId) {
        const res = await fetch(`/api/projects/${encodeURIComponent(it.cloudId)}`, { method: "DELETE" });
        if (!res.ok && res.status !== 404) {
          const d = (await res.json().catch(() => null)) as { error?: string } | null;
          throw new Error(d?.error ?? "Could not delete the cloud copy. Nothing was removed.");
        }
      }
      if (it.localId) await deleteLocalProject(it.localId);
      setPendingDelete(null);
      await refreshLocal();
      setReloadKey((k) => k + 1);
      setNotice({ kind: "success", text: `"${it.name}" was deleted.` });
    } catch (err) {
      setNotice({ kind: "error", text: err instanceof Error ? err.message : "Could not delete the project." });
    } finally {
      setDeleting(false);
    }
  };

  const signedIn = status === "authenticated";

  return (
    <div className="flex min-h-screen flex-col bg-base">
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-2">Workspace</p>
            <h1 className="mt-2 font-geist text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Your projects</h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
              {signedIn
                ? "Local projects are saved in this browser. Signed-in projects are also synced to the cloud. Media files always stay on this device."
                : "Projects are saved in this browser. Sign in with Google to sync project settings to the cloud and see your export history."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/templates">
              <Button variant="secondary" size="md">
                <Sparkles className="h-4 w-4" /> Browse templates
              </Button>
            </Link>
            <Link href="/editor">
              <Button size="md">
                <Plus className="h-4 w-4" /> New project
              </Button>
            </Link>
          </div>
        </div>

        {!signedIn && status !== "loading" ? (
          <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-accent/25 bg-accent/[0.07] px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-ink">You are working locally</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
                Create, edit, preview and export without an account. Sign in to save project settings to the cloud and keep export history.
              </p>
            </div>
            <Link href="/auth/signin?callbackUrl=/dashboard">
              <Button size="sm" variant="secondary">
                Sign in with Google
              </Button>
            </Link>
          </div>
        ) : null}

        {notice ? (
          <div
            className={cn(
              "mt-4 flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs leading-relaxed",
              notice.kind === "error"
                ? "border-danger/30 bg-danger/10 text-red-200"
                : notice.kind === "success"
                  ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-200"
                  : "border-sky/25 bg-sky/10 text-sky",
            )}
            role={notice.kind === "error" ? "alert" : "status"}
          >
            {notice.kind === "error" ? <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
            <span className="min-w-0 flex-1">{notice.text}</span>
            <button type="button" onClick={() => setNotice(null)} className="cursor-pointer text-current opacity-70 hover:opacity-100" aria-label="Dismiss message">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        {/* Filters */}
        <div className="mt-7 flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search projects…"
                aria-label="Search projects"
                className="h-9 w-full rounded-xl border border-line/80 bg-panel pl-9 pr-3 text-xs text-ink outline-none placeholder:text-muted/60 focus:border-accent/60 focus:ring-2 focus:ring-accent/20"
              />
            </div>
            <Select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort projects" className="h-9 w-[150px] rounded-xl">
              <option value="updated">Recently updated</option>
              <option value="created">Newest first</option>
              <option value="name">Name (A–Z)</option>
            </Select>
            {cloudLoading ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] text-muted">
                <Spinner className="h-3 w-3" /> Syncing cloud…
              </span>
            ) : null}
            <span className="ml-auto text-[11px] text-muted">{filtered.length} project{filtered.length === 1 ? "" : "s"}</span>
          </div>
          {folders.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <FolderChip label="All folders" active={folder === "all"} onClick={() => setFolder("all")} />
              {folders.map((f) => (
                <FolderChip key={f} label={f} active={folder === f} onClick={() => setFolder(f)} />
              ))}
            </div>
          ) : null}
        </div>

        {/* Project grid */}
        <section className="mt-5" aria-label="Projects">
          {localLoading ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-line/70 py-16 text-xs text-muted">
              <Spinner className="h-4 w-4" /> Loading your projects…
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={<FolderOpen className="h-6 w-6" />}
              title={items.length === 0 ? "No projects yet" : "No projects match your filters"}
              text={
                items.length === 0
                  ? "Pick a template and open the editor. Your project is saved automatically on this device."
                  : "Try another search, folder or sort order."
              }
              action={
                items.length === 0 ? (
                  <Link href="/templates">
                    <Button size="sm">
                      <Sparkles className="h-3.5 w-3.5" /> Browse templates
                    </Button>
                  </Link>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setQuery("");
                      setFolder("all");
                    }}
                  >
                    Clear filters
                  </Button>
                )
              }
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filtered.map((it) => (
                <ProjectCard
                  key={it.key}
                  item={it}
                  busy={busyKey === it.key}
                  onOpen={() => open(it)}
                  onToggleFavorite={() => void toggleFavorite(it)}
                  onDuplicate={() => void duplicate(it)}
                  onDelete={() => setPendingDelete(it)}
                />
              ))}
            </div>
          )}
        </section>

        {/* Export history */}
        <section className="mt-14" aria-label="Export history">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-2">Export history</p>
              <h2 className="mt-1.5 font-geist text-xl font-semibold tracking-tight text-ink">Recent exports</h2>
            </div>
          </div>
          {!signedIn ? (
            <div className="rounded-2xl border border-dashed border-line/70 px-5 py-8 text-center">
              <p className="text-sm font-medium text-ink">Export history is a cloud feature</p>
              <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-muted">
                Exports always work without an account. Sign in to keep a list of what you exported and at which settings.
              </p>
            </div>
          ) : exports.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line/70 px-5 py-8 text-center">
              <p className="text-sm font-medium text-ink">No exports recorded yet</p>
              <p className="mt-1 text-xs text-muted">Open a project, choose Export and render a video. It will appear here.</p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-line/70 bg-panel/70">
              <table className="w-full min-w-[640px] text-left text-xs">
                <thead className="border-b border-line/70 text-[10px] uppercase tracking-wider text-muted">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Project</th>
                    <th className="px-4 py-2.5 font-medium">Format</th>
                    <th className="px-4 py-2.5 font-medium">Output</th>
                    <th className="px-4 py-2.5 font-medium">Duration</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 font-medium">When</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/50">
                  {exports.map((e) => (
                    <tr key={e._id} className="text-ink/90">
                      <td className="max-w-[220px] truncate px-4 py-2.5 font-medium">{e.projectName}</td>
                      <td className="px-4 py-2.5">
                        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase">
                          <Film className="h-3 w-3 text-accent-2" /> {e.format}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-muted">
                        {e.resolution} · {e.frameRate} fps{e.width && e.height ? ` · ${e.width}×${e.height}` : ""}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11px]">{Number(e.duration).toFixed(1)}s</td>
                      <td className="px-4 py-2.5">
                        <Badge tone={e.status === "completed" ? "ok" : e.status === "failed" ? "danger" : "default"}>{e.status}</Badge>
                      </td>
                      <td className="px-4 py-2.5 text-[11px] text-muted">{formatRelative(e.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {signedIn ? (
            <p className="mt-3 flex items-center gap-1.5 text-[10px] text-muted/70">
              <Download className="h-3 w-3" /> Exported video files are downloaded to your device and are not stored in the cloud.
            </p>
          ) : null}
        </section>

        {session?.user ? (
          <p className="mt-8 text-center text-[11px] text-muted/70">
            Signed in as {session.user.email ?? session.user.name}. Manage your account in{" "}
            <Link href="/account" className="text-accent-2 hover:text-white">
              Account settings
            </Link>
            .
          </p>
        ) : null}
      </main>

      <Modal
        open={!!pendingDelete}
        onClose={() => (!deleting ? setPendingDelete(null) : undefined)}
        title="Delete project?"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setPendingDelete(null)} disabled={deleting}>
              Keep project
            </Button>
            <Button variant="danger" size="sm" onClick={() => void confirmDelete()} disabled={deleting}>
              {deleting ? <Spinner className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5" />} Delete project
            </Button>
          </div>
        }
      >
        {pendingDelete ? (
          <div className="flex flex-col gap-3 text-xs leading-relaxed text-muted">
            <p>
              <span className="font-medium text-ink">“{pendingDelete.name}”</span> will be removed
              {pendingDelete.source === "cloud" ? " from the cloud" : pendingDelete.source === "both" ? " from this device and from the cloud" : " from this device"}.
            </p>
            <p className="rounded-xl border border-line/70 bg-base-2/60 px-3 py-2">
              {pendingDelete.source === "both" || pendingDelete.source === "cloud"
                ? "The project settings, text layers and thumbnail are deleted. Media files in your browser library are not removed. This cannot be undone."
                : "The project settings, text layers and thumbnail on this device are deleted. Media files in your browser library are not removed. This cannot be undone."}
            </p>
          </div>
        ) : null}
      </Modal>
      <SiteFooter />
    </div>
  );
}

function FolderChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors",
        active ? "border-accent/60 bg-accent/15 text-white" : "border-line/70 bg-panel/60 text-muted hover:text-ink",
      )}
    >
      {label}
    </button>
  );
}

function ProjectCard({
  item,
  busy,
  onOpen,
  onToggleFavorite,
  onDuplicate,
  onDelete,
}: {
  item: Item;
  busy: boolean;
  onOpen: () => void;
  onToggleFavorite: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const def = getTemplate(item.templateId);
  return (
    <div className="group relative flex flex-col overflow-hidden rounded-2xl border border-line/70 bg-panel/85 transition-all hover:-translate-y-0.5 hover:border-accent/45 hover:shadow-[0_18px_50px_-24px_rgba(0,0,0,0.9)]">
      <button type="button" onClick={onOpen} className="relative block aspect-video w-full cursor-pointer overflow-hidden bg-base-2 text-left" aria-label={`Open project ${item.name}`}>
        {item.thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.thumbnail} alt="" className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" draggable={false} />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-gradient-to-br from-[#17171b] via-base-2 to-[#0a0a0c]">
            <span className="font-geist text-lg font-semibold text-white/80">{def.name}</span>
            <span className="text-[10px] text-muted">No thumbnail yet · open and save to create one</span>
          </div>
        )}
        <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-black/55 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wide text-white/85 backdrop-blur">
          {item.source === "cloud" ? "Cloud" : item.source === "both" ? "Synced" : "Local"}
        </span>
        <span className="absolute bottom-2 left-2 rounded-md bg-black/55 px-1.5 py-0.5 font-mono text-[10px] text-white/85 backdrop-blur">{item.aspectRatio}</span>
        <span className="absolute bottom-2 right-2 rounded-md bg-black/55 px-1.5 py-0.5 font-mono text-[10px] text-white/85 backdrop-blur">
          {item.duration.toFixed(0)}s · {item.fps}fps
        </span>
      </button>

      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <div className="flex items-start justify-between gap-2">
          <h3 className="truncate text-[13px] font-semibold tracking-tight text-ink" title={item.name}>
            {item.name}
          </h3>
          <button
            type="button"
            onClick={onToggleFavorite}
            disabled={busy}
            aria-label={item.favorite ? "Remove from favorites" : "Add to favorites"}
            aria-pressed={item.favorite}
            className={cn(
              "flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md transition-colors hover:bg-white/5 disabled:opacity-50",
              item.favorite ? "text-pink-400" : "text-muted hover:text-pink-300",
            )}
          >
            <Heart className={cn("h-3.5 w-3.5", item.favorite && "fill-pink-400")} />
          </button>
        </div>
        <p className="text-[11px] text-muted">
          {def.name}
          {item.folder ? ` · ${item.folder}` : ""}
        </p>
        <p className="text-[10px] text-muted/70">Updated {formatRelative(item.updatedAt)}</p>

        <div className="mt-2 flex items-center gap-1.5">
          <Button size="xs" onClick={onOpen} className="flex-1">
            Open <ArrowUpRight className="h-3 w-3" />
          </Button>
          <button
            type="button"
            onClick={onDuplicate}
            disabled={busy}
            title="Duplicate project"
            aria-label={`Duplicate ${item.name}`}
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-line/80 text-muted hover:text-ink disabled:opacity-40"
          >
            <Copy className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            disabled={busy}
            title="Delete project"
            aria-label={`Delete ${item.name}`}
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-line/80 text-muted hover:border-danger/40 hover:bg-danger/10 hover:text-red-300 disabled:opacity-40"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
        {item.source === "both" || item.source === "local" ? (
          <span className="mt-1 inline-flex items-center gap-1 text-[10px] text-muted/60">
            <HardDrive className="h-3 w-3" /> {item.source === "both" ? "Also saved in the cloud" : "Saved in this browser"}
          </span>
        ) : null}
      </div>
    </div>
  );
}
