"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowRight, Compass, Map, MapPin, Navigation, PackagePlus, ShieldCheck, Truck } from "lucide-react";
import { useServiceQuery } from "@/components/service-gateway/use-service";
import type { LocationFlows, MovementPreview, RunwayForecast, StockState } from "@/components/service-gateway/contract";
import { addDays, daysFrom, fmtDay, HORIZON, kindOf, locationLabel, MATCH_STEPS, MOVEMENT_FILTERS, movementSign, ok, projectedState, queryMessage, useActionPreview, useEquipment, useInventory, useMovements, useNetwork, useOverview, usePlan, useProduct, useReducedMotion, useSettingsData, useStudy, useTrends } from "../shared/hooks";
import { KIND_BG, KIND_COLOR, KIND_ICON, Notice, pathFrom, scale, STATE_META, StateMark, SyntheticTag, T_BTN_GHOST, T_BTN_PRIMARY, TONE_CLASS } from "../shared/primitives";
import { BackupControls, conditionLabel, CreateProductForm, EquipmentForm, LocationForm, MaintenanceForm, statusLabel, STATUSES, WorkspaceForm } from "../shared/forms";
import { KIND_COPY } from "../shared/record-flow";
import { NAV_PAGES } from "../shared/theme-meta";
import { RouteHead } from "./shell";

const CARD = "rounded-[22px] border border-t-line bg-t-surface";
const CHIP = "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-t-line bg-t-surface px-4 text-[14px] font-semibold aria-pressed:border-t-accent aria-pressed:bg-t-accent aria-pressed:text-t-accent-ink";

/* ---------- Landing ---------- */

export function RouteLanding() {
  const { href } = useStudy();
  return (
    <div className="min-h-dvh bg-t-bg">
      <header className="flex items-center gap-2 px-5 py-4"><span className="flex size-9 items-center justify-center rounded-full bg-t-accent text-t-accent-ink"><Map aria-hidden className="size-5" /></span><span className="t-display text-lg font-bold">medistock Route</span><Link href={href("overview")} className={`${T_BTN_PRIMARY} ml-auto min-h-11 rounded-full`}>Start today’s route</Link></header>
      <main className="mx-auto max-w-5xl px-5 pb-16 pt-8">
        <div className="t-anim-page max-w-2xl"><p className="text-[13px] font-bold uppercase tracking-[0.16em] text-t-accent">Supplier → store → ward → patient care</p><h1 className="t-display mt-3 text-[clamp(2.4rem,7vw,4.6rem)] font-extrabold leading-[0.98] tracking-tight">Follow every box to where it is needed.</h1><p className="mt-4 text-lg text-t-ink-2">Route shows where stock is, how it travels and the day it runs dry, sized for a phone held in one hand on a ward round.</p></div>
        <ol className="mt-10 grid gap-3 sm:grid-cols-4">
          {[[Truck, "Received", "From the supplier into a store."], [Navigation, "Moved", "Store to ward; the total stays the same."], [MapPin, "Used", "Recorded at the point of care."], [Compass, "Planned", "A future delivery stays a plan until it arrives."]].map(([Icon, t, d], i) => { const I = Icon as typeof Truck; return <li key={String(t)} className={`${CARD} t-anim-pop p-5`} style={{ animationDelay: `${i * 90}ms` }}><I aria-hidden className="size-6 text-t-accent" /><p className="mt-3 font-bold">{String(t)}</p><p className="text-[14px] text-t-ink-2">{String(d)}</p></li>; })}
        </ol>
        <p className="mt-8 flex items-start gap-2 text-[13px] text-t-ink-2"><ShieldCheck aria-hidden className="mt-0.5 size-4" />Synthetic demo data. Operational planning only, no clinical records, no sign-in.</p>
      </main>
    </div>
  );
}

/* ---------- Today: vertical journey runway ---------- */

