import { ArrowRight } from "lucide-react";
import type { FlowTotals } from "@/components/service-gateway/contract";
import { MOVEMENT_KINDS } from "./movement-kinds";

/**
 * From the Floor study: the product's last N days drawn as the route stock takes. Received,
 * issued and consumed are three separate measures (PRD 18), never one "usage" number.
 */
export function FlowTotalsStrip({ flow, unit }: { flow: FlowTotals; unit: string }) {
  const hops = [
    { m: MOVEMENT_KINDS.RECEIPT, value: flow.received, sign: "+" },
    { m: MOVEMENT_KINDS.ISSUE, value: flow.issued, sign: "" },
    { m: MOVEMENT_KINDS.CONSUMPTION, value: flow.consumed, sign: "−" },
  ];
  return (
    <div className="@container">
      <ol className="grid gap-2 @md:grid-cols-3">
        {hops.map(({ m, value, sign }) => (
          <li key={m.kind} className={`grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 rounded-md border-l-4 bg-canvas p-3 @md:block @md:border-l-0 @md:border-t-4 ${m.border}`}>
            <p className={`inline-flex items-center gap-1.5 text-sm font-semibold ${m.text}`}>
              <m.icon aria-hidden className="size-4" />
              {m.pastTense}
            </p>
            <p className="text-2xl font-semibold text-ink tabular @md:mt-1">
              {sign}
              {value} <span className="text-sm font-normal text-ink-2">{unit}</span>
            </p>
            <p className="col-span-2 mt-1 flex items-center gap-1 text-xs text-ink-2">
              {m.from} <ArrowRight aria-hidden className="size-3" /> {m.to}
            </p>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-[13px] text-ink-2">Last {flow.windowDays} days. Issuing moves stock between locations and leaves the facility total unchanged; only use and write-offs reduce it.</p>
    </div>
  );
}
