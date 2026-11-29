"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import {
  ArrowRightLeft, CircleCheck, CircleX, ClipboardCheck, ClockAlert, Eye, FlaskConical, HeartPulse, OctagonAlert,
  PackagePlus, Sparkles, Trash2, TriangleAlert, Undo2, type LucideIcon,
} from "lucide-react";
import type { RecordKind, StockState } from "@/components/service-gateway/contract";

export type Tone = "crit" | "warn" | "ok" | "info";

export const STATE_META: Record<StockState | "SIMULATED" | "ESTIMATE" | "PLANNED", { label: string; tone: Tone; icon: LucideIcon }> = {
  STOCKOUT: { label: "Stockout", tone: "crit", icon: OctagonAlert },
  EXPIRED: { label: "Expired", tone: "crit", icon: CircleX },
  LOW: { label: "Low stock", tone: "warn", icon: TriangleAlert },
  EXPIRING: { label: "Expiring soon", tone: "warn", icon: ClockAlert },
  MONITOR: { label: "Monitor", tone: "info", icon: Eye },
  OK: { label: "In stock", tone: "ok", icon: CircleCheck },
  SIMULATED: { label: "Simulated", tone: "info", icon: FlaskConical },
  ESTIMATE: { label: "Estimate", tone: "info", icon: Sparkles },
  PLANNED: { label: "Planned", tone: "info", icon: Sparkles },
};

export const TONE_CLASS: Record<Tone, { text: string; tint: string; solid: string; border: string; fill: string; stroke: string }> = {
  crit: { text: "text-t-crit-ink", tint: "bg-t-crit-tint", solid: "bg-t-crit", border: "border-t-crit", fill: "fill-t-crit", stroke: "stroke-t-crit" },
  warn: { text: "text-t-warn-ink", tint: "bg-t-warn-tint", solid: "bg-t-warn", border: "border-t-warn", fill: "fill-t-warn", stroke: "stroke-t-warn" },
  ok: { text: "text-t-ok-ink", tint: "bg-t-ok-tint", solid: "bg-t-ok", border: "border-t-ok", fill: "fill-t-ok", stroke: "stroke-t-ok" },
  info: { text: "text-t-info-ink", tint: "bg-t-info-tint", solid: "bg-t-info", border: "border-t-info", fill: "fill-t-info", stroke: "stroke-t-info" },
};

/** Status is always icon + text label + colour (WCAG 1.4.1). Variants change the shape only. */
export function StateMark({ state, label, variant = "pill", className = "" }: { state: keyof typeof STATE_META; label?: string; variant?: "pill" | "text" | "block" | "tag"; className?: string }) {
  const m = STATE_META[state];
  const t = TONE_CLASS[m.tone];
  const Icon = m.icon;
  const shape = {
    pill: `rounded-full px-2 py-0.5 text-xs font-semibold ${t.tint} ${t.text}`,
    text: `text-xs font-semibold ${t.text}`,
    block: `rounded-t px-2 py-1 text-xs font-semibold ${t.tint} ${t.text} border-l-[3px] ${t.border}`,
    tag: `rounded-t border px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${t.border} ${t.text}`,
  }[variant];
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap ${shape} ${className}`} data-state={state}>
      <Icon aria-hidden className="size-3.5 shrink-0" strokeWidth={2.25} />
      {label ?? m.label}
    </span>
  );
}

export const KIND_ICON: Record<RecordKind, LucideIcon> = {
  RECEIPT: PackagePlus, ISSUE: ArrowRightLeft, CONSUMPTION: HeartPulse, RETURN: Undo2, WASTE: Trash2, ADJUSTMENT: ClipboardCheck,
};
export const KIND_COLOR: Record<RecordKind, string> = {
  RECEIPT: "text-t-receive", ISSUE: "text-t-issue", CONSUMPTION: "text-t-consume", RETURN: "text-t-issue", WASTE: "text-t-crit-ink", ADJUSTMENT: "text-t-ink-2",
};
export const KIND_BG: Record<RecordKind, string> = {
  RECEIPT: "bg-t-receive", ISSUE: "bg-t-issue", CONSUMPTION: "bg-t-consume", RETURN: "bg-t-issue", WASTE: "bg-t-crit", ADJUSTMENT: "bg-t-ink-3",
};

export function SyntheticTag({ className = "", label = "Synthetic demo data" }: { className?: string; label?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-semibold uppercase tracking-wide text-t-ink-2 ${className}`}>
      <FlaskConical aria-hidden className="size-3.5" /> {label}
    </span>
  );
}

/* ---------- Form primitives (shape from theme tokens) ---------- */