function Journey({ f, today, cursor, setCursor, ghost, reorder, plannedDay }: { f: RunwayForecast; today: string; cursor: number; setCursor: (n: number) => void; ghost?: { day: number; usable: number }[]; reorder?: number; plannedDay: number | null }) {
  const max = Math.max(1, ...f.projection.map((p) => p.usable), ...(ghost ?? []).map((p) => p.usable));
  const out = f.runsOutOn ? daysFrom(today, f.runsOutOn) : -1;
  const delivery = f.nextDelivery ? daysFrom(today, f.nextDelivery.date) : -1;
  return (
    <ol aria-label={`${f.productName}, day by day`} className="relative grid gap-0">
      {f.projection.map((p) => {
        const g = ghost?.find((x) => x.day === p.day);
        const st = projectedState(p.usable, reorder, f.state);
        const tone = TONE_CLASS[STATE_META[st].tone];
        const date = addDays(today, p.day);
        return (
          <li key={p.day} className="relative">
            {p.day === plannedDay && g && <div className="t-anim-right my-1 ml-16 flex items-center gap-2 rounded-[16px] border-2 border-dashed border-t-plan bg-t-surface px-3 py-2 text-[14px]"><PackagePlus aria-hidden className="size-5 text-t-plan" /><span><strong>Proposed delivery</strong> · arrives {fmtDay(date, { weekday: true })} <span className="text-t-ink-2">(plan, not stock)</span></span></div>}
            {p.day === delivery && <div className="my-1 ml-16 flex items-center gap-2 rounded-[16px] bg-t-accent-tint px-3 py-2 text-[14px] text-t-accent"><Truck aria-hidden className="size-5" /><span><strong>{f.nextDelivery!.reference}</strong> arrives · +{f.nextDelivery!.quantity} {f.unitOfMeasure}</span></div>}
            {p.day === out && <div className="my-1 ml-16 flex items-center gap-2 rounded-[16px] bg-t-crit-tint px-3 py-2 text-[14px] text-t-crit-ink"><StateMark state="STOCKOUT" variant="text" label="Runs out" /><span>none left{f.nextDelivery && delivery > out ? ` for ${delivery - out} days` : ""}</span></div>}
            <button type="button" aria-pressed={p.day === cursor} onClick={() => setCursor(p.day)} aria-label={`${fmtDay(date, { weekday: true })}: ${p.usable} ${f.unitOfMeasure}${g && g.usable !== p.usable ? `, ${g.usable} with the plan` : ""}`}
              className="grid min-h-11 w-full grid-cols-[3.5rem_minmax(0,1fr)_3.5rem] items-center gap-2 rounded-[12px] px-1 text-left hover:bg-t-surface-2 aria-pressed:bg-t-accent-tint">
              <span className="t-num text-[13px] leading-tight text-t-ink-2"><span className="block font-semibold text-t-ink">{fmtDay(date, { weekday: true }).split(" ").slice(0, 2).join(" ")}</span>{p.day === 0 ? "today" : fmtDay(date).split(" ")[1]}</span>
              <span className="relative h-4 rounded-full bg-t-surface-2">
                {g && g.usable !== p.usable && <span aria-hidden className="absolute inset-y-0 left-0 rounded-full border-2 border-dashed border-t-plan transition-[width] duration-[var(--t-dur-3)]" style={{ width: `${Math.max(2, (g.usable / max) * 100)}%` }} />}
                <span aria-hidden className={`absolute inset-y-0 left-0 rounded-full ${p.usable <= 0 ? "" : tone.solid} transition-[width] duration-[var(--t-dur-3)]`} style={{ width: `${(p.usable / max) * 100}%`, transitionDelay: `${p.day * 18}ms` }} />
              </span>
              <span className={`t-num text-right font-bold ${p.usable <= 0 ? "text-t-crit-ink" : ""}`}>{p.usable <= 0 ? "0" : Math.round(p.usable)}</span>
            </button>
            {p.day === cursor && <span aria-hidden className="pointer-events-none absolute -left-1 top-1/2 size-3 -translate-y-1/2 rounded-full bg-t-accent t-anim-ring" />}
          </li>
        );
      })}
    </ol>
  );
}

export function RouteOverview() {
  const { today, href } = useStudy();
  const { ranked, runways } = useOverview();
  const { all } = useInventory({});
  const reorder = useMemo(() => Object.fromEntries((ok(all) ?? []).map((r) => [r.productId, r.reorderPoint])), [all]);
  const [selId, setSelId] = useState<string | null>(null);
  const [cursor, setCursor] = useState(0);
  const sel = ranked.find((f) => f.productId === selId) ?? ranked[0] ?? null;
  const plan = usePlan(sel?.productId ?? null);
  const pv = ok(useActionPreview(plan.action, sel?.unitOfMeasure ?? ""));
  if (!today) return <p className="text-t-ink-2">Finding today…</p>;
  if (runways.status !== "ok" || !sel) return <p className="text-t-ink-2">{queryMessage(runways)}</p>;
  const plannedDay = plan.action?.planned && plan.action.prefill.occurredAt ? daysFrom(today, plan.action.prefill.occurredAt) : null;
  const at = sel.projection[cursor]?.usable ?? 0;
  return (
    <div className="t-anim-page">
      <RouteHead title="Today’s route" sub={`${fmtDay(today, { weekday: true, year: true })} · where each item stands over the next three weeks`}><SyntheticTag /></RouteHead>
      <div role="group" aria-label="Item" className="-mx-3 mb-4 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0">
        {ranked.map((f) => <button key={f.productId} type="button" aria-pressed={f === sel} onClick={() => { setSelId(f.productId); plan.setActionId(null); }} className={CHIP}><span className={`size-2.5 rounded-full ${TONE_CLASS[STATE_META[f.state].tone].solid}`} />{f.productName.split(",")[0]}</button>)}
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className={`${CARD} p-4`} aria-label="Journey by day">
          <div className="mb-3 flex flex-wrap items-baseline gap-2"><h2 className="t-display text-xl font-bold">{sel.productName}</h2><StateMark state={sel.state} /></div>
          <Journey key={sel.productId} f={sel} today={today} cursor={cursor} setCursor={setCursor} ghost={pv?.projectionAfter} reorder={reorder[sel.productId]} plannedDay={plannedDay} />
          <p className="mt-3 text-[13px] text-t-ink-2">End-of-day planning estimate from {sel.basisDays} days of recorded use.</p>
        </section>
        <aside className="grid content-start gap-4 lg:sticky lg:top-20">
          <section className={`${CARD} t-anim-right p-5`} aria-live="polite">
            <p className="text-[13px] font-semibold text-t-ink-2">You are looking at</p>
            <p className="t-display text-2xl font-bold">{fmtDay(addDays(today, cursor), { weekday: true })}</p>
            <p className="mt-2"><span key={at} className="t-anim-pop t-num inline-block text-5xl font-extrabold">{Math.round(at)}</span> <span className="text-t-ink-2">{sel.unitOfMeasure} left</span></p>
            <StateMark state={projectedState(at, reorder[sel.productId], sel.state)} className="mt-2" />
          </section>
          <section className={`${CARD} p-5`} aria-labelledby="r-plan">
            <h2 id="r-plan" className="t-display text-lg font-bold">Change the route</h2>
            <div role="radiogroup" aria-label="Suggested actions" className="mt-3 grid gap-2">
              {plan.list.map((a) => { const Icon = KIND_ICON[a.kind]; return <button key={a.id} type="button" role="radio" aria-checked={plan.actionId === a.id} onClick={() => plan.setActionId(plan.actionId === a.id ? null : a.id)} className="flex min-h-14 items-start gap-3 rounded-[16px] border-2 border-t-line p-3 text-left aria-checked:border-t-plan aria-checked:bg-t-surface-2"><Icon aria-hidden className={`mt-0.5 size-5 ${KIND_COLOR[a.kind]}`} /><span><span className="block font-bold">{a.title}</span><span className="text-[13px] text-t-ink-2">{a.summary}</span></span></button>; })}
              {plan.list.length === 0 && <p className="text-[14px] text-t-ink-2">No suggestion for this item.</p>}
            </div>
            {plan.action && pv && <PlanNote pv={pv} caveat={plan.action.caveat} />}
            {plan.action && <button type="button" onClick={() => plan.record()} className={`${T_BTN_PRIMARY} mt-3 min-h-12 w-full rounded-full`}>Record this {KIND_COPY[plan.action.kind].short.toLowerCase()}</button>}
            <Link href={href("product", sel.productId)} className="mt-3 inline-flex min-h-11 items-center gap-1 font-semibold text-t-accent">See where it is <ArrowRight aria-hidden className="size-4" /></Link>
          </section>
        </aside>
      </div>
    </div>
  );
}

