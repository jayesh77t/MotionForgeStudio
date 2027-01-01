"use client";

import * as React from "react";
import { RotateCcw } from "lucide-react";
import { Slider } from "@/components/ui/primitives";

export interface KeySliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (v: number) => void;
  target?: string;
  property?: string;
  trackLabel?: string;
  allowKeyframe?: boolean;
  onReset?: () => void;
}

function formatNumber(v: number, step: number): string {
  const decimals = step >= 1 ? 0 : step >= 0.1 ? 1 : 2;
  return Number(v.toFixed(decimals)).toString();
}

export function KeySlider({ label, value, min, max, step = 0.01, unit, onChange, onReset }: KeySliderProps) {
  const [draft, setDraft] = React.useState<string | null>(null);

  const commit = (raw: string) => {
    const n = Number(raw);
    if (Number.isFinite(n)) onChange(Math.max(min, Math.min(max, n)));
    setDraft(null);
  };
  const display = formatNumber(value, step);

  return (
    <div className="group/row">
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1 truncate text-[11px] text-muted">
          <span className="truncate">{label}</span>
          {unit ? <span className="text-muted/60">{unit}</span> : null}
        </span>
        <div className="flex items-center gap-0.5">
          {onReset ? (
            <button
              type="button"
              onClick={onReset}
              title="Reset to default"
              aria-label={`Reset ${label}`}
              className="hidden h-5 w-5 cursor-pointer items-center justify-center rounded text-muted/60 hover:bg-white/8 hover:text-ink group-hover/row:flex"
            >
              <RotateCcw className="h-2.5 w-2.5" />
            </button>
          ) : null}
          <input
            aria-label={`${label} value`}
            type="number"
            value={draft ?? display}
            min={min}
            max={max}
            step={step}
            onFocus={(e) => {
              setDraft(display);
              e.currentTarget.select();
            }}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={(e) => commit(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                commit((e.target as HTMLInputElement).value);
                (e.target as HTMLInputElement).blur();
              } else if (e.key === "Escape") {
                setDraft(null);
                (e.target as HTMLInputElement).blur();
              }
            }}
            className="h-5 w-[52px] rounded border border-transparent bg-white/[0.03] px-1 text-right font-mono text-[11px] tabular-nums text-ink outline-none transition-colors hover:border-line focus:border-accent/60 focus:bg-base-2"
          />
        </div>
      </div>
      <Slider value={value} min={min} max={max} step={step} onChange={onChange} ariaLabel={label} />
    </div>
  );
}

export interface KeyColorProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  target?: string;
  property?: string;
  trackLabel?: string;
  allowKeyframe?: boolean;
}

export function KeyColor({ label, value, onChange }: KeyColorProps) {
  const [hex, setHex] = React.useState<string | null>(null);
  const valid = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value) ? value : "#ffffff";
  const commit = (raw: string) => {
    let v = raw.trim();
    if (!v.startsWith("#")) v = `#${v}`;
    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) onChange(v.toLowerCase());
    setHex(null);
  };
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2">
        <span className="truncate text-[11px] text-muted">{label}</span>
        <div className="flex items-center gap-0.5">
          <input
            aria-label={`${label} hex value`}
            value={hex ?? value}
            onChange={(e) => setHex(e.target.value)}
            onBlur={(e) => commit(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
              if (e.key === "Escape") setHex(null);
            }}
            className="h-5 w-[68px] rounded border border-transparent bg-white/[0.03] px-1 text-right font-mono text-[11px] uppercase text-ink outline-none hover:border-line focus:border-accent/60 focus:bg-base-2"
          />
        </div>
      </div>
      <div className="relative h-7 w-full overflow-hidden rounded-lg">
        <input type="color" className="mf-color absolute inset-0" value={valid} onChange={(e) => onChange(e.target.value)} aria-label={`${label} color`} />
      </div>
    </div>
  );
}
