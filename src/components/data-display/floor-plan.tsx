"use client";

import type { LocationFlows, StockState } from "@/components/service-gateway/contract";

/**
 * Study 2 (Floor), drawn with PRD tokens. Stock lives in rooms: the supplier sits outside, the
 * store feeds the departments along the corridor, and each department drains into patient care.
 * Line weight is quantity. Green-blue receive arrow, rose move lanes, caput drains: the same three
 * movement identities as the Record drawer. A planned move or receipt is drawn as a dashed ghost.
 */

type Rect = { x: number; y: number; w: number; h: number };
interface Layout {
  vb: [number, number, number, number];
  dock: Rect;
  store: Rect;
  rooms: Rect[]; // up to four departments, in slot order
  corridor: Rect | null;
  tall: boolean;
}

const WIDE: Layout = {
  vb: [0, 0, 860, 560],
  dock: { x: 30, y: 40, w: 200, h: 74 },
  store: { x: 30, y: 230, w: 200, h: 170 },
  rooms: [
    { x: 330, y: 30, w: 240, h: 150 },
    { x: 600, y: 30, w: 240, h: 150 },
    { x: 330, y: 390, w: 240, h: 150 },
    { x: 600, y: 390, w: 240, h: 150 },
  ],
  corridor: { x: 280, y: 214, w: 570, h: 140 },
  tall: false,
};
const TALL: Layout = {
  vb: [0, 0, 400, 760],
  dock: { x: 110, y: 36, w: 180, h: 64 },
  store: { x: 110, y: 140, w: 180, h: 140 },
  rooms: [
    { x: 16, y: 360, w: 176, h: 160 },
    { x: 208, y: 360, w: 176, h: 160 },
    { x: 16, y: 580, w: 176, h: 160 },
    { x: 208, y: 580, w: 176, h: 160 },
  ],
  corridor: null,
  tall: true,
};

export interface FloorPlanGhost {
  kind: "ISSUE" | "RECEIPT";
  fromId?: string;
  toId?: string;
  quantity: number;
  label?: string; // e.g. "+60 planned, Wed 2 Dec"
  after?: Record<string, number>; // usable per location after the planned movement
}

const stroke = (q: number, max: number) => Math.max(2.5, Math.min(18, 2.5 + (q / Math.max(1, max)) * 15.5));
const STATE_STROKE: Partial<Record<StockState, string>> = { STOCKOUT: "var(--cg-critical)", LOW: "var(--cg-critical)", EXPIRING: "var(--cg-warning)", EXPIRED: "var(--cg-critical)" };
const BADGE: Partial<Record<StockState, [string, string]>> = { LOW: ["Low", "var(--cg-critical)"], STOCKOUT: ["Out", "var(--cg-critical)"], EXPIRING: ["Expiring", "var(--cg-warning)"] };

