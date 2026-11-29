"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { Activity, ArrowRight, Radio, ShieldCheck, Stethoscope } from "lucide-react";
import { useServiceQuery } from "@/components/service-gateway/use-service";
import type { LocationFlows, MovementPreview, RunwayForecast, StockState } from "@/components/service-gateway/contract";
import { addDays, daysFrom, fmtDay, HORIZON, kindOf, locationLabel, MATCH_STEPS, MOVEMENT_FILTERS, movementSign, ok, projectedState, queryMessage, useActionPreview, useEquipment, useInventory, useMovements, useNetwork, useOverview, usePlan, useProduct, useReducedMotion, useSettingsData, useStudy, useTrends, useTween } from "../shared/hooks";
import { KIND_BG, KIND_COLOR, KIND_ICON, Notice, pathFrom, scale, STATE_META, StateMark, SyntheticTag, T_BTN_GHOST, T_BTN_PRIMARY, TONE_CLASS } from "../shared/primitives";
import { BackupControls, conditionLabel, CreateProductForm, EquipmentForm, LocationForm, MaintenanceForm, statusLabel, STATUSES, WorkspaceForm } from "../shared/forms";
import { KIND_COPY } from "../shared/record-flow";
import { NAV_PAGES } from "../shared/theme-meta";
import { PulseHead, Tile } from "./shell";

function Num({ value, className = "" }: { value: number; className?: string }) {
  const v = useTween(value, 700);
  return <span className={`t-num ${className}`}>{Number.isInteger(value) ? Math.round(v) : v}</span>;
}

/* ---------- Landing ---------- */

