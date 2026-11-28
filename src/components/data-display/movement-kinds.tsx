import { ArrowRightLeft, HeartPulse, PackagePlus, SlidersHorizontal, Undo2, Trash2, ClipboardCheck, type LucideIcon } from "lucide-react";
import type { RecordKind, StockMovementType } from "@/components/service-gateway/contract";

/**
 * One visual identity per movement, used in the Record drawer, history, badges and flow strips.
 * The route along Supplier -> Store -> Department -> Patient care comes from the Floor study:
 * each kind owns one segment of that path.
 */
export interface MovementKindMeta {
  kind: RecordKind;
  label: string; // action name
  short: string;
  pastTense: string;
  icon: LucideIcon;
  from: string;
  to: string;
  segment: 0 | 1 | 2; // which hop of the flow path it covers
  plain: string;
  effect: string;
  text: string; // token-backed classes
  tint: string;
  border: string;
  solid: string;
  hover: string;
}

export const FLOW_NODES = ["Supplier", "Store", "Department", "Patient care"] as const;

export const MOVEMENT_KINDS: Record<RecordKind, MovementKindMeta> = {
  RECEIPT: {
    kind: "RECEIPT",
    label: "Receive stock",
    short: "Receive",
    pastTense: "Received",
    icon: PackagePlus,
    from: "Supplier",
    to: "Store",
    segment: 0,
    plain: "New stock arrives from a supplier and is counted into a store.",
    effect: "Facility stock goes up.",
    text: "text-receive-ink",
    tint: "bg-receive-tint",
    border: "border-receive",
    solid: "bg-receive",
    hover: "hover:bg-receive-tint",
  },
  ISSUE: {
    kind: "ISSUE",
    label: "Issue to department",
    short: "Issue",
    pastTense: "Issued",
    icon: ArrowRightLeft,
    from: "Store",
    to: "Department",
    segment: 1,
    plain: "Stock moves from one location to another inside the facility. Nothing is used yet.",
    effect: "Facility stock is unchanged; only its location changes.",
    text: "text-issue-ink",
    tint: "bg-issue-tint",
    border: "border-issue",
    solid: "bg-issue",
    hover: "hover:bg-issue-tint",
  },
  RETURN: {
    kind: "RETURN", label: "Return to store", short: "Return", pastTense: "Returned",
    icon: Undo2, from: "Department", to: "Store", segment: 1,
    plain: "Usable stock is returned from a department to a store.",
    effect: "Department stock goes down and store stock goes up. Facility total is unchanged.",
    text: "text-issue-ink", tint: "bg-issue-tint", border: "border-issue", solid: "bg-issue", hover: "hover:bg-issue-tint",
  },
  WASTE: {
    kind: "WASTE", label: "Record wastage", short: "Waste", pastTense: "Wasted",
    icon: Trash2, from: "Department", to: "Write-off", segment: 2,
    plain: "Stock is removed because it was damaged, contaminated or otherwise unusable.",
    effect: "Usable facility stock goes down. A reason is required.",
    text: "text-critical-text", tint: "bg-critical-tint", border: "border-critical", solid: "bg-critical", hover: "hover:bg-critical-tint",
  },
  ADJUSTMENT: {
    kind: "ADJUSTMENT", label: "Stock-count adjustment", short: "Adjust", pastTense: "Adjusted",
    icon: ClipboardCheck, from: "Physical count", to: "Stock ledger", segment: 1,
    plain: "A verified physical count is reconciled against the recorded stock balance.",
    effect: "The ledger receives an adjustment event; the prior balance is never overwritten. A reason is required.",
    text: "text-info-text", tint: "bg-info-tint", border: "border-info", solid: "bg-info", hover: "hover:bg-info-tint",
  },
  CONSUMPTION: {
    kind: "CONSUMPTION",
    label: "Record use",
    short: "Use",
    pastTense: "Used",
    icon: HeartPulse,
    from: "Department",
    to: "Patient care",
    segment: 2,
    plain: "Stock was used in patient care at the department that holds it.",
    effect: "Facility stock goes down. This is what consumption reports count.",
    text: "text-consume-ink",
    tint: "bg-consume-tint",
    border: "border-consume",
    solid: "bg-consume",
    hover: "hover:bg-consume-tint",
  },
};

export function kindOfMovement(type: StockMovementType): RecordKind | null {
  if (type === "RECEIPT") return "RECEIPT";
  if (type === "INTERNAL_TRANSFER_IN" || type === "INTERNAL_TRANSFER_OUT") return "ISSUE";
  if (type === "CONSUMPTION" || type === "PHARMACY_SALE") return "CONSUMPTION";
  if (type === "RETURN_FROM_DEPARTMENT" || type === "RETURN_TO_STORE") return "RETURN";
  if (type === "WASTAGE" || type === "EXPIRY") return "WASTE";
  if (type === "ADJUSTMENT_IN" || type === "ADJUSTMENT_OUT") return "ADJUSTMENT";
  return null;
}

const OTHER_LABELS: Partial<Record<StockMovementType, string>> = {
  PHARMACY_SALE: "Pharmacy sale",
  RETURN_TO_STORE: "Returned to store",
  WASTAGE: "Wastage",
  EXPIRY: "Expiry write-off",
  ADJUSTMENT_IN: "Count adjustment (in)",
  ADJUSTMENT_OUT: "Count adjustment (out)",
};

export function MovementTypeBadge({ type }: { type: StockMovementType }) {
  const kind = kindOfMovement(type);
  if (!kind) {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-line-strong px-2 py-0.5 text-xs font-semibold text-ink-2">
        <SlidersHorizontal aria-hidden className="size-3.5" />
        {OTHER_LABELS[type] ?? type}
      </span>
    );
  }
  const m = MOVEMENT_KINDS[kind];
  const Icon = m.icon;
  const label = type === "INTERNAL_TRANSFER_OUT" ? "Issued out" : type === "INTERNAL_TRANSFER_IN" ? "Issued in" : type === "RETURN_FROM_DEPARTMENT" ? "Returned from dept." : type === "RETURN_TO_STORE" ? "Returned to store" : m.pastTense;
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-semibold ${m.tint} ${m.text} ${m.border}`}>
      <Icon aria-hidden className="size-3.5" strokeWidth={2.25} />
      {label}
    </span>
  );
}