export function FloorPlan({ flows, tall, selectedId, onSelect, ghost }: { flows: LocationFlows; tall: boolean; selectedId?: string; onSelect: (id: string) => void; ghost?: FloorPlanGhost | null }) {
  const L = tall ? TALL : WIDE;
  const store = flows.locations.find((l) => l.locationType === "CENTRAL_STORE") ?? flows.locations[0];
  const depts = flows.locations.filter((l) => l !== store).slice(0, 4);
  const max = Math.max(flows.receivedIntoStore, ...depts.map((d) => Math.max(d.movedIn, d.used)), 1);
  const unit = flows.unitOfMeasure;
  const after = ghost?.after ?? {};

  // received: dock -> store
  const a = [L.dock.x + L.dock.w / 2, L.dock.y + L.dock.h];
  const b = [L.store.x + L.store.w / 2, L.store.y];
  const recPath = `M${a} L${b}`;
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

  const lanePath = (slot: number) => {
    const r = L.rooms[slot];
    if (L.tall) {
      const from = [L.store.x + L.store.w / 2 + (slot % 2 === 0 ? -40 : 40) + (slot >= 2 ? (slot % 2 === 0 ? -24 : 24) : 0), L.store.y + L.store.h];
      const to = slot >= 2 ? [r.x + (slot % 2 === 0 ? 12 : r.w - 12), r.y] : [r.x + r.w / 2, r.y];
      return { d: slot >= 2 ? `M${from} C${from[0]},${from[1] + 50} ${to[0]},${to[1] - 260} ${to}` : `M${from} C${from[0]},${from[1] + 40} ${to[0]},${to[1] - 40} ${to}`, label: [r.x + r.w / 2, r.y - 8] as [number, number], anchor: slot === 0 ? "start" : slot === 1 ? "end" : "middle", labelX: slot === 0 ? r.x + 2 : slot === 1 ? r.x + r.w - 2 : r.x + r.w / 2 };
    }
    const lane = [254, 278, 322, 346][slot];
    const cx = r.x + r.w / 2 + (slot % 2 === 0 ? -30 : 30);
    const up = slot < 2;
    const edge = up ? r.y + r.h : r.y;
    return { d: `M${L.store.x + L.store.w},${lane} H${cx - 16} Q${cx},${lane} ${cx},${lane + (up ? -16 : 16)} V${edge}`, label: [cx + 14, up ? edge + 22 : edge - 14] as [number, number], anchor: "start", labelX: cx + 14 };
  };

  const roomCard = (loc: (typeof flows.locations)[number], r: Rect, isStore: boolean) => {
    const q = after[loc.locationId] ?? loc.usable;
    const changed = after[loc.locationId] !== undefined && after[loc.locationId] !== loc.usable;
    const sel = selectedId === loc.locationId;
    const tone = STATE_STROKE[loc.state];
    const badge = BADGE[loc.state];
    const gaugeMax = Math.max(1, ...flows.locations.map((l) => Math.max(l.usable, after[l.locationId] ?? 0)));
    const gw = r.w - 28;
    const days = loc.dailyUse ? q / loc.dailyUse : null;
    const meta = isStore ? loc.note ?? "Supplies the departments" : days !== null ? `≈ ${Math.round(days * 10) / 10} days at this rate` : "";
    return (
      <g
        key={loc.locationId}
        role="button"
        tabIndex={0}
        aria-pressed={sel}
        aria-label={`${loc.locationName}: ${q} ${unit} usable${changed ? ` after the planned move, ${loc.usable} now` : ""}. ${meta}`}
        data-room={loc.locationId}
        onClick={() => onSelect(loc.locationId)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelect(loc.locationId);
          }
        }}
        className="cursor-pointer outline-none [&:focus-visible>rect:first-child]:stroke-[var(--cg-focus)] [&:focus-visible>rect:first-child]:[stroke-width:4]"
      >
        <rect x={r.x} y={r.y} width={r.w} height={r.h} rx={10} fill="var(--cg-surface)" stroke={sel ? "var(--cg-primary)" : tone ?? "var(--cg-border-strong)"} strokeWidth={sel || tone ? 3 : 1.5} />
        <text x={r.x + 14} y={r.y + 26} fontSize={17} fontWeight={700} fill="var(--cg-text)">{loc.shortName}</text>
        <text x={r.x + 14} y={r.y + 64} fontSize={32} fontWeight={700} fill="var(--cg-text)" className="tabular">{q}</text>
        <text x={r.x + 14 + String(q).length * 19 + 8} y={r.y + 64} fontSize={13} fill="var(--cg-text-secondary)">{unit}{changed ? ` (now ${loc.usable})` : ""}</text>
        <rect x={r.x + 14} y={r.y + 76} width={gw} height={8} rx={4} fill="var(--cg-hover)" />
        <rect x={r.x + 14} y={r.y + 76} width={(Math.min(q, gaugeMax) / gaugeMax) * gw} height={8} rx={4} fill={tone ?? "var(--cg-primary)"} />
        <text x={r.x + 14} y={r.y + 104} fontSize={13} fill="var(--cg-text-secondary)">{meta.length > 34 && L.tall ? `${meta.slice(0, 32)}…` : meta}</text>
        {badge && (
          <g>
            <rect x={r.x + r.w - 80} y={r.y + 10} width={68} height={20} rx={10} fill={badge[1]} />
            <text x={r.x + r.w - 46} y={r.y + 24} fontSize={12} fontWeight={700} fill="var(--cg-text-on-primary)" textAnchor="middle">{badge[0]}</text>
          </g>
        )}
        {changed && <rect x={r.x - 4} y={r.y - 4} width={r.w + 8} height={r.h + 8} rx={13} fill="none" stroke="var(--cg-move-issue)" strokeWidth={2} strokeDasharray="6 5" />}
      </g>
    );
  };

  return (
    <svg viewBox={L.vb.join(" ")} className="block h-auto w-full" role="group" aria-label={`Floor plan: where the ${unit} are, and what moved in the last ${flows.windowDays} days`}>
      <defs>
        <pattern id="floor-grid" width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M24 0H0V24" fill="none" stroke="var(--cg-chart-grid)" strokeWidth="1" />
        </pattern>
      </defs>
      <rect x={L.vb[0]} y={L.vb[1]} width={L.vb[2]} height={L.vb[3]} fill="url(#floor-grid)" />

      {/* outside: supplier */}
      <rect x={L.dock.x - 10} y={L.dock.y - 26} width={L.dock.w + 20} height={L.dock.h + 36} rx={12} fill="none" stroke="var(--cg-border-strong)" strokeDasharray="4 5" />
      <text x={L.dock.x} y={L.dock.y - 10} fontSize={12} fontWeight={600} fill="var(--cg-text-secondary)">Outside the hospital</text>
      <rect x={L.dock.x} y={L.dock.y} width={L.dock.w} height={L.dock.h} rx={10} fill="var(--cg-hover)" stroke="var(--cg-border-strong)" strokeWidth={1.5} />
      <text x={L.dock.x + 12} y={L.dock.y + 26} fontSize={15} fontWeight={700} fill="var(--cg-text)">Supplier</text>
      <text x={L.dock.x + 12} y={L.dock.y + 46} fontSize={12} fill="var(--cg-text-secondary)">{flows.nextDelivery ? `Next: ${flows.nextDelivery.quantity} on ${new Date(`${flows.nextDelivery.date}T00:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "short" })}` : "No order due"}</text>
      {L.corridor && (
        <g>
          <rect x={L.corridor.x} y={L.corridor.y} width={L.corridor.w} height={L.corridor.h} rx={10} fill="none" stroke="var(--cg-chart-grid)" strokeWidth={2} strokeDasharray="2 6" />
          <text x={L.corridor.x + L.corridor.w - 12} y={L.corridor.y + L.corridor.h - 12} fontSize={12} fontWeight={600} fill="var(--cg-text-secondary)" textAnchor="end">Main corridor</text>
        </g>
      )}

      {/* flows */}
      {flows.receivedIntoStore > 0 && <path d={recPath} fill="none" stroke="var(--cg-move-receive)" strokeLinecap="round" strokeWidth={stroke(flows.receivedIntoStore, max)} />}
      <text x={mid[0] + 14} y={mid[1] + 4} fontSize={13} fontWeight={700} fill="var(--cg-move-receive-text)">{flows.receivedIntoStore ? `+${flows.receivedIntoStore} received` : "none received"}</text>
      {ghost?.kind === "RECEIPT" && (
        <g>
          <path d={recPath} fill="none" stroke="var(--cg-move-receive)" strokeOpacity={0.6} strokeWidth={10} strokeDasharray="8 6" transform="translate(-16,0)" />
          <text x={mid[0] + 14} y={mid[1] + 22} fontSize={13} fontWeight={700} fill="var(--cg-move-receive-text)">{ghost.label ?? `+${ghost.quantity} planned`}</text>
        </g>
      )}
      {depts.map((d, slot) => {
        const lane = lanePath(slot);
        const planned = ghost?.kind === "ISSUE" && ghost.fromId === store.locationId && ghost.toId === d.locationId;
        return (
          <g key={`lane-${d.locationId}`}>
            {d.movedIn > 0 && <path d={lane.d} fill="none" stroke="var(--cg-move-issue)" strokeLinecap="round" strokeWidth={stroke(d.movedIn, max)} />}
            {planned && <path d={lane.d} fill="none" stroke="var(--cg-move-issue)" strokeOpacity={0.55} strokeWidth={stroke(ghost!.quantity, max / 3)} strokeDasharray="8 6" transform="translate(6,6)" />}
            <text x={lane.labelX} y={lane.label[1]} fontSize={13} fontWeight={700} fill="var(--cg-move-issue-text)" textAnchor={lane.anchor as "start" | "middle" | "end"}>
              {planned ? `+${ghost!.quantity} planned` : d.movedIn ? `${d.movedIn} moved in` : ""}
            </text>
          </g>
        );
      })}
      {ghost?.kind === "ISSUE" && ghost.fromId !== store.locationId && ghost.fromId && ghost.toId && (() => {
        const ri = depts.findIndex((d) => d.locationId === ghost.fromId), ti = depts.findIndex((d) => d.locationId === ghost.toId);
        const fr = ri >= 0 ? L.rooms[ri] : L.store, tr = ti >= 0 ? L.rooms[ti] : L.store;
        return <path d={`M${fr.x + fr.w / 2},${fr.y + fr.h / 2} L${tr.x + tr.w / 2},${tr.y + tr.h / 2}`} stroke="var(--cg-move-issue)" strokeOpacity={0.55} strokeWidth={8} strokeDasharray="8 6" fill="none" />;
      })()}

      {roomCard(store, L.store, true)}
      {depts.map((d, slot) => roomCard(d, L.rooms[slot], false))}

      {/* drains: used in patient care */}
      {depts.map((d, slot) => {
        const r = L.rooms[slot];
        const rr = 9 + Math.sqrt(d.used) * 1.3;
        const sx = r.x + r.w - rr - 12, sy = r.y + r.h - rr - 10;
        return (
          <g key={`drain-${d.locationId}`} pointerEvents="none">
            <text x={r.x + 14} y={r.y + r.h - 14} fontSize={13} fontWeight={700} fill="var(--cg-move-consume-text)">−{d.used}{L.tall ? " used" : " used on patients"}</text>
            <circle cx={sx} cy={sy} r={rr} fill="var(--cg-move-consume)" />
            <path d={`M${sx} ${sy - rr * 0.45} V${sy + rr * 0.4} M${sx - rr * 0.35} ${sy + rr * 0.05} L${sx} ${sy + rr * 0.45} L${sx + rr * 0.35} ${sy + rr * 0.05}`} stroke="var(--cg-text-on-primary)" strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );
      })}
    </svg>
  );
}