function PlanNote({ pv, caveat }: { pv: MovementPreview; caveat: string }) {
  const changed = pv.runsOutOnBefore !== pv.runsOutOnAfter;
  return <div className="t-anim-fade mt-3 rounded-[16px] bg-t-surface-2 p-3 text-[14px]"><p className="font-bold">{changed ? (pv.runsOutOnAfter ? `Runs out ${fmtDay(pv.runsOutOnAfter, { weekday: true })} instead` : "No empty days on the route") : "Same run-out day: stock only changes place"}</p><p className="text-t-ink-2">{caveat}</p></div>;
}

/* ---------- Product: route map ---------- */

function RouteMap({ flows, selected, onSelect, pv }: { flows: LocationFlows; selected: string | null; onSelect: (id: string) => void; pv: MovementPreview | null }) {
  const reduce = useReducedMotion();
  const store = flows.locations.find((l) => l.locationType === "CENTRAL_STORE");
  const rooms = flows.locations.filter((l) => l !== store);
  const W = 720, H = Math.max(320, rooms.length * 84 + 40);
  const S = { x: 220, y: H / 2 };
  const pos = rooms.map((l, i) => ({ l, x: 520, y: 40 + i * ((H - 80) / Math.max(1, rooms.length - 1)) }));
  const maxIn = Math.max(1, ...rooms.map((r) => r.movedIn));
  const moveTo = pv?.locations.find((m) => m.usableAfter > m.usableBefore && m.locationId !== store?.locationId)?.locationId;
  const node = (id: string, x: number, y: number, label: string, usable: number | null, state: StockState, after?: number, below = false) => {
    const on = selected === id;
    return (
      <g key={id} role="button" tabIndex={0} aria-pressed={on} aria-label={`${label}${usable !== null ? `: ${usable} ${flows.unitOfMeasure}` : ""}${after !== undefined ? `, ${after} after the plan` : ""}`} onClick={() => onSelect(id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(id); } }} className="cursor-pointer outline-none [&:focus-visible>circle:first-child]:stroke-t-focus">
        <circle cx={x} cy={y} r={on ? 34 : 28} strokeWidth="4" className={`${on ? "stroke-t-accent" : "stroke-t-line-strong"} fill-t-surface transition-all duration-[var(--t-dur-2)]`} />
        <circle cx={x} cy={y} r="8" className={TONE_CLASS[STATE_META[state].tone].fill} />
        <text x={below ? x : x + 44} y={below ? y + 56 : y - 4} textAnchor={below ? "middle" : "start"} className="fill-t-ink text-[20px] font-bold">{label}</text>
        {usable !== null && <text x={below ? x : x + 44} y={below ? y + 78 : y + 20} textAnchor={below ? "middle" : "start"} className="fill-t-ink-2 t-num text-[17px]">{after !== undefined ? `${usable} → ${after}` : usable} {flows.unitOfMeasure}</text>}
      </g>
    );
  };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="group" aria-label="Route map: supplier, store and rooms. Each stop is a button.">
      <path d={`M60,${S.y} L${S.x},${S.y}`} strokeWidth="6" strokeLinecap="round" className="stroke-t-receive/50" />
      {pos.map(({ l, x, y }) => { const d = `M${S.x},${S.y} C${S.x + 140},${S.y} ${x - 160},${y} ${x},${y}`; return (
        <g key={`p-${l.locationId}`}>
          <path d={d} fill="none" strokeWidth={3 + (l.movedIn / maxIn) * 9} strokeLinecap="round" className="stroke-t-issue/35" />
          {!reduce && l.movedIn > 0 && <circle r="4" className="fill-t-issue"><animateMotion dur={`${3.4 - (l.movedIn / maxIn) * 1.8}s`} repeatCount="indefinite" path={d} /></circle>}
          {moveTo === l.locationId && (reduce ? <circle cx={x - 40} cy={y} r="12" className="fill-t-plan" /> : <g><circle r="13" className="fill-t-plan"><animateMotion dur="1.4s" fill="freeze" path={d} /></circle></g>)}
        </g>
      ); })}
      {node("SUPPLIER", 60, S.y, "Supplier", null, "OK", undefined, true)}
      {store && node(store.locationId, S.x, S.y, store.shortName, store.usable, store.state, pv?.locations.find((m) => m.locationId === store.locationId)?.usableAfter, true)}
      {pos.map(({ l, x, y }) => node(l.locationId, x, y, l.shortName, l.usable, l.state, pv?.locations.find((m) => m.locationId === l.locationId)?.usableAfter))}
    </svg>
  );
}

