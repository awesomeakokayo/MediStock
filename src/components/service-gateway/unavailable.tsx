import { Unplug } from "lucide-react";
import type { ReactNode } from "react";
import type { ServiceKey } from "./contract";
import { SERVICE_NEEDS } from "./needs";

/**
 * Shown wherever a Track A service method is not registered yet. It says plainly that nothing is
 * connected, names the exact method and lists the fields the view needs, so the gap can be closed
 * without guesswork. It never shows placeholder numbers.
 */
export function UnavailablePanel({ serviceKey, title, children, compact = false }: { serviceKey: ServiceKey; title?: string; children?: ReactNode; compact?: boolean }) {
  const need = SERVICE_NEEDS[serviceKey];
  return (
    <div className="rounded-md border border-dashed border-line-strong bg-info-tint/60 p-4 text-ink" role="status" data-unavailable={serviceKey}>
      <div className="flex items-start gap-3">
        <Unplug aria-hidden className="mt-0.5 size-5 shrink-0 text-info" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{title ?? "Not connected yet"}</p>
          <p className="mt-0.5 text-ink-2">
            Needs <code className="rounded-sm [overflow-wrap:anywhere] bg-surface px-1 py-0.5 text-[13px] text-ink">{need.signature}</code> from the service layer (Track A). No values are shown until it is connected.
          </p>
          {!compact && (
            <details className="mt-2 text-ink-2">
              <summary className="cursor-pointer font-medium text-primary">Fields this view needs</summary>
              <p className="mt-1">
                Returns <code className="text-[13px] text-ink">{need.returns}</code>:
              </p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {need.fields.map((f) => (
                  <li key={f}>
                    <code className="break-words text-[13px] text-ink">{f}</code>
                  </li>
                ))}
              </ul>
            </details>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}

/** One-line variant for form controls and chips. */
export function UnavailableInline({ serviceKey, what }: { serviceKey: ServiceKey; what: string }) {
  return (
    <span className="inline-flex items-start gap-1.5 text-[13px] text-ink-2" data-unavailable={serviceKey}>
      <Unplug aria-hidden className="mt-0.5 size-3.5 shrink-0 text-info" />
      <span>
        {what} not connected: needs <code className="text-ink [overflow-wrap:anywhere]">{SERVICE_NEEDS[serviceKey].signature}</code>
      </span>
    </span>
  );
}
