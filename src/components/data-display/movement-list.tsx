import type { MovementRow } from "@/components/service-gateway/contract";
import { formatDay } from "@/components/ui/format";
import { MovementTypeBadge, kindOfMovement } from "./movement-kinds";

const SIGN: Record<string, string> = { RECEIPT: "+", INTERNAL_TRANSFER_IN: "+", RETURN_TO_STORE: "+", ADJUSTMENT_IN: "+" };

/** Movement timeline (PRD 10.6). The sign shows what happened to that location's balance. */
export function MovementList({ rows, showProduct = true }: { rows: MovementRow[]; showProduct?: boolean }) {
  return (
    <ol className="divide-y divide-line">
      {rows.map((r) => {
        const kind = kindOfMovement(r.type);
        const route =
          r.type === "INTERNAL_TRANSFER_OUT" || r.type === "RETURN_FROM_DEPARTMENT"
            ? `${r.locationName} to ${r.counterpartLocationName ?? "another location"}`
            : r.type === "INTERNAL_TRANSFER_IN" || r.type === "RETURN_TO_STORE"
              ? `${r.counterpartLocationName ?? "another location"} to ${r.locationName}`
              : kind === "CONSUMPTION" ? `Used in ${r.locationName}` : r.locationName;
        return (
          <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 py-2.5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <MovementTypeBadge type={r.type} />
                {showProduct && <span className="truncate font-medium text-ink">{r.productName}</span>}
              </div>
              <p className="mt-0.5 text-[13px] text-ink-2">
                {route}
                {r.batchNumber ? `, batch ${r.batchNumber}` : ""}. {formatDay(r.occurredAt.slice(0, 10))}
                {r.reason ? `, ${r.reason}` : ""}{r.createdByLabel ? `, ${r.createdByLabel}` : ""}
              </p>
            </div>
            <p className="text-right font-semibold text-ink tabular">
              {SIGN[r.type] ?? "−"}
              {r.quantity} <span className="text-xs font-normal text-ink-2">{r.unitOfMeasure}</span>
            </p>
          </li>
        );
      })}
    </ol>
  );
}