export function RouteProduct() {
  const { productId } = useParams<{ productId: string }>();
  const { href, facilityId } = useStudy();
  const [windowDays, setWindowDays] = useState(28);
  const { detail, flows, moves } = useProduct(productId, windowDays);
  const plan = usePlan(productId);
  const d = ok(detail), fl = ok(flows);
  const pv = ok(useActionPreview(plan.action, d?.product.unitOfMeasure ?? ""));
  const [stop, setStop] = useState<string | null>(null);
  const ev = useServiceQuery("inventory.listMovements", facilityId && stop && stop !== "SUPPLIER" ? [facilityId, { productId, locationId: stop, limit: 8 }] : null, "Pick a stop.");
  if (detail.status === "ok" && !d) return <div><RouteHead title="Off the map" sub={`No item called “${productId}”.`} /><Link href={href("inventory")} className="font-semibold text-t-accent">Back to stock</Link></div>;
  if (!d) return <p className="text-t-ink-2">{queryMessage(detail)}</p>;
  const loc = fl?.locations.find((l) => l.locationId === stop) ?? null;
  return (
    <div className="t-anim-page">
      <RouteHead title={d.product.name} sub={`${d.usableQuantity} ${d.product.unitOfMeasure} across ${d.locations.filter((l) => l.usableQuantity > 0).length} places · ${d.product.localCode}`}><StateMark state={d.state} /></RouteHead>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className={`${CARD} p-4`} aria-label="Route map">
          <div className="mb-2 flex flex-wrap items-center gap-2"><h2 className="t-display text-lg font-bold">Where it travels</h2><div role="group" aria-label="Window" className="ml-auto flex gap-1">{[7, 28].map((w) => <button key={w} type="button" aria-pressed={windowDays === w} onClick={() => setWindowDays(w)} className={CHIP}>{w} days</button>)}</div></div>
          {fl ? <RouteMap flows={fl} selected={stop} onSelect={setStop} pv={pv} /> : <p className="text-t-ink-2">{queryMessage(flows)}</p>}
          <p className="text-[13px] text-t-ink-2">Path width shows what moved in over {windowDays} days; dots travel faster on busier paths.</p>
          <div className="mt-3 flex flex-wrap gap-2">{plan.list.map((a) => <button key={a.id} type="button" aria-pressed={plan.actionId === a.id} onClick={() => { plan.setActionId(plan.actionId === a.id ? null : a.id); setStop(a.prefill.destinationId ?? a.prefill.locationId ?? null); }} className={CHIP}>{a.title}</button>)}</div>
          {plan.action && pv && <PlanNote pv={pv} caveat={plan.action.caveat} />}
          {plan.action && <button type="button" onClick={() => plan.record()} className={`${T_BTN_PRIMARY} mt-3 min-h-12 rounded-full`}>Record this {KIND_COPY[plan.action.kind].short.toLowerCase()}</button>}
        </section>
        <aside className={`${CARD} p-5`} aria-live="polite">
          {loc ? (
            <div key={loc.locationId} className="t-anim-right grid gap-3">
              <p className="text-[13px] font-semibold text-t-ink-2">Stop</p>
              <h2 className="t-display text-2xl font-bold">{loc.locationName}</h2><StateMark state={loc.state} />
              <dl className="grid grid-cols-3 gap-2">{[["Here now", loc.usable], ["Arrived", loc.movedIn], ["Used", loc.used]].map(([k, v]) => <div key={String(k)} className="rounded-[14px] bg-t-surface-2 p-3"><dt className="text-[12px] text-t-ink-2">{k}</dt><dd className="t-num text-2xl font-extrabold">{v}</dd></div>)}</dl>
              {loc.note && <p className="text-t-warn-ink">{loc.note}</p>}
              <ol className="relative grid gap-2 border-l-2 border-t-line pl-4">{(ok(ev) ?? []).map((m) => { const K = kindOf(m.type); return <li key={m.id} className="t-anim-fade relative text-[14px]"><span className={`absolute -left-[23px] top-1.5 size-3 rounded-full ${KIND_BG[K]}`} /><span className="t-num text-t-ink-2">{fmtDay(m.occurredAt)}</span> · {KIND_COPY[K].past} {m.quantity}{m.counterpartLocationName ? ` · ${m.counterpartLocationName}` : ""}</li>; })}</ol>
            </div>
          ) : stop === "SUPPLIER" && fl ? (
            <div className="t-anim-right"><h2 className="t-display text-2xl font-bold">Supplier</h2><p className="mt-2 text-t-ink-2">{fl.receivedIntoStore} {fl.unitOfMeasure} received in {windowDays} days.</p>{fl.nextDelivery && <p className="mt-2 font-semibold">{fl.nextDelivery.reference}: {fl.nextDelivery.quantity} due {fmtDay(fl.nextDelivery.date, { weekday: true })}</p>}</div>
          ) : <p className="text-t-ink-2">Tap a stop on the map to see what is there and the records behind it.</p>}
          <h3 className="mt-6 text-[13px] font-semibold text-t-ink-2">Recent journeys</h3>
          <ul className="mt-2 grid gap-1">{(ok(moves) ?? []).slice(0, 6).map((m) => { const K = kindOf(m.type); return <li key={m.id} className="flex items-center gap-2 text-[14px]"><span className={`size-2.5 rounded-full ${KIND_BG[K]}`} /><span className="t-num w-14 text-t-ink-2">{fmtDay(m.occurredAt)}</span><span className="flex-1 truncate">{m.locationName}{m.counterpartLocationName ? ` → ${m.counterpartLocationName}` : ""}</span><span className="t-num font-bold">{m.quantity}</span></li>; })}</ul>
        </aside>
      </div>
    </div>
  );
}

