import { CircleCheck, CircleX, ClockAlert, Eye, FlaskConical, OctagonAlert, Sparkles, TriangleAlert, type LucideIcon } from "lucide-react";
import type { StockState } from "@/components/service-gateway/contract";

type Tone = "critical" | "warning" | "success" | "info";

const TONE: Record<Tone, string> = {
  critical: "bg-critical-tint text-critical-text",
  warning: "bg-warning-tint text-warning-text",
  success: "bg-success-tint text-success-text",
  info: "bg-info-tint text-info-text",
};

/** PRD 10.4: every state is icon + text label + colour, never colour alone. */
export const STATE_BADGE: Record<StockState | "SIMULATED" | "ESTIMATE", { label: string; tone: Tone; icon: LucideIcon }> = {
  STOCKOUT: { label: "Stockout", tone: "critical", icon: OctagonAlert },
  EXPIRED: { label: "Expired", tone: "critical", icon: CircleX },
  LOW: { label: "Low stock", tone: "warning", icon: TriangleAlert },
  EXPIRING: { label: "Expiring soon", tone: "warning", icon: ClockAlert },
  MONITOR: { label: "Monitor", tone: "info", icon: Eye },
  OK: { label: "In stock", tone: "success", icon: CircleCheck },
  SIMULATED: { label: "Simulated", tone: "info", icon: FlaskConical },
  ESTIMATE: { label: "Estimate", tone: "info", icon: Sparkles },
};

export function StatusBadge({ state, label }: { state: keyof typeof STATE_BADGE; label?: string }) {
  const s = STATE_BADGE[state];
  const Icon = s.icon;
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${TONE[s.tone]}`}>
      <Icon aria-hidden className="size-3.5" strokeWidth={2.25} />
      {label ?? s.label}
    </span>
  );
}
