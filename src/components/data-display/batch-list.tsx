import { MapPin } from "lucide-react";
import type { BatchStock } from "@/components/service-gateway/contract";
import { formatDay } from "@/components/ui/format";
import { StatusBadge } from "@/components/ui/status-badge";

/**
 * Stock batch rows (PRD 10.6): batch, expiry, usable quantity and status, plus where each batch
 * sits. Rows arrive in FEFO order from the service; the first usable one is marked.
 */
export function BatchList({ batches, unit, selectedBatchId, renderActions }: { batches: BatchStock[]; unit: string; selectedBatchId?: string; renderActions?: (b: BatchStock) => React.ReactNode }) {
  const firstUsable = batches.find((b) => b.usableQuantity > 0)?.batchId;
  return (
    <ul className="divide-y divide-line rounded-md border border-line">
      {batches.map((b) => {
        const sel = b.batchId === selectedBatchId;
        return (
          <li key={b.batchId} className={`grid gap-2 p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center ${sel ? "bg-tint" : ""}`} aria-current={sel ? "true" : undefined}>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-ink">Batch {b.batchNumber ?? b.batchId}</span>
                <StatusBadge state={b.state} />
                {b.batchId === firstUsable && <span className="rounded-full bg-primary-tint px-2 py-0.5 text-xs font-semibold text-primary">First to expire</span>}
              </div>
              <p className="mt-1 text-sm text-ink-2">
                {b.expiryDate ? `Expires ${formatDay(b.expiryDate)}` : "No expiry recorded"}.{" "}
                <span className="font-semibold text-ink tabular">
                  {b.usableQuantity} {unit} usable
                </span>
                {b.onHandQuantity !== b.usableQuantity && <span className="tabular"> of {b.onHandQuantity} on hand</span>}
              </p>
              {b.byLocation.length > 0 && (
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                  {b.byLocation.map((l) => (
                    <li key={l.locationId} className="inline-flex items-center gap-1 rounded-full bg-canvas px-2 py-0.5 text-xs text-ink">
                      <MapPin aria-hidden className="size-3 text-ink-2" />
                      {l.locationName} <span className="font-semibold tabular">{l.usableQuantity}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {renderActions && <div className="flex flex-wrap gap-1.5 sm:justify-end">{renderActions(b)}</div>}
          </li>
        );
      })}
    </ul>
  );
}
