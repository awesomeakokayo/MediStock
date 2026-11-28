import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ProductStockRow } from "@/components/service-gateway/contract";
import { formatDay } from "@/components/ui/format";
import { StatusBadge } from "@/components/ui/status-badge";

/** Cover as a short runway: filled share of a 30-day track, with the value written beside it. */
function CoverBar({ days }: { days: number | null }) {
  if (days === null) return <span className="text-[13px] text-ink-2">Not enough use</span>;
  return (
    <span className="flex items-center gap-2">
      <span className="relative h-2 w-20 rounded-full bg-canvas ring-1 ring-line" aria-hidden>
        <span className="absolute inset-y-0 left-0 rounded-full bg-chart-1" style={{ width: `${Math.min(100, (days / 30) * 100)}%` }} />
      </span>
      <span className="tabular text-ink">{days >= 30 ? "30+" : Math.round(days * 10) / 10} days</span>
    </span>
  );
}

/**
 * Inventory table (PRD 10.8): full table from 1024px, horizontally scrollable with a sticky first
 * column on tablets, and row cards on phones that always show name, usable quantity and status.
 */
export function StockTable({ rows, hrefFor, empty }: { rows: ProductStockRow[]; hrefFor: (r: ProductStockRow) => string; empty?: React.ReactNode }) {
  return (
    <>
      <ul className="divide-y divide-line rounded-md border border-line bg-surface sm:hidden">
        {rows.length === 0 && <li className="p-4">{empty}</li>}
        {rows.map((r) => (
          <li key={r.productId}>
            <Link href={hrefFor(r)} className="flex min-h-14 items-center gap-3 p-3 hover:bg-hover">
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-ink">{r.name}</span>
                  <StatusBadge state={r.state} />
                </span>
                <span className="mt-0.5 block text-[13px] text-ink-2">
                  <span className="font-semibold text-ink tabular">
                    {r.usableQuantity} {r.unitOfMeasure}
                  </span>{" "}
                  usable in {r.locationCount} {r.locationCount === 1 ? "location" : "locations"}
                  {r.nextExpiry ? `. Next expiry ${formatDay(r.nextExpiry.expiryDate)}` : ""}
                </span>
              </span>
              <ChevronRight aria-hidden className="size-4 text-ink-2" />
            </Link>
          </li>
        ))}
      </ul>
      <div className="hidden rounded-md border border-line bg-surface sm:block">
        <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <caption className="sr-only">Usable stock by product</caption>
          <thead className="bg-canvas text-left text-ink-2">
            <tr>
              <th scope="col" className="sticky left-0 bg-canvas px-4 py-2.5 font-medium">Product</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Status</th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium">Usable</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Cover</th>
              <th scope="col" className="px-4 py-2.5 font-medium">Next expiry</th>
              <th scope="col" className="px-4 py-2.5 text-right font-medium">Locations</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.productId} className="group border-t border-line hover:bg-hover">
                <th scope="row" className="sticky left-0 bg-surface px-4 py-3 text-left font-normal group-hover:bg-hover">
                  <Link href={hrefFor(r)} className="font-semibold text-ink underline-offset-2 hover:underline">
                    {r.name}
                  </Link>
                  <span className="block text-xs text-ink-2">
                    {r.localCode}, {r.category}
                  </span>
                </th>
                <td className="px-4 py-3">
                  <StatusBadge state={r.state} />
                </td>
                <td className="px-4 py-3 text-right font-semibold text-ink tabular">
                  {r.usableQuantity} <span className="font-normal text-ink-2">{r.unitOfMeasure}</span>
                </td>
                <td className="px-4 py-3">
                  <CoverBar days={r.daysOfCover} />
                </td>
                <td className="px-4 py-3 text-ink">{r.nextExpiry ? `${formatDay(r.nextExpiry.expiryDate)}${r.nextExpiry.batchNumber ? `, ${r.nextExpiry.batchNumber}` : ""}` : <span className="text-ink-2">None</span>}</td>
                <td className="px-4 py-3 text-right tabular">{r.locationCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
        {/* Empty and unavailable states sit outside the scroll area so they fit the container. */}
        {rows.length === 0 && <div className="border-t border-line p-4">{empty}</div>}
      </div>
    </>
  );
}
