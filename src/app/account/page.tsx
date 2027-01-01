"use client";

import * as React from "react";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { AlertCircle, CheckCircle2, LogOut, Save, ShieldAlert, Trash2 } from "lucide-react";
import { ASPECT_RATIOS, RESOLUTIONS, FRAME_RATES } from "@/lib/aspect";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { Button, Modal, Select, Spinner, Switch } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

interface Profile {
  _id: string;
  name: string;
  email: string;
  image: string;
  preferences: {
    theme: "dark" | "system";
    defaultAspectRatio: string;
    defaultFrameRate: number;
    defaultResolution: string;
    autosave: boolean;
  };
  createdAt?: string;
}

export default function AccountPage() {
  const { status, data: session } = useSession();
  const [profile, setProfile] = React.useState<Profile | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [signingOut, setSigningOut] = React.useState(false);

  React.useEffect(() => {
    if (status !== "authenticated") {
      setProfile(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    (async () => {
      try {
        const res = await fetch("/api/user/profile");
        const d = (await res.json().catch(() => null)) as { profile?: Profile; error?: string } | null;
        if (cancelled) return;
        if (!res.ok || !d?.profile) setError(d?.error ?? "Could not load your profile.");
        else setProfile(d.profile);
      } catch {
        if (!cancelled) setError("Could not reach the server. Check your connection and try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [status]);

  const save = async () => {
    if (!profile) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profile.name.trim() || "Google user",
          preferences: profile.preferences,
        }),
      });
      const d = (await res.json().catch(() => null)) as { profile?: Profile; error?: string } | null;
      if (!res.ok || !d?.profile) {
        setError(d?.error ?? "Could not save your profile.");
      } else {
        setProfile(d.profile);
        setMessage("Profile saved.");
        setTimeout(() => setMessage(null), 3500);
      }
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const deleteAccount = async () => {
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch("/api/user/profile", { method: "DELETE" });
      const d = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setError(d?.error ?? "Could not delete the account. Try again.");
        setDeleting(false);
        setDeleteOpen(false);
        return;
      }
      setDeleteOpen(false);
      setDeleting(false);
      await signOut({ callbackUrl: "/" });
    } catch {
      setError("Could not reach the server. Try again.");
      setDeleting(false);
      setDeleteOpen(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    await signOut({ callbackUrl: "/" });
  };

  return (
    <div className="flex min-h-screen flex-col bg-base">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent-2">Account</p>
        <h1 className="mt-2 font-geist text-3xl font-semibold tracking-tight text-ink">Account settings</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">Manage your profile, editor defaults and cloud data. Your uploaded media is never stored on the server.</p>

        {status === "loading" ? (
          <div className="mt-10 flex items-center gap-2 text-xs text-muted">
            <Spinner className="h-4 w-4" /> Checking your session…
          </div>
        ) : status !== "authenticated" ? (
          <div className="mt-8 rounded-2xl border border-line/70 bg-panel/80 px-6 py-8 text-center">
            <p className="text-sm font-semibold text-ink">Sign in to manage your account</p>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-muted">
              Account settings, cloud projects and export history need a Google sign-in. The editor works without an account.
            </p>
            <Link href="/auth/signin?callbackUrl=/account" className="mt-4 inline-block">
              <Button size="sm">Sign in with Google</Button>
            </Link>
          </div>
        ) : loading && !profile ? (
          <div className="mt-10 flex items-center gap-2 text-xs text-muted">
            <Spinner className="h-4 w-4" /> Loading your profile…
          </div>
        ) : !profile ? (
          <div className="mt-8 flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-xs text-red-200" role="alert">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error ?? "Your profile could not be loaded."}
          </div>
        ) : (
          <>
            {error ? (
              <div className="mt-6 flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-xs text-red-200" role="alert">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {error}
              </div>
            ) : null}
            {message ? (
              <div className="mt-6 flex items-center gap-2 rounded-xl border border-emerald-400/25 bg-emerald-400/10 px-3 py-2.5 text-xs text-emerald-200" role="status">
                <CheckCircle2 className="h-3.5 w-3.5" /> {message}
              </div>
            ) : null}

            {/* Profile */}
            <section className="mt-7 rounded-2xl border border-line/70 bg-panel/80 p-5">
              <h2 className="text-sm font-semibold text-ink">Profile</h2>
              <div className="mt-4 flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-accent/30 bg-accent/10 text-lg font-semibold text-accent-2">
                  {profile.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={profile.image} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    (profile.name || profile.email || "U").slice(0, 1).toUpperCase()
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <label className="flex flex-col gap-1 text-[10px] font-medium uppercase tracking-wider text-muted">
                    Display name
                    <input
                      value={profile.name}
                      onChange={(e) => setProfile({ ...profile, name: e.target.value.slice(0, 120) })}
                      className="h-9 w-full rounded-lg border border-line/80 bg-base-2 px-2.5 text-xs normal-case tracking-normal text-ink outline-none focus:border-accent/70 focus:ring-2 focus:ring-accent/20"
                      aria-label="Display name"
                    />
                  </label>
                  <p className="mt-2 truncate text-[11px] text-muted">
                    Email: <span className="text-ink/90">{profile.email}</span>
                  </p>
                </div>
              </div>
            </section>

            {/* Preferences */}
            <section className="mt-5 rounded-2xl border border-line/70 bg-panel/80 p-5">
              <h2 className="text-sm font-semibold text-ink">Editor defaults</h2>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">These settings are saved to your account and used as hints for new projects.</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-[10px] font-medium uppercase tracking-wider text-muted">
                  Default aspect ratio
                  <Select
                    value={profile.preferences.defaultAspectRatio}
                    onChange={(e) => setProfile({ ...profile, preferences: { ...profile.preferences, defaultAspectRatio: e.target.value } })}
                    aria-label="Default aspect ratio"
                  >
                    {ASPECT_RATIOS.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.label} · {a.hint}
                      </option>
                    ))}
                  </Select>
                </label>
                <label className="flex flex-col gap-1 text-[10px] font-medium uppercase tracking-wider text-muted">
                  Default frame rate
                  <Select
                    value={String(profile.preferences.defaultFrameRate)}
                    onChange={(e) => setProfile({ ...profile, preferences: { ...profile.preferences, defaultFrameRate: Number(e.target.value) } })}
                    aria-label="Default frame rate"
                  >
                    {FRAME_RATES.map((f) => (
                      <option key={f} value={f}>
                        {f} fps
                      </option>
                    ))}
                  </Select>
                </label>
                <label className="flex flex-col gap-1 text-[10px] font-medium uppercase tracking-wider text-muted">
                  Default export resolution
                  <Select
                    value={profile.preferences.defaultResolution}
                    onChange={(e) => setProfile({ ...profile, preferences: { ...profile.preferences, defaultResolution: e.target.value } })}
                    aria-label="Default export resolution"
                  >
                    {RESOLUTIONS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.id}
                      </option>
                    ))}
                  </Select>
                </label>
                <div className="flex items-center justify-between rounded-xl border border-line/70 bg-base-2/60 px-3 py-2.5">
                  <div>
                    <p className="text-xs font-medium text-ink">Autosave to cloud</p>
                    <p className="text-[10px] text-muted">Sync edits to the cloud while you work.</p>
                  </div>
                  <Switch
                    checked={profile.preferences.autosave}
                    onChange={(v) => setProfile({ ...profile, preferences: { ...profile.preferences, autosave: v } })}
                    ariaLabel="Autosave to cloud"
                  />
                </div>
              </div>
              <div className="mt-5 flex items-center justify-between gap-3">
                <p className="text-[11px] text-muted">Signed in as {session.user?.email}.</p>
                <Button size="sm" onClick={() => void save()} disabled={saving}>
                  {saving ? <Spinner className="h-3.5 w-3.5" /> : <Save className="h-3.5 w-3.5" />} Save changes
                </Button>
              </div>
            </section>

            {/* Session */}
            <section className="mt-5 rounded-2xl border border-line/70 bg-panel/80 p-5">
              <h2 className="text-sm font-semibold text-ink">Session</h2>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] leading-relaxed text-muted">
                  Signing out stops cloud sync. Local projects and media in this browser stay available.
                </p>
                <Button size="sm" variant="secondary" onClick={() => void handleSignOut()} disabled={signingOut}>
                  {signingOut ? <Spinner className="h-3.5 w-3.5" /> : <LogOut className="h-3.5 w-3.5" />} Sign out
                </Button>
              </div>
            </section>

            {/* Danger zone */}
            <section className={cn("mt-5 rounded-2xl border border-danger/25 bg-danger/[0.04] p-5")}>
              <h2 className="flex items-center gap-2 text-sm font-semibold text-red-200">
                <ShieldAlert className="h-4 w-4" /> Danger zone
              </h2>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p className="max-w-md text-[11px] leading-relaxed text-muted">
                  Deleting your account removes your profile, cloud projects, favorites and export history from the server. This cannot be undone. Local projects and media in this browser are not removed.
                </p>
                <Button size="sm" variant="danger" onClick={() => setDeleteOpen(true)}>
                  <Trash2 className="h-3.5 w-3.5" /> Delete account
                </Button>
              </div>
            </section>
          </>
        )}
      </main>

      <Modal
        open={deleteOpen}
        onClose={() => (!deleting ? setDeleteOpen(false) : undefined)}
        title="Delete your account?"
        width="max-w-md"
        footer={
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="secondary" onClick={() => setDeleteOpen(false)} disabled={deleting}>
              Cancel
            </Button>
            <Button size="sm" variant="danger" onClick={() => void deleteAccount()} disabled={deleting}>
              {deleting ? <Spinner className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5" />} Delete my account
            </Button>
          </div>
        }
      >
        <p className="text-xs leading-relaxed text-muted">
          This permanently deletes your MotionForge profile, all cloud projects, favorites and export history for{" "}
          <span className="text-ink">{profile?.email}</span>. Local projects and browser media stay on this device. You will be signed out.
        </p>
      </Modal>
      <SiteFooter />
    </div>
  );
}
