import Link from "next/link";
import { Logo } from "@/components/ui/Logo";

const COLUMNS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: "Company",
    links: [
      { href: "/", label: "Home" },
      { href: "/templates", label: "Templates" },
      { href: "/editor", label: "Editor" },
      { href: "/dashboard", label: "Dashboard" },
    ],
  },
  {
    title: "Library",
    links: [
      { href: "/templates", label: "All templates" },
      { href: "/editor", label: "Start a blank project" },
      { href: "/dashboard", label: "Your projects" },
      { href: "/account", label: "Account" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/terms", label: "Terms of Service" },
      { href: "/privacy", label: "Privacy Policy" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="relative z-10 mt-auto px-[5vw] pb-6 pt-14">
      <div className="flex flex-col justify-between gap-10 md:flex-row">
        <div className="max-w-sm">
          <Logo />
          <p className="mt-4 text-sm leading-relaxed text-white/50">
            Harnessing cutting-edge motion technology to turn your stills into finished videos, right in your browser.
          </p>
          <div className="mt-4 flex flex-col gap-1 text-sm">
            <a href="mailto:freewatch077@gmail.com" className="w-fit text-white transition-opacity hover:opacity-60">
              freewatch077@gmail.com
            </a>
            <Link href="/editor" className="w-fit text-white transition-opacity hover:opacity-60">
              Open the editor
            </Link>
          </div>
        </div>
        <div className="flex flex-wrap gap-x-14 gap-y-8">
          {COLUMNS.map((col) => (
            <div key={col.title} className="flex flex-col gap-3.5">
              <h3 className="text-base font-normal text-white">{col.title}</h3>
              <ul className="flex flex-col gap-2">
                {col.links.map((l) => (
                  <li key={l.href + l.label}>
                    <Link href={l.href} className="text-sm text-white/50 transition-colors hover:text-white">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="my-8 h-px w-full bg-white/15" />
      <div className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-white/50">
        <p>© {new Date().getFullYear()} MotionForge Studio. All rights reserved.</p>
        <p>Built with Next.js, Three.js and WebCodecs. Media never leaves your browser.</p>
      </div>
    </footer>
  );
}
