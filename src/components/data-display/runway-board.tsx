import type { RunwayForecast } from "@/components/service-gateway/contract";

/**
 * Study 1 (Runway), drawn with PRD tokens on the ink surface. Each item is a runway: the bar ends
 * where usable stock runs out; a delivery is a cyan marker; the stretch with no stock is hatched
 * red; stock that will expire unused is hatched amber. A white look-ahead line crosses every row.
 * All positions come from the service's projection; the board only draws them.
 */

const DAY = 86_400_000;
export const offsetDays = (fromIso: string, toIso: string) => Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / DAY);
const pct = (d: number, h: number) => `${Math.max(0, Math.min(100, (d / h) * 100))}%`;
const HATCH_OUT = { backgroundImage: "repeating-linear-gradient(135deg, var(--cg-critical) 0 4px, color-mix(in oklab, var(--cg-critical) 30%, transparent) 4px 8px)" };
const HATCH_EXP = { backgroundImage: "repeating-linear-gradient(135deg, var(--cg-warning) 0 4px, color-mix(in oklab, var(--cg-warning) 30%, transparent) 4px 8px)" };
const BAR: Record<string, string> = { STOCKOUT: "bg-critical", EXPIRED: "bg-critical", LOW: "bg-warning", EXPIRING: "bg-success", MONITOR: "bg-success", OK: "bg-success" };

/** Where the cover bar ends: the first day the projection reaches zero, or the horizon. */
function coverEnd(projection: { day: number; usable: number }[], horizon: number) {
  for (let i = 1; i < projection.length; i++) {
    if (projection[i].usable <= 0) {
      const prev = projection[i - 1];
      const drop = prev.usable - projection[i].usable;
      return prev.day + (drop > 0 ? Math.min(1, prev.usable / drop) : 1);
    }
  }
  return horizon;
}

/** First day after `from` when stock is back above zero (a delivery landing). */
function refillDay(projection: { day: number; usable: number }[], from: number) {
  return projection.find((p) => p.day > from && p.usable > 0)?.day ?? null;
}

export interface RunwayRowModel {
  forecast: RunwayForecast;
  projection: { day: number; usable: number }[]; // the projection to draw (after a previewed action, if any)
  ghost?: boolean; // a previewed action is applied to this row
  ghostDeliveryDay?: number | null;
  expiringQty?: number | null;
}

export function stateAt(m: RunwayRowModel, day: number, today: string) {
  const usable = m.projection[Math.min(day, m.projection.length - 1)]?.usable ?? 0;
  const exp = m.forecast.expiring;
  const expDay = exp ? offsetDays(today, exp.date) : null;
  const expiredQty = exp && expDay !== null && day >= expDay ? (m.expiringQty ?? exp.quantityAtRisk) : 0;
  return { usable, out: day > 0 && usable <= 0, expiredQty };
}

export function RunwayScale({ horizon, cursor, cursorLabel }: { horizon: number; cursor: number; cursorLabel: string }) {
  const labels = [0, 7, 14, horizon].filter((v, i, a) => v <= horizon && a.indexOf(v) === i);
  return (
    <div className="relative h-9" aria-hidden>
      {Array.from({ length: horizon + 1 }, (_, d) => (
        <span key={d} className={`absolute bottom-0 w-px ${d % 7 === 0 ? "h-3 bg-sidebar-muted/60" : "h-1.5 bg-sidebar-muted/30"}`} style={{ left: pct(d, horizon) }} />
      ))}
      {labels.map((d) => (
        <span key={d} className={`absolute top-0 whitespace-nowrap text-xs font-semibold text-sidebar-muted ${d === 0 ? "" : d === horizon ? "-translate-x-full" : "-translate-x-1/2"}`} style={{ left: pct(d, horizon) }}>
          {d === 0 ? "Today" : `${d / 7} wk`}
        </span>
      ))}
      <span className="absolute -top-1 z-10 -translate-x-1/2 rounded-sm bg-sidebar-text px-1.5 py-0.5 text-xs font-bold text-sidebar tabular" style={{ left: pct(cursor, horizon) }}>
        {cursorLabel}
      </span>
    </div>
  );
}

