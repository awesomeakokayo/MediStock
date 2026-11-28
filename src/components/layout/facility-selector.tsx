"use client";

import { Building2, Check, ChevronDown, Unplug } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { UnavailablePanel } from "@/components/service-gateway/unavailable";
import { useFacility } from "./facility-context";

const TYPE_LABEL: Record<string, string> = { HOSPITAL: "Hospital", CLINIC: "Clinic", PHARMACY: "Pharmacy", LABORATORY: "Laboratory", PRIMARY_HEALTH_CENTRE: "Primary health centre" };

/** Dropdown on tablet and desktop, bottom sheet on phones (PRD 10.8), from one markup. */
export function FacilitySelector({ compact = false }: { compact?: boolean }) {
  const { facilities, facility, select } = useFacility();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  // Activity keeps hidden routes mounted; never come back to an open menu.
  useLayoutEffect(() => () => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>("button, summary, a")?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    }
    function onDown(e: PointerEvent) {
      if (!panel.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  const unavailable = facilities.status === "unavailable";
  const label = facility ? facility.name : unavailable ? "Facility not connected" : facilities.status === "loading" ? "Loading facilities" : "Choose a facility";

  return (
    <div className="relative min-w-0">
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`inline-flex min-h-11 max-w-full items-center gap-2 rounded-sm border border-line-strong bg-surface px-3 text-left text-sm font-semibold text-ink hover:bg-hover sm:min-h-10 ${compact ? "rounded-full" : ""}`}
      >
        {unavailable ? <Unplug aria-hidden className="size-4 shrink-0 text-info" /> : <Building2 aria-hidden className="size-4 shrink-0 text-ink-2" />}
        <span className="truncate">
          <span className="sr-only">Active facility: </span>
          {label}
        </span>
        {facility?.isDemo && <span className="hidden rounded-full bg-demo-bg px-1.5 text-xs font-semibold text-demo-text lg:inline">Demo</span>}
        <ChevronDown aria-hidden className="size-4 shrink-0 text-ink-2" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40 bg-scrim sm:hidden" aria-hidden />
          <div
            ref={panel}
            role="dialog"
            aria-label="Choose facility"
            className="fixed inset-x-0 bottom-0 z-50 max-h-[80dvh] overflow-y-auto rounded-t-lg border border-line bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-overlay sm:absolute sm:inset-x-auto sm:bottom-auto sm:left-0 sm:top-full sm:mt-2 sm:w-96 sm:rounded-md sm:pb-4"
          >
            <p className="mb-2 text-sm font-semibold text-ink">Facility</p>
            {facilities.status === "ok" ? (
              <ul className="space-y-1">
                {facilities.data.map((f) => (
                  <li key={f.id}>
                    <button
                      type="button"
                      onClick={() => {
                        select(f.id);
                        setOpen(false);
                        button.current?.focus();
                      }}
                      aria-pressed={f.id === facility?.id}
                      className="flex min-h-11 w-full items-center gap-3 rounded-sm px-2 text-left hover:bg-hover aria-pressed:bg-tint"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium text-ink">{f.name}</span>
                        <span className="text-xs text-ink-2">
                          {TYPE_LABEL[f.type] ?? f.type}
                          {f.isDemo ? ", demo data" : ""}
                        </span>
                      </span>
                      {f.id === facility?.id && <Check aria-hidden className="size-4 text-primary" />}
                    </button>
                  </li>
                ))}
              </ul>
            ) : facilities.status === "unavailable" ? (
              <UnavailablePanel serviceKey="facilities.listFacilities" title="Facilities are not connected yet" />
            ) : (
              <p className="text-ink-2">Loading facilities…</p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