/* ---------- Stock ---------- */

export function RouteInventory() {
  const { href } = useStudy();
  const [states, setStates] = useState<StockState[]>([]);
  const [loc, setLoc] = useState("");
  const [adding, setAdding] = useState(false);
  const { stock, locations } = useInventory({ states, locationId: loc });
  return (
    <div className="t-anim-page">
      <RouteHead title="Stock" sub={loc ? `Only what is at ${locationLabel(loc, ok(locations) ?? [])}` : "Everything across the hospital"}><button type="button" className={`${T_BTN_GHOST} min-h-11 rounded-full`} onClick={() => setAdding((v) => !v)}>Add item</button></RouteHead>
      {adding && <div className={`${CARD} t-anim-fade mb-4 p-4`}><CreateProductForm onDone={() => setAdding(false)} /></div>}
      <div className="-mx-3 mb-2 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0" role="group" aria-label="Place">
        <button type="button" aria-pressed={!loc} onClick={() => setLoc("")} className={CHIP}>All places</button>
        {(ok(locations) ?? []).map((l) => <button key={l.id} type="button" aria-pressed={loc === l.id} onClick={() => setLoc(l.id)} className={CHIP}><MapPin aria-hidden className="size-4" />{l.name}</button>)}
      </div>
      <div className="-mx-3 mb-4 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0" role="group" aria-label="State">
        {([["Any state", []], ["Low or out", ["LOW", "STOCKOUT"]], ["Expiring", ["EXPIRING", "EXPIRED"]]] as [string, StockState[]][]).map(([l, s]) => <button key={l} type="button" aria-pressed={states.join() === s.join()} onClick={() => setStates(s)} className={CHIP}>{l}</button>)}
      </div>
      {stock.status !== "ok" ? <p className="text-t-ink-2">{queryMessage(stock)}</p> : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {stock.data.map((r, i) => <li key={r.productId} className="t-anim-page" style={{ animationDelay: `${i * 35}ms` }}><Link href={href("product", r.productId)} className={`${CARD} flex min-h-24 items-center gap-4 p-4 hover:border-t-accent`}>
            <span className="min-w-0 flex-1"><span className="block truncate font-bold">{r.name}</span><StateMark state={r.state} variant="text" /><span className="block text-[13px] text-t-ink-2">{r.locationCount} places · {r.daysOfCover === null ? "no history" : `${r.daysOfCover} days`}</span></span>
            <span className="text-right"><span className="t-num block text-3xl font-extrabold">{r.usableQuantity}</span><span className="text-[13px] text-t-ink-2">{r.unitOfMeasure}</span></span>
          </Link></li>)}
          {stock.data.length === 0 && <li className="text-t-ink-2">Nothing here with that filter.</li>}
        </ul>
      )}
    </div>
  );
}

/* ---------- Journeys ---------- */