export function RunwayBar({ m, horizon, cursor, today }: { m: RunwayRowModel; horizon: number; cursor: number; today: string }) {
  const f = m.forecast;
  const end = coverEnd(m.projection, horizon);
  const refill = end < horizon ? refillDay(m.projection, Math.floor(end)) : null;
  const delivery = f.nextDelivery ? offsetDays(today, f.nextDelivery.date) : null;
  const exp = f.expiring;
  const expDay = exp ? offsetDays(today, exp.date) : null;
  const expQty = m.expiringQty ?? exp?.quantityAtRisk ?? 0;
  const expDays = exp && f.averageDailyConsumption ? expQty / f.averageDailyConsumption : 0;
  const tone = end < horizon && !m.ghost ? "bg-critical" : BAR[f.state] ?? "bg-success";
  return (
    <div className="relative h-6">
      <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-sidebar-hover" />
      {Array.from({ length: Math.floor(horizon / 7) + 1 }, (_, i) => (
        <span key={i} aria-hidden className="absolute inset-y-0 w-px bg-sidebar-hover" style={{ left: pct(i * 7, horizon) }} />
      ))}
      <span className={`absolute top-1 h-4 rounded-sm ${tone}`} style={{ left: 0, width: pct(end, horizon) }} />
      {end < horizon && <span className="absolute top-1 h-4" style={{ left: pct(end, horizon), width: pct((refill ?? horizon) - end, horizon), ...HATCH_OUT }} />}
      {refill !== null && <span className="absolute top-1 h-4 rounded-sm bg-marker/45" style={{ left: pct(refill, horizon), width: pct(horizon - refill, horizon) }} />}
      {m.ghost && m.ghostDeliveryDay !== undefined && m.ghostDeliveryDay !== null && <span className="absolute top-0 h-6 rounded-sm border-2 border-dashed border-marker" style={{ left: pct(m.ghostDeliveryDay, horizon), width: pct(Math.min(horizon, delivery ?? horizon) - m.ghostDeliveryDay, horizon) }} />}
      {exp && expDay !== null && expDay <= horizon && expQty > 0 && <span className="absolute top-1 h-4" style={{ left: pct(Math.max(0, expDay - expDays), horizon), width: pct(Math.min(expDays, expDay), horizon), ...HATCH_EXP }} />}
      {exp && expDay !== null && expDay <= horizon && <span className="absolute -top-0.5 h-7 w-[3px] rounded-full bg-warning" style={{ left: pct(expDay, horizon) }} />}
      {delivery !== null && delivery <= horizon && <Marker day={delivery} horizon={horizon} label={f.nextDelivery!.reference} />}
      {m.ghost && m.ghostDeliveryDay !== undefined && m.ghostDeliveryDay !== null && <Marker day={m.ghostDeliveryDay} horizon={horizon} label="early" ghost />}
      <span aria-hidden className="absolute -inset-y-3 w-0.5 bg-sidebar-text" style={{ left: pct(cursor, horizon) }} />
    </div>
  );
}

function Marker({ day, horizon, label, ghost }: { day: number; horizon: number; label: string; ghost?: boolean }) {
  return (
    <span className="pointer-events-none absolute -top-2.5 flex -translate-x-[6px] items-end gap-1" style={{ left: pct(day, horizon) }}>
      <span className={`size-0 border-x-[6px] border-b-[9px] border-x-transparent ${ghost ? "border-b-marker/70" : "border-b-marker"}`} />
      <span className="text-[11px] font-bold leading-none text-marker">{label}</span>
    </span>
  );
}

/* ---------- Evidence chart: stock since the start of the history, by location ---------- */

