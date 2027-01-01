import Link from "next/link";
import { cn } from "@/lib/utils";

/** Premium MotionForge mark: white-to-lavender tile with a forged "M" and a spark. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={cn("h-8 w-8 shrink-0", className)} aria-hidden>
      <defs>
        <linearGradient id="mf-logo-fill" x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="0.55" stopColor="#E9E7FF" />
          <stop offset="1" stopColor="#A9A9FF" />
        </linearGradient>
        <linearGradient id="mf-logo-shine" x1="20" y1="1.5" x2="20" y2="38.5" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" stopOpacity="0.85" />
          <stop offset="0.45" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="1.5" y="1.5" width="37" height="37" rx="11" fill="url(#mf-logo-fill)" />
      <rect x="2.5" y="2.5" width="35" height="35" rx="10" stroke="url(#mf-logo-shine)" strokeWidth="1.2" />
      <path
        d="M9.6 29.6V13.1c0-1 1.2-1.5 1.9-.8L20 20.6l8.5-8.3c.7-.7 1.9-.2 1.9.8v17.5h-4.5V19l-5.2 5.1c-.4.4-1 .4-1.4 0L14.1 19v10.6H9.6z"
        fill="#010101"
      />
      <circle cx="31.2" cy="9.6" r="1.7" fill="#010101" />
    </svg>
  );
}

export function Logo({
  href = "/",
  compact = false,
  className,
  markClassName,
}: {
  href?: string;
  compact?: boolean;
  className?: string;
  markClassName?: string;
}) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5 no-underline", className)} aria-label="MotionForge Studio home">
      <LogoMark className={cn("transition-transform duration-500 group-hover:rotate-[-8deg]", markClassName)} />
      {!compact && <span className="text-[19px] font-bold leading-none tracking-[-0.03em] text-white">MotionForge</span>}
    </Link>
  );
}
