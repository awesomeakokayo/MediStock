"use client";

import { X } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";

/** Visible and focusable. checkVisibility() also rules out routes Activity has hidden. */
function isVisible(el: HTMLElement) {
  return el.isConnected && (typeof el.checkVisibility === "function" ? el.checkVisibility() : true);
}

/** Trigger carried across an unmount and remount of the same open drawer. */
let pendingReturn: HTMLElement | null = null;

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';

/**
 * Responsive drawer (PRD 10.6): full-height bottom sheet on phones, right drawer from 640px
 * (420px wide) and 1024px (480px). Traps Tab, closes on Escape or scrim, and returns focus to
 * whatever had it when the drawer opened.
 */
export function Drawer({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  side = "responsive",
  initialFocus,
  focusKey,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  side?: "responsive" | "bottom";
  initialFocus?: string; // selector inside the panel
  focusKey?: string; // change it (for example the step) to move focus back to the top of the panel
}) {
  const panel = useRef<HTMLDivElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const descId = useId();
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    // A drawer can remount while open (a navigation re-rendering its Suspense boundary, or
    // Strict Mode). Then focus is already on <body>, so keep the original trigger instead.
    const active = document.activeElement as HTMLElement | null;
    returnTo.current = active && active !== document.body && !active.closest("[role=dialog]") ? active : pendingReturn;
    const p = panel.current;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopPropagation();
        closeRef.current();
        return;
      }
      if (e.key !== "Tab" || !p) return;
      const items = Array.from(p.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => isVisible(el) || el === document.activeElement);
      if (!items.length) return;
      const firstEl = items[0];
      const lastEl = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === firstEl || !p.contains(document.activeElement))) {
        e.preventDefault();
        lastEl.focus();
      } else if (!e.shiftKey && (document.activeElement === lastEl || !p.contains(document.activeElement))) {
        e.preventDefault();
        firstEl.focus();
      }
    }
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.body.style.overflow = prevOverflow;
      const target = returnTo.current;
      pendingReturn = target;
      // Return focus after the closing render; fall back to the page title. If a modal is open
      // again by then (a remount, not a close), leave focus where that modal put it.
      requestAnimationFrame(() => {
        if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
        pendingReturn = null;
        if (target && isVisible(target)) target.focus();
        else Array.from(document.querySelectorAll<HTMLElement>("main [data-page-title]")).find(isVisible)?.focus();
      });
    };
  }, [open]);

  // Focus into the panel on open, and again whenever focusKey changes (e.g. form -> review).
  useEffect(() => {
    if (!open) return;
    const p = panel.current;
    const first = (initialFocus && p?.querySelector<HTMLElement>(initialFocus)) || p?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();
  }, [open, initialFocus, focusKey]);

  if (!open) return null;

  const placement =
    side === "bottom"
      ? "inset-x-0 bottom-0 max-h-[85dvh] rounded-t-lg starting:translate-y-full"
      : "inset-x-0 bottom-0 top-3 rounded-t-lg starting:translate-y-full sm:inset-y-0 sm:left-auto sm:right-0 sm:top-0 sm:w-(--cg-drawer-w-tablet) sm:rounded-none sm:rounded-l-lg sm:starting:translate-x-full sm:starting:translate-y-0 lg:w-(--cg-drawer-w-desktop)";

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-scrim transition-opacity duration-200 starting:opacity-0" onClick={onClose} aria-hidden />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className={`absolute flex flex-col bg-surface shadow-overlay transition-transform duration-200 ease-out ${placement}`}
      >
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line sm:hidden" aria-hidden />
        <div className="flex items-start gap-3 border-b border-line px-4 pb-3 pt-3 sm:px-6 sm:pt-5">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-lg font-semibold text-ink">
              {title}
            </h2>
            {description && (
              <div id={descId} className="mt-0.5 text-sm text-ink-2">
                {description}
              </div>
            )}
          </div>
          <button type="button" onClick={onClose} className="-mr-2 inline-flex size-11 items-center justify-center rounded-sm text-ink-2 hover:bg-hover sm:size-10" aria-label="Close">
            <X aria-hidden className="size-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6">{children}</div>
        {footer && <div className="flex gap-2 border-t border-line bg-surface px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6">{footer}</div>}
      </div>
    </div>
  );
}