export const T_INPUT = "min-h-11 w-full rounded-t border border-t-line-strong bg-t-surface px-3 text-[16px] text-t-ink sm:text-sm placeholder:text-t-ink-3 disabled:opacity-60 aria-[invalid=true]:border-t-crit";
export const T_BTN = "inline-flex min-h-11 items-center justify-center gap-2 rounded-t border px-4 text-sm font-semibold transition-colors duration-[var(--t-dur-1)] disabled:cursor-not-allowed disabled:opacity-55";
export const T_BTN_PRIMARY = `${T_BTN} border-t-accent bg-t-accent text-t-accent-ink hover:brightness-110`;
export const T_BTN_GHOST = `${T_BTN} border-t-line-strong bg-t-surface text-t-ink hover:bg-t-surface-2`;
export const T_BTN_QUIET = `${T_BTN} border-transparent bg-transparent text-t-ink hover:bg-t-surface-2`;

export function TField({ label, error, hint, required, children, className = "", name }: { label: ReactNode; error?: string; hint?: ReactNode; required?: boolean; className?: string; name?: string; children: (p: { id: string; "aria-invalid": boolean; "aria-describedby"?: string; name?: string; required?: boolean }) => ReactNode }) {
  const id = useId();
  const desc = error ? `${id}-err` : hint ? `${id}-hint` : undefined;
  return (
    <div className={`grid gap-1 ${className}`}>
      <label htmlFor={id} className="text-sm font-medium text-t-ink">{label}{required && <span className="text-t-ink-2"> (required)</span>}</label>
      {children({ id, "aria-invalid": !!error, "aria-describedby": desc, name, required })}
      {error ? <p id={`${id}-err`} className="text-[13px] font-medium text-t-crit-ink">{error}</p> : hint ? <p id={`${id}-hint`} className="text-[13px] text-t-ink-2">{hint}</p> : null}
    </div>
  );
}

export function Notice({ message }: { message: { tone: "ok" | "error"; text: string } | null }) {
  if (!message) return null;
  return message.tone === "ok"
    ? <p role="status" className="t-anim-fade inline-flex items-center gap-2 text-sm font-semibold text-t-ok-ink"><CircleCheck aria-hidden className="size-4" />{message.text}</p>
    : <p role="alert" className="t-anim-fade inline-flex items-center gap-2 text-sm font-semibold text-t-crit-ink"><TriangleAlert aria-hidden className="size-4" />{message.text}</p>;
}

/* ---------- Modal sheet with focus management ---------- */

const FOCUSABLE = "a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex='-1'])";

/**
 * Modal surface used by every theme's Record and palette. It traps focus, closes on Escape,
 * restores focus to the opener and moves focus when `focusKey` changes (e.g. review → saved).
 */
export function Sheet({ onClose, label, children, className = "", scrimClassName = "", initialFocus, focusKey, side = "right" }: {
  onClose: () => void; label: string; children: ReactNode; className?: string; scrimClassName?: string; initialFocus?: string; focusKey?: string; side?: "right" | "bottom" | "center" | "left" | "top";
}) {
  const ref = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);
  useEffect(() => {
    opener.current = document.activeElement;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
      (opener.current as HTMLElement | null)?.focus?.();
    };
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Query at focus time, not at effect time: the step that asked for focus may already be replaced.
    const pick = () => (initialFocus && el.querySelector<HTMLElement>(initialFocus)) || el.querySelector<HTMLElement>(FOCUSABLE) || el;
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => { if (el.isConnected) pick().focus({ preventScroll: true }); }));
    return () => cancelAnimationFrame(raf);
  }, [focusKey, initialFocus]);
  const place = {
    right: "inset-y-0 right-0 w-full sm:w-[min(480px,100vw)] t-anim-sheet-right",
    left: "inset-y-0 left-0 w-full sm:w-[min(420px,100vw)] t-anim-left",
    bottom: "inset-x-0 bottom-0 max-h-[92dvh] t-anim-sheet-up",
    top: "inset-x-0 top-0 t-anim-fade",
    center: "left-1/2 top-[10vh] w-[min(640px,calc(100vw-32px))] -translate-x-1/2 t-anim-pop",
  }[side];
  return (
    <div className="fixed inset-0 z-[80]" onKeyDown={(e) => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); }
      if (e.key === "Tab" && ref.current) {
        const f = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((n) => n.offsetParent !== null);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }}>
      <div aria-hidden className={`absolute inset-0 bg-t-scrim t-anim-fade ${scrimClassName}`} onClick={onClose} />
      <div ref={ref} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} className={`absolute flex flex-col outline-none ${place} ${className}`}>
        {children}
      </div>
    </div>
  );
}

/** Small helper: global keyboard shortcut, ignored while typing in a field. */
export function useHotkey(match: (e: KeyboardEvent) => boolean, fn: (e: KeyboardEvent) => void) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
      if (match(e) && (!typing || e.metaKey || e.ctrlKey)) fn(e);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  });
}

/** Linear scale helper for hand-drawn SVG charts. */
export function scale(d0: number, d1: number, r0: number, r1: number) {
  return (v: number) => (d1 === d0 ? r0 : r0 + ((v - d0) / (d1 - d0)) * (r1 - r0));
}

export function pathFrom(points: [number, number][]) {
  return points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
}
