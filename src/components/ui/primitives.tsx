"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { X } from "lucide-react";

/* ------------------------------------------------------------------ */
/* Button                                                              */
/* ------------------------------------------------------------------ */
type ButtonVariant = "primary" | "secondary" | "ghost" | "outline" | "danger" | "sky";
type ButtonSize = "xs" | "sm" | "md" | "lg" | "icon";

const buttonBase =
  "inline-flex items-center justify-center gap-2 rounded-full font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 disabled:opacity-45 disabled:pointer-events-none select-none whitespace-nowrap cursor-pointer";

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "bg-white text-black font-semibold shadow-[0_10px_30px_-12px_rgba(255,255,255,0.45)] hover:bg-white/90 active:scale-[0.98]",
  secondary:
    "bg-white/[0.04] text-white hover:bg-white/[0.09] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12),inset_0_0_14px_rgba(255,255,255,0.08)]",
  ghost: "text-white/60 hover:text-white hover:bg-white/[0.06]",
  outline: "text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.16)] hover:bg-white/[0.07]",
  danger: "bg-danger/15 text-red-300 hover:bg-danger/25 shadow-[inset_0_0_0_1px_rgba(255,69,58,0.3)]",
  sky: "bg-white/[0.06] text-white hover:bg-white/[0.12] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.14)]",
};

const buttonSizes: Record<ButtonSize, string> = {
  xs: "h-7 px-3 text-[11px]",
  sm: "h-8 px-3.5 text-xs",
  md: "h-9 px-4 text-[13px]",
  lg: "h-11 px-6 text-sm",
  icon: "h-8 w-8 p-0",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = "primary", size = "md", type = "button", ...props },
  ref,
) {
  return <button ref={ref} type={type} className={cn(buttonBase, buttonVariants[variant], buttonSizes[size], className)} {...props} />;
});

/* ------------------------------------------------------------------ */
/* IconButton                                                          */
/* ------------------------------------------------------------------ */
export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  tone?: "default" | "danger";
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { className, active, tone = "default", type = "button", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        "inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/60 transition-colors hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 disabled:pointer-events-none disabled:opacity-40",
        active && "bg-white/[0.14] text-white",
        tone === "danger" && "hover:bg-danger/15 hover:text-red-300",
        className,
      )}
      {...props}
    />
  );
});

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */
export const inputClass =
  "h-8 w-full rounded-xl border-0 bg-white/[0.04] px-2.5 text-xs text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)] placeholder:text-white/35 outline-none transition-colors focus:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.35)]";

export function TextInput({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(inputClass, className)} {...props} />;
}

export function Select({ className, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "h-8 w-full cursor-pointer appearance-none rounded-xl border-0 bg-white/[0.04] px-2.5 pr-6 text-xs text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)] outline-none transition-colors focus:shadow-[inset_0_0_0_1px_rgba(255,255,255,0.35)] bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2210%22 height=%226%22><path d=%22M1 1l4 4 4-4%22 stroke=%22%238a8a90%22 stroke-width=%221.5%22 fill=%22none%22/></svg>')] bg-[length:10px_6px] bg-[right_8px_center] bg-no-repeat",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("text-[11px] font-medium uppercase tracking-wider text-muted", className)} {...props} />;
}

/* ------------------------------------------------------------------ */
/* Slider row                                                          */
/* ------------------------------------------------------------------ */
export interface SliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  ariaLabel?: string;
  className?: string;
}

export function Slider({ value, min, max, step = 0.01, onChange, ariaLabel, className }: SliderProps) {
  return (
    <input
      type="range"
      className={cn("mf-range", className)}
      aria-label={ariaLabel}
      min={min}
      max={max}
      step={step}
      value={Number.isFinite(value) ? value : min}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Switch                                                              */
/* ------------------------------------------------------------------ */
export function Switch({ checked, onChange, ariaLabel }: { checked: boolean; onChange: (v: boolean) => void; ariaLabel?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-5 w-9 shrink-0 cursor-pointer rounded-full transition-colors",
        checked ? "bg-white" : "bg-white/[0.08] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)]",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 h-4 w-4 rounded-full shadow transition-all",
          checked ? "left-[18px] bg-black" : "left-0.5 bg-white",
        )}
      />
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Modal                                                               */
/* ------------------------------------------------------------------ */
export function Modal({
  open,
  onClose,
  title,
  children,
  width = "max-w-lg",
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  children: React.ReactNode;
  width?: string;
  footer?: React.ReactNode;
}) {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        className={cn(
          "mf-fade-up relative flex max-h-[88vh] w-full flex-col overflow-hidden rounded-[25px] bg-[#0b0b0c]/95 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1),inset_0_0_5vw_rgba(255,255,255,0.05),0_40px_100px_-30px_rgba(0,0,0,0.9)] backdrop-blur-xl",
          width,
        )}
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <h2 className="text-sm font-semibold text-white">{title}</h2>
          <IconButton onClick={onClose} aria-label="Close dialog">
            <X className="h-4 w-4" />
          </IconButton>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4" data-lenis-prevent>{children}</div>
        {footer ? <div className="border-t border-white/[0.08] bg-white/[0.02] px-5 py-3">{footer}</div> : null}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Misc                                                                */
/* ------------------------------------------------------------------ */
export function Badge({ children, tone = "default", className }: { children: React.ReactNode; tone?: "default" | "accent" | "sky" | "ok" | "danger" | "new"; className?: string }) {
  const tones: Record<string, string> = {
    default: "bg-white/[0.05] text-white/60 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)]",
    accent: "bg-white/[0.1] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.2)]",
    sky: "bg-white/[0.06] text-white/85 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.14)]",
    ok: "bg-ok/10 text-emerald-300 shadow-[inset_0_0_0_1px_rgba(77,225,52,0.25)]",
    danger: "bg-danger/10 text-red-300 shadow-[inset_0_0_0_1px_rgba(255,69,58,0.25)]",
    new: "bg-gradient-to-r from-white to-[#cfceff] text-black shadow-none",
  };
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide", tones[tone], className)}>{children}</span>;
}

export function SectionTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mb-2.5 flex items-center justify-between">
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">{children}</h3>
      {right}
    </div>
  );
}

export function EmptyState({ icon, title, text, action }: { icon?: React.ReactNode; title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-[25px] px-5 py-8 text-center shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]">
      {icon ? <div className="text-white/40">{icon}</div> : null}
      <p className="text-sm font-medium text-white">{title}</p>
      {text ? <p className="max-w-xs text-xs leading-relaxed text-muted">{text}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span className={cn("inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/20 border-t-white", className)} aria-hidden />
  );
}