export function RouteMovements() {
  const [f, setF] = useState("all");
  const rows = useMovements(f);
  return (
    <div className="t-anim-page">
      <RouteHead title="Journeys" sub="Each movement as a trip from one place to another"><SyntheticTag /></RouteHead>
      <div className="-mx-3 mb-4 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0" role="group" aria-label="Type">{MOVEMENT_FILTERS.map((m) => <button key={m.key} type="button" aria-pressed={f === m.key} onClick={() => setF(m.key)} className={CHIP}>{m.kind && <span className={`size-2.5 rounded-full ${KIND_BG[m.kind]}`} />}{m.label}</button>)}</div>
      {rows.status !== "ok" ? <p className="text-t-ink-2">{queryMessage(rows)}</p> : (
        <ul className="grid gap-2">
          {rows.data.slice(0, 50).map((m, i) => { const K = kindOf(m.type); const from = K === "RECEIPT" ? "Supplier" : K === "CONSUMPTION" ? m.locationName : m.locationName; const to = K === "RECEIPT" ? m.locationName : K === "CONSUMPTION" ? "Patient care" : m.counterpartLocationName ?? (K === "WASTE" ? "Disposal" : "Count"); return (
            <li key={m.id} className={`${CARD} t-anim-page grid gap-2 p-4 sm:grid-cols-[9rem_minmax(0,1fr)_5rem] sm:items-center`} style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}>
              <span><span className={`text-[13px] font-bold ${KIND_COLOR[K]}`}>{KIND_COPY[K].past}</span><span className="t-num block text-[13px] text-t-ink-2">{fmtDay(m.occurredAt, { weekday: true })}</span></span>
              <span className="min-w-0"><span className="block truncate font-semibold">{m.productName}</span><span className="flex items-center gap-2 text-[13px] text-t-ink-2"><span className="truncate">{from}</span><span aria-hidden className="h-0.5 w-8 shrink-0 rounded-full bg-t-line-strong" /><ArrowRight aria-hidden className="size-3.5 shrink-0" /><span className="truncate">{to}</span></span></span>
              <span className="t-num text-right text-xl font-extrabold">{movementSign(m) > 0 ? "+" : "−"}{m.quantity}</span>
            </li>
          ); })}
          {rows.data.length === 0 && <li className="text-t-ink-2">No journeys of this type.</li>}
        </ul>
      )}
    </div>
  );
}

/* ---------- Equipment ---------- */

export function RouteEquipment() {
  const { today } = useStudy();
  const eq = useEquipment();
  const [adding, setAdding] = useState(false);
  const [maint, setMaint] = useState<string | null>(null);
  const assets = ok(eq.assets) ?? [];
  const locs = ok(eq.locations) ?? [];
  return (
    <div className="t-anim-page">
      <RouteHead title="Equipment" sub="Where each asset is and when it needs a service"><button type="button" className={`${T_BTN_PRIMARY} min-h-11 rounded-full`} onClick={() => setAdding((v) => !v)}>Register</button></RouteHead>
      {adding && today && <div className={`${CARD} t-anim-fade mb-4 p-4`}><EquipmentForm today={today} onDone={() => setAdding(false)} /></div>}
      <Notice message={eq.message} />
      {eq.assets.status === "ok" && assets.length === 0 ? (
        <div className={`${CARD} p-6`}><p className="t-display text-xl font-bold">No equipment on the map yet</p><p className="mt-1 text-t-ink-2">Assets are tracked apart from consumable stock in this theme’s session.</p><button type="button" className={`${T_BTN_GHOST} mt-3 min-h-11 rounded-full`} onClick={() => today && eq.addSamples(today)}>Add 3 synthetic demo assets</button></div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {assets.map((a) => { const overdue = !!a.maintenanceDueAt && !!today && a.maintenanceDueAt < today; return (
            <li key={a.id} className={`${CARD} t-anim-pop p-4`}>
              <p className="font-bold">{a.name}</p><p className="t-num text-[13px] text-t-ink-2">{a.assetTag}</p>
              <p className="mt-2 flex items-center gap-1 font-semibold"><MapPin aria-hidden className="size-4 text-t-accent" />{locationLabel(a.locationId, locs)}</p>
              <div className="mt-1 flex flex-wrap gap-2"><StateMark state={a.condition === "GOOD" ? "OK" : a.condition === "NEEDS_REPAIR" ? "LOW" : "STOCKOUT"} label={conditionLabel(a.condition)} variant="text" />{overdue && <StateMark state="STOCKOUT" label="Service overdue" variant="text" />}</div>
              <div role="group" aria-label={`Status of ${a.assetTag}`} className="mt-3 grid grid-cols-2 gap-1">{STATUSES.map(([k, v]) => <button key={k} type="button" aria-pressed={a.status === k} onClick={() => eq.run(() => eq.update.run!(a.id, { status: k }), `${a.assetTag}: ${v}.`)} className="min-h-11 rounded-full border border-t-line text-[13px] font-semibold aria-pressed:border-t-accent aria-pressed:bg-t-accent-tint aria-pressed:text-t-accent">{v}</button>)}</div>
              <button type="button" className="mt-2 min-h-11 font-semibold text-t-accent" onClick={() => setMaint(maint === a.id ? null : a.id)}>Log a service</button>
              {maint === a.id && today && <MaintenanceForm assetId={a.id} today={today} onDone={(s) => { setMaint(null); if (s) eq.setMessage({ tone: "ok", text: "Service logged." }); }} />}
              <p className="t-num mt-1 text-[13px] text-t-ink-2">{a.maintenanceDueAt ? `Service ${fmtDay(a.maintenanceDueAt, { year: true })}` : "No service date"} · {statusLabel(a.status)}</p>
            </li>
          ); })}
        </ul>
      )}
    </div>
  );
}

/* ---------- Trends ---------- */

