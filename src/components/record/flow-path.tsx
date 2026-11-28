import { ArrowRight } from "lucide-react";
import { FLOW_NODES, MOVEMENT_KINDS } from "@/components/data-display/movement-kinds";
import type { RecordKind } from "@/components/service-gateway/contract";

/**
 * Supplier -> Store -> Department -> Patient care, with the hop a movement covers highlighted.
 * Static semantics, no data: it explains what each movement means wherever it appears.
 */
export function FlowPath({ active, className = "" }: { active?: RecordKind; className?: string }) {
  const seg = active ? MOVEMENT_KINDS[active].segment : -1;
  const kindForSeg = (i: number) => (Object.values(MOVEMENT_KINDS).find((m) => m.segment === i) ?? MOVEMENT_KINDS.RECEIPT);
  return (
    <ol className={`flex items-center gap-1 text-xs font-semibold text-ink-2 ${className}`} aria-label="Where stock moves">
      {FLOW_NODES.map((node, i) => {
        const lit = i === seg || i === seg + 1;
        const m = kindForSeg(Math.min(i, 2));
        return (
          <li key={node} className="flex min-w-0 items-center gap-1">
            <span className={`truncate rounded-full px-2 py-1 ${lit && active ? `${MOVEMENT_KINDS[active].tint} ${MOVEMENT_KINDS[active].text}` : "bg-canvas"}`}>{node}</span>
            {i < FLOW_NODES.length - 1 && <ArrowRight aria-hidden className={`size-3.5 shrink-0 ${i === seg ? m.text : "text-line-strong"}`} strokeWidth={i === seg ? 3 : 2} />}
          </li>
        );
      })}
    </ol>
  );
}