export function PulseLanding() {
  const { href } = useStudy();
  const { ranked, snapshot } = useOverview();
  const snap = ok(snapshot);
  return (
    <div className="min-h-dvh bg-t-bg">
      <header className="flex items-center gap-2 px-5 py-4"><span className="flex size-8 items-center justify-center rounded-t bg-t-accent-tint text-t-accent"><Activity aria-hidden className="size-4" /></span><span className="font-semibold">medistock <span className="text-t-accent">Pulse</span></span><SyntheticTag className="ml-3 hidden sm:inline-flex" /><Link href={href("overview")} className={`${T_BTN_PRIMARY} ml-auto min-h-10`}>Open the wall</Link></header>
      <main className="mx-auto grid max-w-6xl gap-10 px-5 pb-16 pt-10 lg:grid-cols-2 lg:items-center">
        <div className="t-anim-page">
          <p className="text-[12px] font-semibold uppercase tracking-[0.2em] text-t-accent">Facility supply wall</p>
          <h1 className="mt-3 text-[clamp(2.4rem,6vw,4.4rem)] font-semibold leading-[0.98] tracking-tight">Every item. Every day ahead. One screen.</h1>
          <p className="mt-5 max-w-[48ch] text-t-ink-2">Pulse puts the next three weeks of every item on a single heat band, so a supply lead can spot the red before the shift starts and drill into the rooms behind it.</p>
          <p className="mt-6 flex items-start gap-2 text-[13px] text-t-ink-3"><ShieldCheck aria-hidden className="mt-0.5 size-4" />Operational planning on synthetic demo data. No clinical records, no sign-in.</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {[["Items at risk", ranked.filter((f) => f.runsOutOn).length, "crit"], ["Expiring batches", snap?.expiringBatchCount ?? 0, "warn"], ["Low stock", snap?.lowStockProductCount ?? 0, "warn"], ["Use events · 28d", snap?.consumptionEventCount ?? 0, "info"]].map(([l, v, t], i) => (
            <div key={String(l)} className="t-anim-pop rounded-t-lg border border-t-line bg-t-surface p-5" style={{ animationDelay: `${i * 90}ms` }}>
              <p className="text-[12px] uppercase tracking-wider text-t-ink-2">{l}</p><Num value={Number(v)} className={`mt-2 block text-5xl font-semibold ${TONE_CLASS[t as "crit"].text}`} />
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}

/* ---------- Wall: heat band runway ---------- */

const CELL: Record<StockState, string> = { STOCKOUT: "bg-t-crit", EXPIRED: "bg-t-crit", LOW: "bg-t-warn", EXPIRING: "bg-t-warn/70", MONITOR: "bg-t-info/60", OK: "bg-t-ok/35" };

function HeatRow({ f, cursor, reorder, today, ghost, selected, onSelect }: { f: RunwayForecast; cursor: number; reorder?: number; today: string; ghost?: { day: number; usable: number }[]; selected: boolean; onSelect: () => void }) {
  const delivery = f.nextDelivery ? daysFrom(today, f.nextDelivery.date) : -1;
  return (
    <>
      <div role="row" aria-selected={selected} className="contents">
        <div role="rowheader" className="sticky left-0 z-10 bg-t-surface pr-2">
          <button type="button" onClick={onSelect} aria-pressed={selected} className="flex h-9 w-full min-w-0 items-center gap-2 rounded-t px-2 text-left text-[13px] hover:bg-t-surface-2 aria-pressed:bg-t-accent-tint">
            <span className={`size-2 shrink-0 rounded-full ${TONE_CLASS[STATE_META[f.state].tone].solid}`} /><span className="truncate font-medium">{f.productName}</span>
          </button>
        </div>
        {f.projection.map((p) => {
          const st = projectedState(p.usable, reorder, f.state);
          return <div key={p.day} role="gridcell" aria-label={`${fmtDay(addDays(today, p.day))}: ${p.usable} ${f.unitOfMeasure}, ${STATE_META[st].label}`} className={`relative h-9 border-r border-t-bg transition-colors duration-[var(--t-dur-3)] ${CELL[st]} ${p.day === delivery ? "ring-2 ring-inset ring-t-receive" : ""}`}>{p.day === cursor && <span aria-hidden className="t-num absolute inset-0 flex items-center justify-center text-[10px] font-semibold text-t-ink">{Math.round(p.usable)}</span>}</div>;
        })}
      </div>
      {ghost && (
        <div role="row" className="contents">
          <div role="rowheader" className="sticky left-0 z-10 flex h-7 items-center bg-t-surface pl-6 text-[11px] text-t-accent">after plan</div>
          {ghost.map((p) => { const st = projectedState(p.usable, reorder, f.state); return <div key={p.day} role="gridcell" aria-label={`After plan ${fmtDay(addDays(today, p.day))}: ${p.usable}`} className={`t-anim-fade h-7 border-r border-t-bg bg-[repeating-linear-gradient(135deg,transparent_0_4px,rgba(255,255,255,0.08)_4px_8px)] ${CELL[st]}`} />; })}
        </div>
      )}
    </>
  );
}

function FocusChart({ f, ghost, cursor, today }: { f: RunwayForecast; ghost?: { day: number; usable: number }[]; cursor: number; today: string }) {
  const W = 560, H = 180, P = 24;
  const max = Math.max(1, ...f.projection.map((p) => p.usable), ...(ghost ?? []).map((p) => p.usable));
  const x = scale(0, HORIZON, P, W - 8), y = scale(0, max, H - P, 10);
  const line = pathFrom(f.projection.map((p) => [x(p.day), y(p.usable)]));
  const g = ghost ? pathFrom(ghost.map((p) => [x(p.day), y(p.usable)])) : null;
  const out = f.runsOutOn ? daysFrom(today, f.runsOutOn) : null;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Projected usable ${f.productName} over ${HORIZON} days${ghost ? ", with the planned action shown dashed" : ""}.`}>
      {[0, 7, 14, 21].map((d) => <g key={d}><line x1={x(d)} x2={x(d)} y1={10} y2={H - P} className="stroke-t-grid" /><text x={x(d)} y={H - 6} textAnchor="middle" className="fill-t-ink-3 t-num text-[10px]">{fmtDay(addDays(today, d))}</text></g>)}
      {out !== null && <rect x={x(out)} y={10} width={Math.max(0, x(Math.min(HORIZON, (f.nextDelivery ? daysFrom(today, f.nextDelivery.date) : HORIZON))) - x(out))} height={H - P - 10} className="fill-t-crit/15" />}
      <path d={`${line} L${x(HORIZON)},${y(0)} L${x(0)},${y(0)} Z`} className="fill-t-accent/10" />
      <path d={line} fill="none" strokeWidth={2.5} className="stroke-t-accent t-anim-draw" style={{ ["--t-len" as string]: 900 }} />
      {g && <path key={g} d={g} fill="none" strokeWidth={2.5} strokeDasharray="6 5" className="stroke-t-ok t-anim-fade" />}
      <line x1={x(cursor)} x2={x(cursor)} y1={10} y2={H - P} strokeWidth={1.5} className="stroke-t-ink transition-all duration-[var(--t-dur-2)]" />
      <circle cx={x(cursor)} cy={y(f.projection[cursor]?.usable ?? 0)} r={5} className="fill-t-ink transition-all duration-[var(--t-dur-2)]" />
    </svg>
  );
}

export function PulseOverview() {
  const { today, href } = useStudy();
  const { ranked, runways, snapshot } = useOverview();
  const { all } = useInventory({});
  const reorder = useMemo(() => Object.fromEntries((ok(all) ?? []).map((r) => [r.productId, r.reorderPoint])), [all]);
  const [cursor, setCursor] = useState(0);
  const [selId, setSelId] = useState<string | null>(null);
  const sel = ranked.find((f) => f.productId === selId) ?? ranked[0] ?? null;
  const plan = usePlan(sel?.productId ?? null);
  const pv = ok(useActionPreview(plan.action, sel?.unitOfMeasure ?? ""));
  const { trend } = useProduct(sel?.productId ?? "gloves");
  const snap = ok(snapshot);
  if (!today) return <p className="text-t-ink-2">Syncing clock…</p>;
  const atRisk = ranked.filter((f) => f.runsOutOn);
  const weeks = ok(trend)?.weeks ?? [];
  return (
    <div className="t-anim-page grid gap-4">
      <h1 className="sr-only">Facility wall</h1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[["Run out within 21 days", atRisk.length, "crit", atRisk[0] ? `first: ${atRisk[0].productName.split(",")[0]} ${fmtDay(atRisk[0].runsOutOn!, { weekday: true })}` : "none"], ["Low stock items", snap?.lowStockProductCount ?? 0, "warn", "below reorder point"], ["Expiry exposure", snap?.expiringBatchCount ?? 0, "warn", "batches within 30 days"], ["Use events · 28d", snap?.consumptionEventCount ?? 0, "info", "recorded consumption"]].map(([l, v, t, s]) => (
          <div key={String(l)} className="rounded-t-lg border border-t-line bg-t-surface p-4"><p className="text-[11px] uppercase tracking-wider text-t-ink-2">{l}</p><Num value={Number(v)} className={`block text-4xl font-semibold ${TONE_CLASS[t as "crit"].text}`} /><p className="truncate text-[12px] text-t-ink-3">{s}</p></div>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(360px,1fr)]">
        <Tile title="Heat band · projected state, every item × every day" action={<SyntheticTag label="Estimate" />}>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <label htmlFor="p-scrub" className="text-[13px] font-medium">Scrub to</label>
            <input id="p-scrub" type="range" min={0} max={HORIZON} value={cursor} onChange={(e) => setCursor(Number(e.target.value))} aria-valuetext={fmtDay(addDays(today, cursor), { weekday: true })} className="h-10 min-w-0 flex-1 accent-[var(--t-accent)]" />
            <output htmlFor="p-scrub" className="t-num w-28 text-right font-semibold">{fmtDay(addDays(today, cursor), { weekday: true })}</output>
          </div>
          {runways.status !== "ok" ? <p className="text-t-ink-2">{queryMessage(runways)}</p> : (
            <div className="overflow-x-auto">
              <div role="grid" aria-label="Projected state by item and day" className="relative grid min-w-[640px]" style={{ gridTemplateColumns: `minmax(150px,190px) repeat(${HORIZON + 1}, minmax(18px,1fr))` }}>
                <div className="sticky left-0 z-10 bg-t-surface" />
                {Array.from({ length: HORIZON + 1 }, (_, d) => <div key={d} className={`t-num pb-1 text-center text-[10px] ${d === cursor ? "font-semibold text-t-accent" : "text-t-ink-3"}`}>{d % 7 === 0 ? fmtDay(addDays(today, d)).split(" ")[0] : addDays(today, d).slice(8)}</div>)}
                {ranked.map((f) => <HeatRow key={f.productId} f={f} cursor={cursor} reorder={reorder[f.productId]} today={today} selected={f === sel} onSelect={() => { setSelId(f.productId); plan.setActionId(null); }} ghost={f === sel ? pv?.projectionAfter : undefined} />)}
                <span aria-hidden className="pointer-events-none absolute bottom-0 top-5 w-[2px] bg-t-ink/80 transition-[left] duration-[var(--t-dur-2)]" style={{ left: `calc(min(190px, max(150px, 15%)) + (100% - min(190px, max(150px, 15%))) * ${(cursor + 0.5) / (HORIZON + 1)})` }} />
              </div>
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-t-ink-2">{(["STOCKOUT", "LOW", "EXPIRING", "OK"] as StockState[]).map((s) => { const Icon = STATE_META[s].icon; return <span key={s} className="inline-flex items-center gap-1"><span className={`size-3 rounded-sm ${CELL[s]}`} /><Icon aria-hidden className="size-3" />{STATE_META[s].label}</span>; })}<span className="inline-flex items-center gap-1"><span className="size-3 rounded-sm ring-2 ring-inset ring-t-receive" />Delivery</span></div>
        </Tile>
        {sel && (
          <Tile title="Focus" action={<Link href={href("product", sel.productId)} className="inline-flex min-h-10 items-center text-[13px] font-semibold text-t-accent">Blueprint →</Link>} className="t-anim-right">
            <div key={sel.productId} className="t-anim-fade grid gap-3">
              <div className="flex items-end gap-3"><div className="min-w-0"><h2 className="truncate text-lg font-semibold">{sel.productName}</h2><StateMark state={projectedState(sel.projection[cursor]?.usable ?? 0, reorder[sel.productId], sel.state)} /></div><div className="ml-auto text-right"><Num value={sel.projection[cursor]?.usable ?? 0} className="block text-4xl font-semibold" /><span className="text-[12px] text-t-ink-2">{sel.unitOfMeasure} on {fmtDay(addDays(today, cursor))}</span></div></div>
              <FocusChart f={sel} ghost={pv?.projectionAfter} cursor={cursor} today={today} />
              <div role="radiogroup" aria-label="Planned actions" className="grid gap-2">
                {plan.list.map((a) => { const Icon = KIND_ICON[a.kind]; return <button key={a.id} type="button" role="radio" aria-checked={plan.actionId === a.id} onClick={() => plan.setActionId(plan.actionId === a.id ? null : a.id)} className="flex min-h-11 items-center gap-2 rounded-t border border-t-line px-3 text-left text-[13px] aria-checked:border-t-ok aria-checked:bg-t-ok-tint"><Icon aria-hidden className={`size-4 ${KIND_COLOR[a.kind]}`} /><span className="flex-1">{a.title}</span>{a.planned && <StateMark state="PLANNED" variant="text" />}</button>; })}
                {plan.list.length === 0 && <p className="text-[13px] text-t-ink-2">No action suggested for this item.</p>}
              </div>
              {plan.action && pv && <PlanEffect pv={pv} caveat={plan.action.caveat} />}
              {plan.action && <button type="button" onClick={() => plan.record()} className={T_BTN_PRIMARY}>Log this {KIND_COPY[plan.action.kind].short.toLowerCase()}</button>}
              {weeks.length > 0 && <div><p className="mb-1 text-[11px] uppercase tracking-wider text-t-ink-3">Recorded use · last 4 weeks</p><div className="flex h-14 items-end gap-2">{weeks.map((w) => <div key={w.label} className="flex flex-1 flex-col items-center gap-0.5"><span className="t-num text-[11px]">{w.used}</span><span className="t-anim-grow-y w-full rounded-t-sm bg-t-accent/60" style={{ height: `${(w.used / Math.max(...weeks.map((x) => x.used), 1)) * 36}px` }} /></div>)}</div></div>}
            </div>
          </Tile>
        )}
      </div>
    </div>
  );
}

function PlanEffect({ pv, caveat }: { pv: MovementPreview; caveat: string }) {
  const changed = pv.runsOutOnBefore !== pv.runsOutOnAfter;
  return <div className="t-anim-fade rounded-t border border-t-line bg-t-bg p-3 text-[13px]"><p className={`font-semibold ${changed ? "text-t-ok-ink" : "text-t-warn-ink"}`}>{changed ? `Gap ${pv.runsOutOnAfter ? `now starts ${fmtDay(pv.runsOutOnAfter, { weekday: true })}` : "closes"}` : "Run-out unchanged: stock only changes place"}</p><p className="mt-1 text-t-ink-2">{caveat}</p></div>;
}

/* ---------- Blueprint: rooms with fill levels and flow corridors ---------- */

const ROOMS: Record<string, { x: number; y: number; w: number; h: number; door: [number, number] }> = {
  CS: { x: 20, y: 120, w: 170, h: 180, door: [190, 210] },
  ED: { x: 240, y: 20, w: 150, h: 130, door: [315, 150] },
  ICU: { x: 420, y: 20, w: 150, h: 130, door: [495, 150] },
  W3B: { x: 240, y: 270, w: 150, h: 130, door: [315, 270] },
  OR: { x: 420, y: 270, w: 150, h: 130, door: [495, 270] },
};

function Blueprint({ flows, selected, onSelect, pv }: { flows: LocationFlows; selected: string | null; onSelect: (id: string) => void; pv: MovementPreview | null }) {
  const reduce = useReducedMotion();
  const locs = flows.locations.filter((l) => ROOMS[l.locationId]);
  const extra = flows.locations.filter((l) => !ROOMS[l.locationId]);
  const maxIn = Math.max(1, ...locs.map((l) => l.movedIn));
  const level = (l: LocationFlows["locations"][number], usable = l.usable) => Math.max(0.02, Math.min(1, l.dailyUse ? usable / (l.dailyUse * 7) : usable / Math.max(1, flows.facilityUsable)));
  const move = pv?.locations.length === 2 ? pv.locations : null;
  return (
    <div>
      <svg viewBox="0 0 600 420" className="w-full" role="group" aria-label="Floor blueprint. Rooms are buttons; fill shows usable stock against a week of use.">
        <defs><pattern id="p-grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" className="stroke-t-grid" strokeWidth="1" /></pattern></defs>
        <rect width="600" height="420" fill="url(#p-grid)" />
        <rect x="190" y="180" width="400" height="60" className="fill-t-surface-2/60 stroke-t-line" />
        <text x="580" y="214" textAnchor="end" className="fill-t-ink-3 text-[10px] uppercase tracking-wider">corridor</text>
        {locs.filter((l) => l.locationId !== "CS").map((l) => { const r = ROOMS[l.locationId]; const d = `M190,210 L${r.door[0]},210 L${r.door[0]},${r.door[1]}`; const on = move?.some((m) => m.locationId === l.locationId); return (
          <g key={`f-${l.locationId}`}>
            <path d={d} fill="none" strokeWidth={2 + (l.movedIn / maxIn) * 8} className={`stroke-t-issue/40 ${reduce ? "" : "t-anim-flow"}`} strokeLinecap="round" />
            {on && !reduce && <circle r="7" className="fill-t-ok"><animateMotion dur="1.6s" repeatCount="indefinite" path={d} /></circle>}
            {on && reduce && <circle cx={r.door[0]} cy={r.door[1]} r="7" className="fill-t-ok" />}
          </g>
        ); })}
        {locs.map((l) => { const r = ROOMS[l.locationId]; const k = level(l); const c = pv?.locations.find((m) => m.locationId === l.locationId); const kAfter = c ? level(l, c.usableAfter) : null; const on = selected === l.locationId; const tone = STATE_META[l.state].tone; return (
          <g key={l.locationId} role="button" tabIndex={0} aria-pressed={on} aria-label={`${l.locationName}: ${l.usable} ${flows.unitOfMeasure}, ${STATE_META[l.state].label}${c ? `, ${c.usableAfter} after the plan` : ""}`} onClick={() => onSelect(l.locationId)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(l.locationId); } }} className="cursor-pointer outline-none [&:focus-visible>rect:first-child]:stroke-t-focus">
            <rect x={r.x} y={r.y} width={r.w} height={r.h} rx="6" strokeWidth={on ? 3 : 1.5} className={`fill-t-surface ${on ? "stroke-t-accent" : "stroke-t-line-strong"} transition-[stroke-width] duration-[var(--t-dur-2)]`} />
            <rect x={r.x + 3} y={r.y + 3} width={r.w - 6} height={r.h - 6} rx="4" className={`${TONE_CLASS[tone].fill} opacity-30`} style={{ transform: `scaleY(${k})`, transformOrigin: "bottom", transformBox: "fill-box", transition: "transform var(--t-dur-3) var(--t-ease)" }} />
            {kAfter !== null && <line x1={r.x + 6} x2={r.x + r.w - 6} y1={r.y + r.h - 3 - (r.h - 6) * kAfter} y2={r.y + r.h - 3 - (r.h - 6) * kAfter} strokeWidth="2.5" strokeDasharray="6 4" className="stroke-t-ok t-anim-fade" />}
            <text x={r.x + 10} y={r.y + 22} className="fill-t-ink text-[13px] font-semibold">{l.shortName}</text>
            <text x={r.x + 10} y={r.y + 52} className="fill-t-ink t-num text-[26px] font-semibold">{c ? c.usableAfter : l.usable}</text>
            {c && <text x={r.x + 10} y={r.y + 70} className="fill-t-ok-ink t-num text-[11px]">was {c.usableBefore}</text>}
            <text x={r.x + 10} y={r.y + r.h - 12} className="fill-t-ink-2 text-[11px]">{l.dailyUse ? `${l.dailyUse}/day · ${Math.floor(l.usable / l.dailyUse)}d left` : "store"}</text>
            {on && <rect x={r.x - 4} y={r.y - 4} width={r.w + 8} height={r.h + 8} rx="9" fill="none" strokeWidth="2" className="stroke-t-accent t-anim-fade" opacity="0.5" />}
          </g>
        ); })}
      </svg>
      {extra.length > 0 && <ul className="mt-2 flex flex-wrap gap-2">{extra.map((l) => <li key={l.locationId}><button type="button" aria-pressed={selected === l.locationId} onClick={() => onSelect(l.locationId)} className="min-h-10 rounded-t border border-t-line px-3 text-[13px] aria-pressed:border-t-accent">{l.locationName} · {l.usable}</button></li>)}</ul>}
    </div>
  );
}

export function PulseProduct() {
  const { productId } = useParams<{ productId: string }>();
  const { href, facilityId } = useStudy();
  const [windowDays, setWindowDays] = useState(28);
  const { detail, flows, moves } = useProduct(productId, windowDays);
  const plan = usePlan(productId);
  const d = ok(detail), fl = ok(flows);
  const pv = ok(useActionPreview(plan.action, d?.product.unitOfMeasure ?? ""));
  const [room, setRoom] = useState<string | null>(null);
  const ev = useServiceQuery("inventory.listMovements", facilityId && room ? [facilityId, { productId, locationId: room, limit: 8 }] : null, "Pick a room.");
  if (detail.status === "ok" && !d) return <div><PulseHead title="No signal for this item" /><Link href={href("inventory")} className="text-t-accent">Back to stock</Link></div>;
  if (!d) return <p className="text-t-ink-2">{queryMessage(detail)}</p>;
  const loc = fl?.locations.find((l) => l.locationId === room) ?? null;
  return (
    <div className="t-anim-page">
      <PulseHead title={d.product.name}><StateMark state={d.state} /><span className="t-num text-t-ink-2">{d.product.localCode}</span>
        <div role="group" aria-label="Window" className="flex rounded-t border border-t-line">{[7, 28].map((w) => <button key={w} type="button" aria-pressed={windowDays === w} onClick={() => setWindowDays(w)} className="min-h-9 px-3 text-[13px] aria-pressed:bg-t-accent aria-pressed:text-t-accent-ink">{w}d</button>)}</div></PulseHead>
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">{[["Usable", d.usableQuantity], ["Received", d.flow.received], ["Issued", d.flow.issued], ["Used", d.flow.consumed]].map(([k, v]) => <div key={String(k)} className="rounded-t-lg border border-t-line bg-t-surface p-3"><p className="text-[11px] uppercase tracking-wider text-t-ink-2">{k} {k !== "Usable" && `· ${d.flow.windowDays}d`}</p><Num value={Number(v)} className="text-3xl font-semibold" /></div>)}</div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(320px,1fr)]">
        <Tile title="Blueprint · stock by room, flows from the store" action={<span className="text-[12px] text-t-ink-3">fill = usable vs a week of use</span>}>
          {fl ? <Blueprint flows={fl} selected={room} onSelect={setRoom} pv={pv} /> : <p className="text-t-ink-2">{queryMessage(flows)}</p>}
          <div className="mt-3 flex flex-wrap gap-2">{plan.list.map((a) => <button key={a.id} type="button" aria-pressed={plan.actionId === a.id} onClick={() => { plan.setActionId(plan.actionId === a.id ? null : a.id); setRoom(a.prefill.destinationId ?? a.prefill.locationId ?? null); }} className="min-h-10 rounded-full border border-t-line px-3 text-[13px] aria-pressed:border-t-ok aria-pressed:bg-t-ok-tint aria-pressed:text-t-ok-ink">{a.title}</button>)}</div>
          {plan.action && pv && <div className="mt-3"><PlanEffect pv={pv} caveat={plan.action.caveat} /><button type="button" onClick={() => plan.record()} className={`${T_BTN_PRIMARY} mt-2`}>Log this {KIND_COPY[plan.action.kind].short.toLowerCase()}</button></div>}
        </Tile>
        <Tile title="Room evidence">
          <div aria-live="polite">
            {loc ? (
              <div key={loc.locationId} className="t-anim-right grid gap-3">
                <div className="flex items-center gap-2"><h2 className="text-lg font-semibold">{loc.locationName}</h2><StateMark state={loc.state} /></div>
                <dl className="grid grid-cols-3 gap-2">{[["Usable", loc.usable], ["Moved in", loc.movedIn], ["Used", loc.used]].map(([k, v]) => <div key={String(k)} className="rounded-t bg-t-bg p-2"><dt className="text-[11px] text-t-ink-2">{k}</dt><dd><Num value={Number(v)} className="text-2xl font-semibold" /></dd></div>)}</dl>
                {loc.note && <p className="text-[13px] text-t-warn-ink">{loc.note}</p>}
                <ul className="t-stagger grid gap-1">{(ok(ev) ?? []).map((m, i) => { const K = kindOf(m.type); return <li key={m.id} style={{ ["--i" as string]: i }} className="t-anim-fade flex items-center gap-2 text-[13px]"><span className={`size-2 rounded-full ${KIND_BG[K]}`} /><span className="t-num w-14 text-t-ink-3">{fmtDay(m.occurredAt)}</span><span className="flex-1 truncate">{KIND_COPY[K].past}{m.counterpartLocationName ? ` · ${m.counterpartLocationName}` : ""}</span><span className="t-num font-semibold">{movementSign(m) > 0 ? "+" : "−"}{m.quantity}</span></li>; })}</ul>
              </div>
            ) : <p className="text-t-ink-2">Select a room on the blueprint (Tab, then Enter) to open its records.</p>}
          </div>
          <h3 className="mb-1 mt-5 text-[11px] uppercase tracking-wider text-t-ink-3">Latest at this item</h3>
          <ul className="grid gap-1">{(ok(moves) ?? []).slice(0, 6).map((m) => { const K = kindOf(m.type); return <li key={m.id} className="flex items-center gap-2 text-[13px]"><span className={`size-2 rounded-full ${KIND_BG[K]}`} /><span className="t-num w-14 text-t-ink-3">{fmtDay(m.occurredAt)}</span><span className="flex-1 truncate">{KIND_COPY[K].past} · {m.locationName}</span><span className="t-num">{m.quantity}</span></li>; })}</ul>
          {d.batches.length > 0 && <><h3 className="mb-1 mt-5 text-[11px] uppercase tracking-wider text-t-ink-3">Batches (FEFO)</h3><ul className="grid gap-1">{d.batches.map((b) => <li key={b.batchId} className="flex items-center gap-2 text-[13px]"><span className="t-num">{b.batchNumber}</span><span className="text-t-ink-3">{b.expiryDate}</span><span className="ml-auto t-num">{b.usableQuantity}</span>{b.state !== "OK" && <StateMark state={b.state} variant="text" />}</li>)}</ul></>}
        </Tile>
      </div>
    </div>
  );
}

/* ---------- Stock tiles ---------- */

export function PulseInventory() {
  const { href } = useStudy();
  const [q, setQ] = useState("");
  const [states, setStates] = useState<StockState[]>([]);
  const [adding, setAdding] = useState(false);
  const { stock } = useInventory({ search: q, states });
  const chips: [string, StockState[]][] = [["All", []], ["At risk", ["LOW", "STOCKOUT"]], ["Expiry", ["EXPIRING", "EXPIRED"]], ["Healthy", ["OK"]]];
  return (
    <div className="t-anim-page">
      <PulseHead title="Stock">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter items" aria-label="Filter items" className="min-h-10 w-48 rounded-t border border-t-line bg-t-surface px-3 text-[16px] sm:text-sm" />
        <div role="group" aria-label="State" className="flex flex-wrap gap-1">{chips.map(([l, s]) => <button key={l} type="button" aria-pressed={states.join() === s.join()} onClick={() => setStates(s)} className="min-h-10 rounded-full border border-t-line px-3 text-[13px] aria-pressed:border-t-accent aria-pressed:text-t-accent">{l}</button>)}</div>
        <button type="button" className={`${T_BTN_GHOST} min-h-10`} onClick={() => setAdding((v) => !v)}>Add item</button>
      </PulseHead>
      {adding && <Tile className="t-anim-fade mb-4"><CreateProductForm onDone={() => setAdding(false)} /></Tile>}
      {stock.status !== "ok" ? <p className="text-t-ink-2">{queryMessage(stock)}</p> : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {stock.data.map((r, i) => { const tone = STATE_META[r.state].tone; const cover = r.daysOfCover ?? 0; return (
            <li key={r.productId} className="t-anim-pop" style={{ animationDelay: `${i * 30}ms` }}><Link href={href("product", r.productId)} className={`block rounded-t-lg border border-t-line border-l-4 bg-t-surface p-4 hover:border-t-line-strong ${TONE_CLASS[tone].border}`}>
              <div className="flex items-start gap-2"><h2 className="min-w-0 flex-1 truncate font-semibold">{r.name}</h2><StateMark state={r.state} variant="text" /></div>
              <p className="mt-2"><Num value={r.usableQuantity} className="text-4xl font-semibold" /> <span className="text-t-ink-2">{r.unitOfMeasure}</span></p>
              <div className="mt-3 h-1.5 rounded-full bg-t-surface-2" role="img" aria-label={`${cover} days of cover`}><div className={`h-full rounded-full ${TONE_CLASS[tone].solid} transition-[width] duration-[var(--t-dur-3)]`} style={{ width: `${Math.min(100, (cover / HORIZON) * 100)}%` }} /></div>
              <p className="t-num mt-1 text-[12px] text-t-ink-2">{r.daysOfCover === null ? "no history" : `${r.daysOfCover} days cover`} · {r.locationCount} rooms{r.nextExpiry ? ` · exp ${fmtDay(r.nextExpiry.expiryDate)}` : ""}</p>
            </Link></li>
          ); })}
          {stock.data.length === 0 && <li className="text-t-ink-2">No items match.</li>}
        </ul>
      )}
    </div>
  );
}

/* ---------- Feed ---------- */

export function PulseMovements() {
  const [f, setF] = useState("all");
  const rows = useMovements(f);
  const all = ok(useMovements("all")) ?? [];
  return (
    <div className="t-anim-page">
      <PulseHead title="Movement feed"><SyntheticTag /></PulseHead>
      <div className="mb-4 flex flex-wrap gap-2">{MOVEMENT_FILTERS.map((m) => { const n = m.types ? all.filter((r) => m.types!.includes(r.type)).length : all.length; return <button key={m.key} type="button" aria-pressed={f === m.key} onClick={() => setF(m.key)} className="flex min-h-11 items-center gap-2 rounded-t border border-t-line bg-t-surface px-3 text-[13px] aria-pressed:border-t-accent">{m.kind && <span className={`size-2 rounded-full ${KIND_BG[m.kind]}`} />}{m.label}<Num value={n} className="text-t-ink-2" /></button>; })}</div>
      {rows.status !== "ok" ? <p className="text-t-ink-2">{queryMessage(rows)}</p> : (
        <Tile>
          <ol className="relative grid gap-0 before:absolute before:bottom-2 before:left-[5px] before:top-2 before:w-px before:bg-t-line">
            {rows.data.slice(0, 60).map((m, i) => { const K = kindOf(m.type); return (
              <li key={m.id} className="t-anim-left relative grid grid-cols-[12px_minmax(0,1fr)_auto] items-center gap-3 py-1.5" style={{ animationDelay: `${Math.min(i, 15) * 25}ms` }}>
                <span className={`relative z-10 size-[11px] rounded-full ring-2 ring-t-surface ${KIND_BG[K]}`} />
                <span className="min-w-0 truncate text-[13px]"><span className="t-num mr-2 text-t-ink-3">{m.occurredAt.slice(5, 10)}</span><span className={KIND_COLOR[K]}>{KIND_COPY[K].past}</span> {m.productName} · {m.locationName}{m.counterpartLocationName ? ` → ${m.counterpartLocationName}` : ""}</span>
                <span className="t-num font-semibold">{movementSign(m) > 0 ? "+" : "−"}{m.quantity}</span>
              </li>
            ); })}
            {rows.data.length === 0 && <li className="text-t-ink-2">No movements of this type.</li>}
          </ol>
        </Tile>
      )}
    </div>
  );
}

/* ---------- Assets board ---------- */

export function PulseEquipment() {
  const { today } = useStudy();
  const eq = useEquipment();
  const [adding, setAdding] = useState(false);
  const [maint, setMaint] = useState<string | null>(null);
  const assets = ok(eq.assets) ?? [];
  const locs = ok(eq.locations) ?? [];
  return (
    <div className="t-anim-page">
      <PulseHead title="Assets"><button type="button" className={`${T_BTN_PRIMARY} min-h-10`} onClick={() => setAdding((v) => !v)}>Register asset</button></PulseHead>
      {adding && today && <Tile className="t-anim-fade mb-4"><EquipmentForm today={today} onDone={() => setAdding(false)} /></Tile>}
      <Notice message={eq.message} />
      {eq.assets.status === "ok" && assets.length === 0 ? (
        <Tile><div className="grid justify-items-start gap-2"><Stethoscope aria-hidden className="size-6 text-t-accent" /><p className="font-semibold">No assets on the board in this session.</p><p className="text-t-ink-2">Equipment is tracked separately from consumables.</p><button type="button" className={T_BTN_GHOST} onClick={() => today && eq.addSamples(today)}>Add 3 synthetic demo assets</button></div></Tile>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {STATUSES.map(([s, label]) => (
            <Tile key={s} title={`${label} · ${assets.filter((a) => a.status === s).length}`}>
              <ul className="grid gap-2">{assets.filter((a) => a.status === s).map((a) => { const overdue = !!a.maintenanceDueAt && !!today && a.maintenanceDueAt < today; return (
                <li key={a.id} className="t-anim-pop rounded-t border border-t-line bg-t-bg p-3">
                  <p className="font-semibold">{a.name}</p><p className="t-num text-[12px] text-t-ink-3">{a.assetTag} · {locationLabel(a.locationId, locs)}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2"><StateMark state={a.condition === "GOOD" ? "OK" : a.condition === "NEEDS_REPAIR" ? "LOW" : "STOCKOUT"} label={conditionLabel(a.condition)} variant="text" />{overdue && <StateMark state="STOCKOUT" label="Service overdue" variant="text" />}</div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    <label className="sr-only" htmlFor={`st-${a.id}`}>Status</label>
                    <select id={`st-${a.id}`} value={a.status} onChange={(e) => eq.run(() => eq.update.run!(a.id, { status: e.target.value as typeof a.status }), `${a.assetTag} moved to ${statusLabel(e.target.value as typeof a.status)}.`)} className="min-h-10 flex-1 rounded-t border border-t-line bg-t-surface px-2 text-[13px]">{STATUSES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                    <button type="button" className="min-h-10 rounded-t border border-t-line px-2 text-[13px]" onClick={() => setMaint(maint === a.id ? null : a.id)}>Service</button>
                  </div>
                  {maint === a.id && today && <div className="mt-2"><MaintenanceForm assetId={a.id} today={today} onDone={(ok2) => { setMaint(null); if (ok2) eq.setMessage({ tone: "ok", text: "Service logged." }); }} /></div>}
                </li>
              ); })}</ul>
            </Tile>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- Trends: stacked bars with legend toggles ---------- */

export function PulseAnalytics() {
  const { all, locations } = useInventory({});
  const products = ok(all) ?? [];
  const ids = useMemo(() => products.map((p) => p.productId), [products]);
  const trends = useTrends(ids);
  const locs = (ok(locations) ?? []).filter((l) => l.type !== "CENTRAL_STORE");
  const [pid, setPid] = useState("gloves");
  const [off, setOff] = useState<string[]>([]);
  const weeks = trends?.[pid]?.weeks ?? [];
  const keys = [...new Set(weeks.flatMap((w) => Object.keys(w.byLocation)))];
  const colors = ["bg-t-accent", "bg-t-issue", "bg-t-consume", "bg-t-warn", "bg-t-ok"];
  const totals = weeks.map((w) => keys.filter((k) => !off.includes(k)).reduce((s, k) => s + (w.byLocation[k] ?? 0), 0));
  const peak = Math.max(1, ...weeks.map((w) => w.used));
  return (
    <div className="t-anim-page">
      <PulseHead title="Trends"><SyntheticTag /></PulseHead>
      <div className="mb-4 flex flex-wrap gap-1">{products.map((p) => <button key={p.productId} type="button" aria-pressed={pid === p.productId} onClick={() => { setPid(p.productId); setOff([]); }} className="min-h-10 rounded-full border border-t-line px-3 text-[13px] aria-pressed:border-t-accent aria-pressed:bg-t-accent-tint aria-pressed:text-t-accent">{p.name.split(",")[0]}</button>)}</div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(280px,1fr)]">
        <Tile title="Recorded use by week, stacked by room">
          {!trends ? <p className="text-t-ink-2">Loading…</p> : (
            <>
              <div className="flex h-64 items-end gap-4" role="img" aria-label={weeks.map((w, i) => `${w.label}: ${totals[i]} with selected rooms`).join("; ")}>
                {weeks.map((w, i) => (
                  <div key={w.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <Num value={totals[i]} className="text-[13px] font-semibold" />
                    <div className="flex w-full max-w-24 flex-col-reverse overflow-hidden rounded-t-sm">
                      {keys.map((k, j) => <span key={k} className={`${colors[j % colors.length]} w-full transition-[height] duration-[var(--t-dur-3)]`} style={{ height: off.includes(k) ? 0 : `${((w.byLocation[k] ?? 0) / peak) * 200}px` }} />)}
                    </div>
                    <span className="text-[11px] text-t-ink-2">{w.label}</span>
                  </div>
                ))}
              </div>
              <div role="group" aria-label="Rooms shown" className="mt-4 flex flex-wrap gap-2">{keys.map((k, j) => <button key={k} type="button" aria-pressed={!off.includes(k)} onClick={() => setOff((o) => (o.includes(k) ? o.filter((x) => x !== k) : [...o, k]))} className="flex min-h-10 items-center gap-2 rounded-t border border-t-line px-3 text-[13px] aria-[pressed=false]:opacity-50"><span className={`size-3 rounded-sm ${colors[j % colors.length]}`} />{locationLabel(k, locs)}</button>)}</div>
            </>
          )}
        </Tile>
        <Tile title="Change, week 1 → week 4">
          <ul className="grid gap-2">{products.map((p) => { const w = trends?.[p.productId]?.weeks ?? []; const a = w[0]?.used ?? 0, b = w[w.length - 1]?.used ?? 0; const ch = a ? Math.round(((b - a) / a) * 100) : 0; return <li key={p.productId} className="flex items-center gap-2 text-[13px]"><span className="min-w-0 flex-1 truncate">{p.name}</span><span className={`t-num font-semibold ${ch > 25 ? "text-t-crit-ink" : ch < 0 ? "text-t-ok-ink" : "text-t-ink-2"}`}>{ch > 0 ? "+" : ""}{ch}%</span></li>; })}</ul>
          <p className="mt-3 text-[12px] text-t-ink-3">Consumption records only; issues to a room do not count as use.</p>
        </Tile>
      </div>
    </div>
  );
}

/* ---------- Alerts ---------- */

export function PulseRecommendations() {
  const { href } = useStudy();
  const { attention, ranked } = useOverview();
  const [open, setOpen] = useState<string | null>(null);
  const items = ok(attention) ?? [];
  return (
    <div className="t-anim-page">
      <PulseHead title="Alerts"><StateMark state="ESTIMATE" label="Rule-based estimates" /></PulseHead>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,1fr)]">
        <ul className="grid content-start gap-2">
          {items.map((a, i) => { const tone = STATE_META[a.state].tone; const on = open === a.id; return (
            <li key={a.id} className={`t-anim-left overflow-hidden rounded-t-lg border border-t-line border-l-4 bg-t-surface ${TONE_CLASS[tone].border}`} style={{ animationDelay: `${i * 60}ms` }}>
              <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : a.id)} className="flex min-h-14 w-full items-center gap-3 px-4 text-left"><StateMark state={a.state} /><span className="flex-1 font-semibold">{a.title}</span><ArrowRight aria-hidden className={`size-4 transition-transform duration-[var(--t-dur-2)] ${on ? "rotate-90" : ""}`} /></button>
              {on && <div className="t-anim-fade border-t border-t-line px-4 py-3"><p className="text-t-ink-2">{a.detail}</p><Link href={href("product", a.productId)} className={`${T_BTN_PRIMARY} mt-2 min-h-10`}>Open blueprint</Link></div>}
            </li>
          ); })}
        </ul>
        <Tile title="Lowest cover"><ul className="grid gap-2">{ranked.slice(0, 7).map((f) => <li key={f.productId} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-[13px]"><span className="truncate">{f.productName}</span><span className="t-num">{f.daysOfCover ?? "–"}d</span><span className="col-span-2 h-1 rounded-full bg-t-surface-2"><span className={`block h-full rounded-full ${TONE_CLASS[STATE_META[f.state].tone].solid}`} style={{ width: `${Math.min(100, ((f.daysOfCover ?? 0) / HORIZON) * 100)}%` }} /></span></li>)}</ul>
          <p className="mt-4 text-[12px] text-t-ink-3">AI roadmap: rule-based now; tested forecasting, a server-side assistant that cites records, and network matching later. No external AI service is connected.</p></Tile>
      </div>
    </div>
  );
}

/* ---------- Network ---------- */

export function PulseNetwork() {
  const n = useNetwork();
  const m = n.match;
  return (
    <div className="t-anim-page">
      <PulseHead title="Resource network"><StateMark state="SIMULATED" label="Simulated surplus match" /></PulseHead>
      {!m ? <p className="text-t-ink-2">{queryMessage(n.matches)}</p> : (
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(280px,1fr)]">
          <Tile title="Surplus → request">
            <svg viewBox="0 0 600 200" className="w-full" role="img" aria-label={`${m.quantity} ${m.unitOfMeasure} proposed from ${m.senderFacility} to ${m.receiverFacility}`}>
              <path d="M110,120 C230,20 370,20 490,120" fill="none" strokeWidth="3" className={`stroke-t-accent ${n.declined ? "opacity-30" : "t-anim-flow"}`} />
              <circle cx="110" cy="120" r="36" className="fill-t-ok-tint stroke-t-ok" strokeWidth="2" /><circle cx="490" cy="120" r="36" className="fill-t-info-tint stroke-t-info" strokeWidth="2" />
              <text x="110" y="126" textAnchor="middle" className="fill-t-ink t-num text-[18px] font-semibold">{m.senderSurplusQuantity}</text><text x="490" y="126" textAnchor="middle" className="fill-t-ink t-num text-[18px] font-semibold">{m.receiverRequestedQuantity}</text>
              <text x="300" y="50" textAnchor="middle" className="fill-t-accent t-num text-[16px] font-semibold">{m.quantity} {m.unitOfMeasure}</text>
              <text x="110" y="182" textAnchor="middle" className="fill-t-ink-2 text-[12px]">{m.senderFacility}</text><text x="490" y="182" textAnchor="middle" className="fill-t-ink-2 text-[12px]">{m.receiverFacility}</text>
            </svg>
            <p className="text-t-ink-2">{m.rationale}</p>
            <ol className="mt-4 grid grid-cols-4 gap-2" aria-label="Approval steps">{MATCH_STEPS.map((s, i) => { const r = !n.declined && n.stepIndex >= i; return <li key={s.status} aria-current={n.stepIndex === i ? "step" : undefined}><span className={`block h-1.5 rounded-full transition-colors duration-[var(--t-dur-3)] ${r ? "bg-t-accent" : "bg-t-line"}`} /><span className="mt-1 block text-[12px]">{s.label}</span></li>; })}</ol>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {m.status === "PROPOSED" && <button className={T_BTN_PRIMARY} disabled={n.busy} onClick={() => n.advance("UNDER_REVIEW")}>Start review</button>}
              {m.status === "UNDER_REVIEW" && <><button className={T_BTN_PRIMARY} disabled={n.busy} onClick={() => n.advance("APPROVED")}>Record both approvals</button><button className={T_BTN_GHOST} disabled={n.busy} onClick={() => n.advance("DECLINED")}>Decline</button></>}
              {m.status === "APPROVED" && <button className={T_BTN_PRIMARY} disabled={n.busy} onClick={() => n.advance("COMPLETED_SIMULATION")}>Simulate receipt</button>}
              {n.declined && <StateMark state="STOCKOUT" label="Declined" />}
              {m.status === "COMPLETED_SIMULATION" && <StateMark state="OK" label="Simulation complete" />}
              <Notice message={n.message} />
            </div>
          </Tile>
          <Tile title="Limits"><ul className="grid gap-2 text-[13px] text-t-ink-2">{m.limitations.map((l) => <li key={l} className="flex gap-2"><ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-t-ok" />{l}</li>)}</ul><p className="mt-3 text-[12px] text-t-ink-3">Surplus-to-shortage sharing of usable supplies, not surge or ICU capacity.</p></Tile>
        </div>
      )}
    </div>
  );
}

/* ---------- System ---------- */

export function PulseSettings() {
  const { facility, clock } = useStudy();
  const { profile, locations } = useSettingsData();
  const [msg, setMsg] = useState<string | null>(null);
  const p = ok(profile);
  return (
    <div className="t-anim-page">
      <PulseHead title="System"><SyntheticTag /></PulseHead>
      <div className="grid gap-4 lg:grid-cols-2">
        <Tile title="Local workspace">{p ? <p><strong>{p.displayName}</strong> · {p.role}</p> : <WorkspaceForm onCreated={(nm) => setMsg(`Workspace “${nm}” created.`)} />}{msg && <p role="status" className="mt-2 text-t-ok-ink">{msg}</p>}<p className="mt-3 text-[13px] text-t-ink-2">Not an account. No sign-in or security boundary.</p></Tile>
        <Tile title="Clock and facility"><p className="t-num text-2xl font-semibold">{clock.status === "ok" ? fmtDay(clock.data.demoToday, { weekday: true, year: true }) : "…"}</p><p className="text-t-ink-2">Pinned demo clock · {facility?.name}</p></Tile>
        <Tile title="Rooms"><LocationForm /><ul className="mt-3 flex flex-wrap gap-2">{(ok(locations) ?? []).map((l) => <li key={l.id} className="rounded-full border border-t-line px-3 py-1 text-[13px]">{l.name}</li>)}</ul></Tile>
        <Tile title="Session data"><p className="mb-3 text-[13px] text-t-ink-2">Pulse runs its own browser-only session from the synthetic seed.</p><BackupControls /></Tile>
      </div>
    </div>
  );
}

export function PulseNotFound() {
  const { href, pathname } = useStudy();
  return (
    <div className="t-anim-page grid min-h-[60vh] place-items-center text-center">
      <div>
        <Radio aria-hidden className="mx-auto size-10 text-t-accent" />
        <h1 className="mt-3 text-3xl font-semibold">Signal lost</h1>
        <p className="t-num mt-1 text-t-ink-3">{pathname}</p>
        <div aria-hidden className="mx-auto mt-4 flex h-8 w-48 items-end gap-1">{Array.from({ length: 16 }, (_, i) => <span key={i} className="flex-1 rounded-sm bg-t-line" style={{ height: `${20 + ((i * 37) % 80)}%` }} />)}</div>
        <ul className="mt-6 flex flex-wrap justify-center gap-2">{NAV_PAGES.map((p) => <li key={p.key}><Link href={href(p.key)} className="inline-flex min-h-10 items-center rounded-t border border-t-line px-3 hover:border-t-accent">{p.label}</Link></li>)}</ul>
      </div>
    </div>
  );
}