export function RouteAnalytics() {
  const { all, locations } = useInventory({});
  const products = ok(all) ?? [];
  const ids = useMemo(() => products.map((p) => p.productId), [products]);
  const trends = useTrends(ids);
  const locs = (ok(locations) ?? []).filter((l) => l.type !== "CENTRAL_STORE");
  const [pid, setPid] = useState("gloves");
  const [loc, setLoc] = useState("");
  const weeks = trends?.[pid]?.weeks ?? [];
  const vals = weeks.map((w) => (loc ? w.byLocation[loc] ?? w.byLocation[locationLabel(loc, locs)] ?? 0 : w.used));
  const W = 600, H = 220;
  const x = scale(0, Math.max(1, weeks.length - 1), 40, W - 20), y = scale(0, Math.max(1, ...vals), H - 30, 16);
  const d = pathFrom(vals.map((v, i) => [x(i), y(v)]));
  return (
    <div className="t-anim-page">
      <RouteHead title="Trends" sub="How use is changing, by item and by place"><SyntheticTag /></RouteHead>
      <label className="mb-3 grid max-w-sm gap-1 text-[13px] font-semibold text-t-ink-2">Item<select value={pid} onChange={(e) => setPid(e.target.value)} className="min-h-12 rounded-full border border-t-line bg-t-surface px-4 text-[16px] text-t-ink">{products.map((p) => <option key={p.productId} value={p.productId}>{p.name}</option>)}</select></label>
      <div className="-mx-3 mb-4 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:px-0" role="group" aria-label="Place"><button type="button" aria-pressed={!loc} onClick={() => setLoc("")} className={CHIP}>Whole hospital</button>{locs.map((l) => <button key={l.id} type="button" aria-pressed={loc === l.id} onClick={() => setLoc(l.id)} className={CHIP}>{l.name}</button>)}</div>
      <section className={`${CARD} p-4`}>
        {!trends ? <p className="text-t-ink-2">Loading…</p> : (
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={weeks.map((w, i) => `${w.label}: ${vals[i]}`).join("; ")}>
            {weeks.map((w, i) => <text key={w.label} x={x(i)} y={H - 8} textAnchor="middle" className="fill-t-ink-2 text-[12px]">{w.label}</text>)}
            <path key={`a-${pid}-${loc}`} d={`${d} L${x(weeks.length - 1)},${H - 30} L${x(0)},${H - 30} Z`} className="t-anim-fade fill-t-accent/15" />
            <path key={`l-${pid}-${loc}`} d={d} fill="none" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" className="t-anim-draw stroke-t-accent" style={{ ["--t-len" as string]: 800 }} />
            {vals.map((v, i) => <g key={i}><circle cx={x(i)} cy={y(v)} r="7" className="fill-t-surface stroke-t-accent transition-all duration-[var(--t-dur-3)]" strokeWidth="3" /><text x={x(i)} y={y(v) - 14} textAnchor="middle" className="fill-t-ink t-num text-[14px] font-bold">{v}</text></g>)}
          </svg>
        )}
      </section>
      <p className="mt-3 text-[13px] text-t-ink-2">Only recorded consumption counts as use. Moving stock to a ward is not use.</p>
    </div>
  );
}

/* ---------- Next steps ---------- */

export function RouteRecommendations() {
  const { href } = useStudy();
  const { attention } = useOverview();
  const items = ok(attention) ?? [];
  return (
    <div className="t-anim-page">
      <RouteHead title="Next steps" sub="Signals from the forecast, in the order to look at them"><StateMark state="ESTIMATE" label="Rule-based estimates" /></RouteHead>
      <ol className="grid gap-3">
        {items.map((a, i) => (
          <li key={a.id} className={`${CARD} t-anim-right grid grid-cols-[3rem_minmax(0,1fr)] gap-3 p-4`} style={{ animationDelay: `${i * 90}ms` }}>
            <span className="t-display flex size-11 items-center justify-center rounded-full bg-t-accent-tint text-lg font-extrabold text-t-accent">{i + 1}</span>
            <div><StateMark state={a.state} variant="text" /><h2 className="font-bold">{a.title}</h2><p className="text-t-ink-2">{a.detail}</p><Link href={href("product", a.productId)} className={`${T_BTN_PRIMARY} mt-3 min-h-11 rounded-full`}>Open the route map</Link></div>
          </li>
        ))}
      </ol>
      <section className={`${CARD} mt-4 p-5`}><h2 className="t-display text-lg font-bold">The AI road ahead</h2><p className="mt-1 text-t-ink-2">Today: a clean ledger and rule-based forecasts. Next: tested demand forecasting, then a server-side assistant that cites records, then network matching with human approval. No external AI service is connected.</p></section>
    </div>
  );
}

/* ---------- Network ---------- */

