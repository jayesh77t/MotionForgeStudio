"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowUpRight, Menu, User as UserIcon, X } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/templates", label: "Templates" },
  { href: "/editor", label: "Editor" },
  { href: "/dashboard", label: "Dashboard" },
];

export function SiteHeader({ transparent = false }: { transparent?: boolean }) {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <>
      <header className={cn("sticky top-0 z-50 w-full px-[5vw] pt-4", transparent && "absolute left-0 top-0")}>
        <nav
          aria-label="Main"
          className="relative mx-auto flex h-[62px] w-full items-center rounded-[15px] bg-black/55 px-2 pl-5 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08),inset_0_0_40px_rgba(255,255,255,0.05)] backdrop-blur-xl"
        >
          <Logo />
          <div className="absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-7 md:flex">
            {LINKS.map((l) => {
              const active = l.href === "/" ? pathname === "/" : pathname === l.href || pathname.startsWith(`${l.href}/`);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className={cn("text-sm transition-all duration-200", active ? "text-white" : "text-white/85 hover:text-white/50")}
                >
                  {l.label}
                </Link>
              );
            })}
          </div>

          <div className="ml-auto hidden items-center gap-2 sm:flex">
            {status === "authenticated" ? (
              <Link href="/account" className="flex items-center gap-2 rounded-full px-2 py-1.5 text-sm text-white/70 transition-colors hover:text-white">
                <span className="flex h-7 w-7 items-center justify-center overflow-hidden rounded-full bg-white/[0.08] text-[11px] font-semibold text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.14)]">
                  {session.user?.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={session.user.image} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    (session.user?.name?.slice(0, 1).toUpperCase() ?? <UserIcon className="h-3.5 w-3.5" />)
                  )}
                </span>
                <span className="hidden max-w-[120px] truncate lg:inline">{session.user?.name ?? "Account"}</span>
              </Link>
            ) : (
              <Link href="/auth/signin" className="px-3 text-sm text-white/70 transition-colors hover:text-white">
                Sign in
              </Link>
            )}
            <Link href="/editor" className="mf-pill mf-pill-white !h-11 !text-[14px]">
              Open the editor
              <span className="mf-pill-circle">
                <ArrowUpRight />
              </span>
            </Link>
          </div>

          <button
            type="button"
            className="ml-auto inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-[10px] bg-white/[0.03] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.14)] sm:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </nav>
      </header>

      {open ? (
        <div className="fixed inset-0 z-40 flex flex-col justify-center gap-[4vh] bg-black/85 px-[6vw] pb-8 pt-24 backdrop-blur-xl sm:hidden">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className="text-[11vw] font-bold leading-none tracking-[-0.03em] text-white"
            >
              {l.label}
            </Link>
          ))}
          <Link href={status === "authenticated" ? "/account" : "/auth/signin"} onClick={() => setOpen(false)} className="text-[5vw] text-white/60">
            {status === "authenticated" ? "Account" : "Sign in"}
          </Link>
          <Link href="/editor" onClick={() => setOpen(false)} className="mf-pill mf-pill-white self-start">
            Open the editor
            <span className="mf-pill-circle">
              <ArrowUpRight />
            </span>
          </Link>
        </div>
      ) : null}
    </>
  );
}
