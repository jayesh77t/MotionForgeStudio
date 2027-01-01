"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import { AlertCircle, ArrowRight, Cloud, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/primitives";
import { LogoMark } from "@/components/ui/Logo";

const ERROR_MESSAGES: Record<string, string> = {
  OAuthAccountNotLinked: "This email is already linked to another sign-in method.",
  OAuthSignin: "Google sign-in could not start. Check the server configuration and try again.",
  OAuthCallback: "Google sign-in could not be completed. Try again.",
  AccessDenied: "Access was denied. Use a Google account and try again.",
  Configuration: "Sign-in is not configured on this server yet.",
  Callback: "The sign-in callback failed. Try again.",
  Verification: "The sign-in link has expired. Try again.",
  Default: "Sign-in failed. Try again in a moment.",
};

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.98.66-2.24 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.2 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1a11 11 0 0 0-9.82 6.05l3.66 2.84c.87-2.6 3.3-4.51 6.16-4.51z" />
    </svg>
  );
}

export function SignInCard() {
  const search = useSearchParams();
  const { status, data } = useSession();
  const [busy, setBusy] = React.useState(false);
  const [localError, setLocalError] = React.useState<string | null>(null);
  const callbackUrl = React.useMemo(() => {
    const raw = search.get("callbackUrl");
    if (raw && raw.startsWith("/") && !raw.startsWith("//")) return raw;
    return "/dashboard";
  }, [search]);
  const errorCode = search.get("error");
  const error = localError ?? (errorCode ? (ERROR_MESSAGES[errorCode] ?? ERROR_MESSAGES.Default) : null);

  const handleGoogle = async () => {
    setBusy(true);
    setLocalError(null);
    try {
      await signIn("google", { callbackUrl });
    } catch {
      setLocalError("Sign-in could not start. Check your connection and try again.");
      setBusy(false);
    }
  };

  if (status === "authenticated") {
    return (
      <div className="relative w-full max-w-md rounded-2xl border border-line/80 bg-panel/90 p-7 text-center shadow-[0_30px_80px_-30px_rgba(0,0,0,0.8)] backdrop-blur">
        <LogoMark className="mx-auto h-12 w-12" />
        <h1 className="mt-4 font-geist text-xl font-semibold text-ink">You are signed in</h1>
        <p className="mt-1.5 text-xs leading-relaxed text-muted">
          Signed in as <span className="text-ink">{data?.user?.email ?? data?.user?.name ?? "your Google account"}</span>.
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <Link href={callbackUrl}>
            <Button className="w-full">
              Continue <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
          <Link href="/dashboard">
            <Button variant="secondary" className="w-full">
              Go to dashboard
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full max-w-md rounded-2xl border border-line/80 bg-panel/90 p-7 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.8)] backdrop-blur">
      <LogoMark className="h-11 w-11" />
      <h1 className="mt-4 font-geist text-2xl font-semibold tracking-tight text-ink">Sign in to MotionForge</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Use your Google account to save projects to the cloud, keep export history and sync favorites across devices.
      </p>

      {error ? (
        <div className="mt-4 flex items-start gap-2 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5 text-xs leading-relaxed text-red-200" role="alert">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      <Button size="lg" onClick={() => void handleGoogle()} disabled={busy || status === "loading"} className="mt-5 w-full bg-white text-[#1f1f1f] shadow-none hover:bg-white/90">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleIcon />}
        {busy ? "Opening Google…" : "Continue with Google"}
      </Button>

      <div className="mt-4 rounded-xl border border-line/70 bg-base-2/70 px-3 py-2.5">
        <p className="flex items-center gap-1.5 text-[11px] font-medium text-ink">
          <Cloud className="h-3.5 w-3.5 text-accent-2" /> What goes to the cloud
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-muted">
          Your project settings, text and logo layers, thumbnail and export history. Your uploaded images and videos stay in this browser. You can keep using the editor without an account.
        </p>
      </div>

      <div className="mt-5 flex items-center justify-between text-[11px] text-muted">
        <Link href="/editor" className="hover:text-ink">
          Continue without an account
        </Link>
        <Link href="/privacy" className="hover:text-ink">
          Privacy policy
        </Link>
      </div>
      <p className="mt-4 text-center text-[10px] leading-relaxed text-muted/70">
        By continuing, you agree to the <Link href="/terms" className="underline hover:text-ink">Terms of Service</Link>.
      </p>
    </div>
  );
}