export function RouteNetwork() {
  const n = useNetwork();
  const reduce = useReducedMotion();
  const m = n.match;
  return (
    <div className="t-anim-page">
      <RouteHead title="Resource network" sub="A simulated surplus-to-shortage route between two facilities"><StateMark state="SIMULATED" /></RouteHead>
      {!m ? <p className="text-t-ink-2">{queryMessage(n.matches)}</p> : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section className={`${CARD} p-4`}>
            <svg viewBox="0 0 600 220" className="w-full" role="img" aria-label={`Simulated route of ${m.quantity} ${m.unitOfMeasure} from ${m.senderFacility} to ${m.receiverFacility}`}>
              <path id="r-net" d="M80,170 C200,40 400,200 520,60" fill="none" strokeWidth="5" strokeDasharray="2 12" strokeLinecap="round" className="stroke-t-accent" />
              {!reduce && m.status !== "DECLINED" && <circle r="10" className="fill-t-plan"><animateMotion dur="3s" repeatCount="indefinite" path="M80,170 C200,40 400,200 520,60" /></circle>}
              <circle cx="80" cy="170" r="16" className="fill-t-accent" /><circle cx="520" cy="60" r="16" className="fill-t-surface stroke-t-accent" strokeWidth="5" />
              <text x="20" y="210" textAnchor="start" className="fill-t-ink text-[15px] font-bold">{m.senderFacility}</text><text x="590" y="28" textAnchor="end" className="fill-t-ink text-[15px] font-bold">{m.receiverFacility}</text>
            </svg>
            <p className="t-display text-xl font-bold">{m.quantity} {m.unitOfMeasure} of {m.productName}</p><p className="text-t-ink-2">{m.rationale}</p>
            <ol className="mt-4 grid gap-2 sm:grid-cols-4" aria-label="Approval steps">{MATCH_STEPS.map((s, i) => { const r = !n.declined && n.stepIndex >= i; return <li key={s.status} aria-current={n.stepIndex === i ? "step" : undefined} className={`rounded-[14px] p-3 ${r ? "bg-t-accent-tint" : "bg-t-surface-2"}`}><p className="text-[12px] font-bold text-t-ink-2">Stop {i + 1}</p><p className="font-semibold">{s.label}</p></li>; })}</ol>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {m.status === "PROPOSED" && <button className={`${T_BTN_PRIMARY} min-h-12 rounded-full`} disabled={n.busy} onClick={() => n.advance("UNDER_REVIEW")}>Start review</button>}
              {m.status === "UNDER_REVIEW" && <><button className={`${T_BTN_PRIMARY} min-h-12 rounded-full`} disabled={n.busy} onClick={() => n.advance("APPROVED")}>Record both approvals</button><button className={`${T_BTN_GHOST} min-h-12 rounded-full`} disabled={n.busy} onClick={() => n.advance("DECLINED")}>Decline</button></>}
              {m.status === "APPROVED" && <button className={`${T_BTN_PRIMARY} min-h-12 rounded-full`} disabled={n.busy} onClick={() => n.advance("COMPLETED_SIMULATION")}>Simulate arrival</button>}
              {n.declined && <StateMark state="STOCKOUT" label="Declined" />}
              {m.status === "COMPLETED_SIMULATION" && <StateMark state="OK" label="Simulation complete" />}
              <Notice message={n.message} />
            </div>
          </section>
          <aside className={`${CARD} p-5`}><h2 className="t-display text-lg font-bold">Before any real trip</h2><ul className="mt-2 grid gap-2 text-[14px] text-t-ink-2">{m.limitations.map((l) => <li key={l} className="flex gap-2"><ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-t-ok" />{l}</li>)}</ul><p className="mt-3 text-[13px] text-t-ink-2">For usable surplus supplies, not ICU or surge capacity.</p></aside>
        </div>
      )}
    </div>
  );
}

/* ---------- Settings: grouped list ---------- */

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return <section><h2 className="mb-2 px-4 text-[13px] font-bold uppercase tracking-wider text-t-ink-2">{title}</h2><div className={`${CARD} p-4`}>{children}</div></section>;
}

export function RouteSettings() {
  const { facility, clock } = useStudy();
  const { profile, locations } = useSettingsData();
  const [msg, setMsg] = useState<string | null>(null);
  const p = ok(profile);
  return (
    <div className="t-anim-page mx-auto grid max-w-2xl gap-6">
      <RouteHead title="Settings" sub="This theme’s own demo session" />
      <Group title="You">{p ? <p className="font-semibold">{p.displayName} · <span className="font-normal text-t-ink-2">{p.role}</span></p> : <WorkspaceForm onCreated={(nm) => setMsg(`Workspace “${nm}” created.`)} />}{msg && <p role="status" className="mt-2 font-semibold text-t-ok-ink">{msg}</p>}<p className="mt-2 text-[13px] text-t-ink-2">A local demo profile. No account or sign-in.</p></Group>
      <Group title="Facility"><p className="font-semibold">{facility?.name}</p><p className="t-num text-t-ink-2">Demo date {clock.status === "ok" ? fmtDay(clock.data.demoToday, { weekday: true, year: true }) : "…"} (pinned)</p></Group>
      <Group title="Places"><LocationForm /><ul className="mt-3 divide-y divide-t-line">{(ok(locations) ?? []).map((l) => <li key={l.id} className="flex min-h-11 items-center gap-2"><MapPin aria-hidden className="size-4 text-t-accent" />{l.name}<span className="ml-auto text-[13px] text-t-ink-2">{l.type.replaceAll("_", " ").toLowerCase()}</span></li>)}</ul></Group>
      <Group title="Data"><BackupControls /><p className="mt-2 text-[13px] text-t-ink-2">Synthetic seed; saved only in this browser.</p></Group>
    </div>
  );
}

export function RouteNotFound() {
  const { href, pathname } = useStudy();
  return (
    <div className="t-anim-page mx-auto max-w-lg py-10 text-center">
      <Compass aria-hidden className="mx-auto size-12 text-t-accent" />
      <h1 className="t-display mt-3 text-3xl font-extrabold">You’re off the route</h1>
      <p className="t-num mt-1 text-t-ink-2">{pathname}</p>
      <ul className="mt-6 grid gap-2">{NAV_PAGES.map((p) => <li key={p.key}><Link href={href(p.key)} className={`${CARD} flex min-h-12 items-center justify-between px-4 font-semibold hover:border-t-accent`}>{p.label}<ArrowRight aria-hidden className="size-4" /></Link></li>)}</ul>
    </div>
  );
}

export { Navigation };