export function StockHistoryChart({ days, receipts, reorderPoint, forecastDays, forecastAfter, mode, storeId = "CS" }: { days: { date: string; total: number; byLocation: Record<string, number> }[]; receipts: { date: string; quantity: number }[]; reorderPoint?: number; forecastDays: { day: number; usable: number }[]; forecastAfter?: { day: number; usable: number }[]; mode: "where" | "total"; storeId?: string }) {
  const W = 440, H = 210, pl = 30, pr = 8, pt = 22, pb = 24;
  const n = days.length + forecastDays.length - 1;
  const max = Math.max(40, ...days.map((d) => d.total), ...forecastDays.map((d) => d.usable), ...(forecastAfter ?? []).map((d) => d.usable)) * 1.08;
  const X = (i: number) => pl + ((W - pl - pr) * i) / Math.max(1, n - 1);
  const Y = (v: number) => pt + (H - pt - pb) * (1 - v / max);
  const last = days.length - 1;
  const line = (pts: [number, number][]) => pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("");
  const total = line(days.map((d, i) => [X(i), Y(d.total)]));
  const store = days.map((d, i) => [X(i), Y(d.byLocation[storeId] ?? 0)] as [number, number]);
  const fc = line(forecastDays.map((d) => [X(last + d.day), Y(d.usable)]));
  const fa = forecastAfter ? line(forecastAfter.map((d) => [X(last + d.day), Y(d.usable)])) : null;
  const zeroStart = forecastDays.findIndex((d) => d.day > 0 && d.usable <= 0);
  const zeroEnd = zeroStart >= 0 ? forecastDays.findIndex((d, i) => i > zeroStart && d.usable > 0) : -1;
  const ticks = [0, Math.round(max / 3), Math.round((2 * max) / 3)];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Stock since the start of the month, with the forecast">
      {ticks.map((v) => (
        <g key={v}>
          <line x1={pl} x2={W - pr} y1={Y(v)} y2={Y(v)} stroke="var(--cg-chart-grid)" />
          <text x={pl - 4} y={Y(v) + 4} textAnchor="end" fontSize="11" fill="var(--cg-text-secondary)">{v}</text>
        </g>
      ))}
      {reorderPoint !== undefined && (
        <g>
          <line x1={pl} x2={W - pr} y1={Y(reorderPoint)} y2={Y(reorderPoint)} stroke="var(--cg-warning)" strokeDasharray="3 3" />
          <text x={W - pr} y={Y(reorderPoint) - 4} textAnchor="end" fontSize="11" fill="var(--cg-warning-text)">reorder point {reorderPoint}</text>
        </g>
      )}
      {mode === "where" ? (
        <>
          <path d={`${line(store)}L${X(last)} ${Y(0)}L${X(0)} ${Y(0)}Z`} fill="var(--cg-chart-1)" opacity="0.35" />
          <path d={`${total}L${[...store].reverse().map((p) => `${p[0]} ${p[1]}`).join("L")}Z`} fill="var(--cg-chart-2)" opacity="0.35" />
          <text x={X(Math.min(6, last))} y={Y((days[Math.min(6, last)]?.byLocation[storeId] ?? 0) / 2) + 4} fontSize="11" fontWeight="600" fill="var(--cg-text)">Central Store</text>
          <text x={X(Math.min(13, last))} y={Y(days[Math.min(13, last)]?.total ?? 0) - 6} fontSize="11" fontWeight="600" fill="var(--cg-text)">In departments</text>
        </>
      ) : (
        <path d={`${total}L${X(last)} ${Y(0)}L${X(0)} ${Y(0)}Z`} fill="var(--cg-chart-1)" opacity="0.2" />
      )}
      <path d={total} fill="none" stroke="var(--cg-text)" strokeWidth="2" />
      {zeroStart >= 0 && !fa && (
        <g>
          <rect x={X(last + forecastDays[zeroStart].day - 1)} y={pt} width={X(last + forecastDays[zeroEnd >= 0 ? zeroEnd : forecastDays.length - 1].day) - X(last + forecastDays[zeroStart].day - 1)} height={H - pt - pb} fill="var(--cg-critical)" opacity="0.12" />
          <text x={X(last + forecastDays[zeroStart].day)} y={pt + 12} fontSize="11" fontWeight="700" fill="var(--cg-critical-text)">no stock</text>
        </g>
      )}
      <path d={fc} fill="none" stroke={fa ? "var(--cg-border-strong)" : "var(--cg-text)"} strokeWidth="2" strokeDasharray="5 4" />
      {fa && <path d={fa} fill="none" stroke="var(--cg-success)" strokeWidth="2.5" />}
      <line x1={X(last)} x2={X(last)} y1={pt} y2={Y(0)} stroke="var(--cg-border-strong)" />
      <text x={X(last)} y={pt - 8} textAnchor="middle" fontSize="11" fill="var(--cg-text-secondary)">today</text>
      {receipts.map((r) => {
        const i = days.findIndex((d) => d.date === r.date);
        if (i < 0) return null;
        return (
          <g key={r.date}>
            <polygon points={`${X(i) - 6},${Y(0)} ${X(i) + 6},${Y(0)} ${X(i)},${Y(0) - 10}`} fill="var(--cg-move-receive)" />
            <text x={X(i) + 8} y={Y(0) - 4} fontSize="11" fontWeight="600" fill="var(--cg-move-receive-text)">+{r.quantity} received</text>
          </g>
        );
      })}
      <text x={X(0)} y={H - 6} fontSize="11" fill="var(--cg-text-secondary)">{days[0]?.date.slice(8)} {new Date(`${days[0]?.date}T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" })}</text>
    </svg>
  );
}
