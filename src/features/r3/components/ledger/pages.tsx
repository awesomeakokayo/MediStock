"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { PenLine } from "lucide-react";
import { useServiceQuery } from "@/components/service-gateway/use-service";
import type { RunwayForecast, StockState } from "@/components/service-gateway/contract";
import { addDays, byDay, daysFrom, fmtDay, HORIZON, kindOf, locationLabel, MATCH_STEPS, MOVEMENT_FILTERS, movementSign, ok, projectedState, queryMessage, useActionPreview, useEquipment, useInventory, useMovements, useNetwork, useOverview, usePlan, useProduct, useSettingsData, useStudy, useTrends, weekday } from "../shared/hooks";
import { KIND_COLOR, KIND_ICON, Notice, STATE_META, StateMark, SyntheticTag, T_BTN_GHOST, T_BTN_PRIMARY, TONE_CLASS } from "../shared/primitives";
import { BackupControls, conditionLabel, CreateProductForm, EquipmentForm, LocationForm, MaintenanceForm, statusLabel, WorkspaceForm } from "../shared/forms";
import { KIND_COPY } from "../shared/record-flow";
import { NAV_PAGES } from "../shared/theme-meta";
import { LedgerHead } from "./shell";

const RULED = "bg-[repeating-linear-gradient(to_bottom,transparent_0,transparent_31px,var(--t-grid)_31px,var(--t-grid)_32px)]";

/* ---------- Day book: calendar ledger runway + balances as of a day ---------- */

function CalendarLedger({ f, today, cursor, setCursor, ghost, reorder }: { f: RunwayForecast; today: string; cursor: number; setCursor: (n: number) => void; ghost?: { day: number; usable: number }[]; reorder?: number }) {
  const dow = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
  const cells = Array.from({ length: Math.ceil((dow + HORIZON + 1) / 7) * 7 }, (_, i) => i - dow);
  const delivery = f.nextDelivery ? daysFrom(today, f.nextDelivery.date) : -1;
  return (
    <div>
      <div className="grid grid-cols-7 border-l border-t border-t-line text-center text-[11px] uppercase tracking-[0.1em] text-t-ink-2">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="border-b border-r border-t-line py-1">{d}</div>)}
      </div>
      <div role="grid" aria-label={`Projected balance of ${f.productName} by day`} className="grid grid-cols-7 border-l border-t-line">
        {cells.map((day) => {
          const p = f.projection.find((x) => x.day === day);
          if (!p) return <div key={day} aria-hidden className="min-h-[68px] border-b border-r border-t-line bg-t-surface-2/60" />;
          const st = projectedState(p.usable, reorder, f.state);
          const g = ghost?.find((x) => x.day === day);
          const date = addDays(today, day);
          const empty = p.usable <= 0;
          return (
            <button key={day} type="button" role="gridcell" aria-selected={day === cursor} onClick={() => setCursor(day)}
              aria-label={`${fmtDay(date, { weekday: true })}: ${p.usable} ${f.unitOfMeasure}${empty ? ", none left" : ""}${day === delivery ? `, ${f.nextDelivery!.reference} arrives` : ""}${g && g.usable !== p.usable ? `, ${g.usable} after the pencilled plan` : ""}`}
              className={`relative min-h-[68px] border-b border-r border-t-line p-1.5 text-left transition-colors duration-[var(--t-dur-2)] hover:bg-t-surface-2 aria-selected:bg-t-accent-tint ${empty ? "bg-[linear-gradient(to_top_right,transparent_calc(50%-1px),var(--t-crit)_50%,transparent_calc(50%+1px))]" : ""}`}>
              <span className="t-num flex items-center justify-between text-[11px] text-t-ink-2"><span>{date.slice(8)}</span>{day === 0 && <span className="hidden font-semibold uppercase text-t-accent sm:inline">Today</span>}</span>
              <span className={`t-num block text-[17px] font-semibold leading-tight ${empty ? "text-t-crit-ink" : st === "LOW" ? "text-t-warn-ink" : ""}`}>{empty ? "nil" : p.usable}</span>
              {g && g.usable !== p.usable && <span key={g.usable} className="t-anim-ink t-num block text-[12px] italic text-t-plan">→ {g.usable <= 0 ? "nil" : g.usable}</span>}
              {day === delivery && <span className="block truncate text-[10px] font-semibold text-t-receive">+{f.nextDelivery!.quantity} {f.nextDelivery!.reference}</span>}
              {day === cursor && <span aria-hidden className="absolute inset-0 ring-2 ring-inset ring-t-accent" />}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[12px] italic text-t-ink-2">Struck-through days have no usable stock left. Pencilled figures (→) show the balance if the noted plan goes ahead. End-of-day planning estimates.</p>
    </div>
  );
}

export function LedgerOverview() {
  const { today, href } = useStudy();
  const { ranked, attention, runways } = useOverview();
  const { all } = useInventory({});
  const reorder = useMemo(() => Object.fromEntries((ok(all) ?? []).map((r) => [r.productId, r.reorderPoint])), [all]);
  const [selId, setSelId] = useState<string | null>(null);
  const [cursor, setCursor] = useState(0);
  const sel = ranked.find((f) => f.productId === selId) ?? ranked[0] ?? null;
  const plan = usePlan(sel?.productId ?? null);
  const pv = ok(useActionPreview(plan.action, sel?.unitOfMeasure ?? ""));
  if (!today) return <p className="italic text-t-ink-2">Opening the book…</p>;
  if (runways.status !== "ok") return <p className="italic text-t-ink-2">{queryMessage(runways)}</p>;
  return (
    <div className="t-anim-page">
      <LedgerHead kicker={`Day book · ${fmtDay(today, { weekday: true, year: true })}`} title="What the next three weeks hold">
        <label className="text-sm">Item <select value={sel?.productId ?? ""} onChange={(e) => { setSelId(e.target.value); plan.setActionId(null); }} className="ml-1 border-b border-t-line-strong bg-transparent py-1 font-semibold">{ranked.map((f) => <option key={f.productId} value={f.productId}>{f.productName}</option>)}</select></label>
      </LedgerHead>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <section aria-label="Calendar ledger" className="min-w-0">
          {sel && <>
            <div className="mb-3 flex flex-wrap items-baseline gap-x-3"><h2 className="t-display text-2xl font-semibold">{sel.productName}</h2><StateMark state={sel.state} variant="tag" /><span className="text-sm text-t-ink-2">{sel.usableQuantity} {sel.unitOfMeasure} usable · {sel.averageDailyConsumption ?? "–"} a day</span></div>
            <CalendarLedger f={sel} today={today} cursor={cursor} setCursor={setCursor} ghost={pv?.projectionAfter} reorder={reorder[sel.productId]} />
            <div className="mt-5 border-t border-t-line pt-3">
              <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-t-ink-2">Pencil in a plan</h3>
              <ul className="grid gap-2">
                {plan.list.map((a) => { const Icon = KIND_ICON[a.kind]; const on = plan.actionId === a.id; return (
                  <li key={a.id}><button type="button" aria-pressed={on} onClick={() => plan.setActionId(on ? null : a.id)} className="flex w-full items-start gap-2 border-l-2 border-transparent py-1.5 pl-3 text-left hover:border-t-line-strong aria-pressed:border-t-plan aria-pressed:bg-t-surface">
                    <Icon aria-hidden className={`mt-0.5 size-4 ${KIND_COLOR[a.kind]}`} /><span><span className={`font-semibold ${on ? "italic text-t-plan" : ""}`}>{a.title}</span><span className="block text-sm text-t-ink-2">{a.summary}</span></span>
                  </button></li>
                ); })}
                {plan.list.length === 0 && <li className="text-sm italic text-t-ink-2">No plan suggested for this item.</li>}
              </ul>
              {plan.action && pv && <p className="t-anim-ink mt-2 text-sm italic text-t-plan">{pv.runsOutOnBefore === pv.runsOutOnAfter ? "The empty days stay as they are: this changes where the stock is, not how much there is." : `The struck days ${pv.runsOutOnAfter ? `start ${fmtDay(pv.runsOutOnAfter, { weekday: true })}` : "disappear from the calendar"}.`} {plan.action.caveat}</p>}
              {plan.action && <button type="button" onClick={() => plan.record()} className={`${T_BTN_PRIMARY} mt-3`}><PenLine aria-hidden className="size-4" />Write this entry</button>}
            </div>
          </>}
        </section>
        <aside className="grid content-start gap-6">
          <section aria-labelledby="l-asof" className={`border border-t-line bg-t-surface p-4 ${RULED}`}>
            <h2 id="l-asof" className="t-display text-xl font-semibold">Balances as of <span className="t-num">{fmtDay(addDays(today, cursor), { weekday: true })}</span></h2>
            <p className="mb-2 text-[12px] italic text-t-ink-2">Choose a day in the calendar to read every item’s projected balance on that day.</p>
            <ul>
              {ranked.map((f) => { const v = f.projection[cursor]?.usable ?? 0; const st = projectedState(v, reorder[f.productId], f.state); return (
                <li key={f.productId} className="flex h-8 items-baseline gap-2">
                  <button type="button" onClick={() => setSelId(f.productId)} className={`min-h-8 truncate text-left hover:text-t-accent ${f.productId === sel?.productId ? "font-semibold" : ""}`}>{f.productName}</button>
                  <span aria-hidden className="min-w-3 flex-1 border-b border-dotted border-t-line-strong" />
                  {st !== "OK" && <StateMark state={st} variant="text" />}
                  <span key={`${f.productId}-${v}`} className={`t-anim-ink t-num w-12 text-right font-semibold ${v <= 0 ? "text-t-crit-ink" : ""}`}>{v <= 0 ? "nil" : v}</span>
                </li>
              ); })}
            </ul>
          </section>
          <section aria-labelledby="l-notes">
            <h2 id="l-notes" className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-t-ink-2">Margin notes</h2>
            <ul className="grid gap-3">
              {(ok(attention) ?? []).map((a) => <li key={a.id} className={`border-l-[3px] ${TONE_CLASS[STATE_META[a.state].tone].border} pl-3`}><StateMark state={a.state} variant="text" /><p className="font-semibold">{a.title}</p><p className="text-sm text-t-ink-2">{a.detail}</p><Link href={href("product", a.productId)} className="text-sm font-semibold text-t-accent underline-offset-4 hover:underline">Turn to the stock card</Link></li>)}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}

/* ---------- Stock card: where it went (ruled table) ---------- */

export function LedgerProduct() {
  const { productId } = useParams<{ productId: string }>();
  const { href, facilityId } = useStudy();
  const [windowDays, setWindowDays] = useState(28);
  const { detail, flows, history, moves } = useProduct(productId, windowDays);
  const plan = usePlan(productId);
  const d = ok(detail), fl = ok(flows);
  const pv = ok(useActionPreview(plan.action, d?.product.unitOfMeasure ?? ""));
  const [row, setRow] = useState<string | null>(null);
  const days = ok(history)?.days ?? [];
  const evidence = useServiceQuery("inventory.listMovements", facilityId && row ? [facilityId, { productId, locationId: row, limit: 8 }] : null, "Choose a room.");
  if (detail.status === "ok" && !d) return <div><LedgerHead kicker="Missing page" title={`No stock card for “${productId}”`} /><Link href={href("inventory")} className="text-t-accent">Back to the index</Link></div>;
  if (!d) return <p className="italic text-t-ink-2">{queryMessage(detail, "Turning to the stock card…")}</p>;
  const unit = d.product.unitOfMeasure;
  const sel = fl?.locations.find((l) => l.locationId === row) ?? null;
  return (
    <div className="t-anim-page">
      <LedgerHead kicker={`Stock card · ${d.product.localCode} · ${d.product.category}`} title={d.product.name}>
        <StateMark state={d.state} variant="tag" />
      </LedgerHead>
      <dl className="mb-6 grid grid-cols-2 border-y-2 border-double border-t-line-strong sm:grid-cols-4">
        {[["Usable now", `${d.usableQuantity} ${unit}`], [`Received · ${d.flow.windowDays}d`, d.flow.received], [`Issued · ${d.flow.windowDays}d`, d.flow.issued], [`Used · ${d.flow.windowDays}d`, d.flow.consumed]].map(([k, v]) => <div key={String(k)} className="border-r border-t-line p-3 last:border-0"><dt className="text-[11px] uppercase tracking-[0.1em] text-t-ink-2">{k}</dt><dd className="t-num text-2xl font-semibold">{v}</dd></div>)}
      </dl>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section aria-labelledby="l-where" className="min-w-0">
          <div className="mb-2 flex flex-wrap items-baseline gap-3"><h2 id="l-where" className="t-display text-2xl font-semibold">Where it went</h2>
            <div role="group" aria-label="Window" className="ml-auto flex gap-3 text-sm">{[7, 28].map((w) => <button key={w} type="button" aria-pressed={windowDays === w} onClick={() => setWindowDays(w)} className="min-h-9 px-1.5 text-t-ink-2 underline-offset-4 aria-pressed:font-semibold aria-pressed:text-t-ink aria-pressed:underline">Last {w} days</button>)}</div></div>
          {!fl ? <p className="italic text-t-ink-2">{queryMessage(flows)}</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] border-y-2 border-double border-t-line-strong text-left text-sm">
                <thead className="text-[11px] uppercase tracking-[0.1em] text-t-ink-2"><tr className="border-b border-t-line"><th className="py-2 pr-2">Room</th><th className="py-2 pr-2 text-right">Received</th><th className="py-2 pr-2 text-right">Moved in</th><th className="py-2 pr-2 text-right">Used</th><th className="py-2 pr-2 text-right">On hand</th><th className="py-2 text-right">Days left</th></tr></thead>
                <tbody>
                  {fl.locations.map((l) => { const c = pv?.locations.find((x) => x.locationId === l.locationId); const on = row === l.locationId; return (
                    <tr key={l.locationId} aria-selected={on} onClick={() => setRow(on ? null : l.locationId)} className="group cursor-pointer border-b border-t-line hover:bg-t-surface aria-selected:bg-t-accent-tint">
                      <th scope="row" className="py-2 pr-2 font-semibold"><button type="button" aria-pressed={on} onClick={(e) => { e.stopPropagation(); setRow(on ? null : l.locationId); }} className="relative inline-flex min-h-8 items-center text-left">{l.locationName}<span aria-hidden className={`absolute -bottom-0.5 left-0 h-[2px] w-full origin-left bg-t-accent transition-transform duration-[var(--t-dur-3)] ${on ? "scale-x-100" : "scale-x-0"}`} /></button>{l.state !== "OK" && <StateMark state={l.state} variant="text" className="ml-2" />}</th>
                      <td className="t-num py-2 pr-2 text-right">{l.locationType === "CENTRAL_STORE" ? fl.receivedIntoStore : ""}</td>
                      <td className="t-num py-2 pr-2 text-right">{l.locationType === "CENTRAL_STORE" ? "" : l.movedIn}</td>
                      <td className="t-num py-2 pr-2 text-right">{l.used || ""}</td>
                      <td className="t-num py-2 pr-2 text-right font-semibold">{c ? <><span className="font-normal text-t-ink-2 line-through">{c.usableBefore}</span> <span key={c.usableAfter} className="t-anim-ink italic text-t-plan">{c.usableAfter}</span></> : l.usable}</td>
                      <td className="t-num py-2 text-right">{l.dailyUse ? Math.floor(l.usable / l.dailyUse) : "—"}</td>
                    </tr>
                  ); })}
                  <tr className="border-t-2 border-t-line-strong font-semibold"><th scope="row" className="py-2 pr-2">Facility</th><td className="t-num py-2 pr-2 text-right">{fl.receivedIntoStore}</td><td className="t-num py-2 pr-2 text-right">{fl.locations.reduce((s, l) => s + l.movedIn, 0)}</td><td className="t-num py-2 pr-2 text-right">{fl.locations.reduce((s, l) => s + l.used, 0)}</td><td className="t-num py-2 pr-2 text-right">{fl.facilityUsable}</td><td /></tr>
                </tbody>
              </table>
              <p className="mt-1 text-[12px] italic text-t-ink-2">Facility row totals the figures shown above; balances come from the stock service. Received, moved and used are kept separate.</p>
            </div>
          )}
          <section className="mt-6" aria-labelledby="l-card">
            <h2 id="l-card" className="t-display mb-2 text-2xl font-semibold">Stock card</h2>
            <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm">
              <thead className="text-[11px] uppercase tracking-[0.1em] text-t-ink-2"><tr className="border-b-2 border-double border-t-line-strong"><th className="py-1.5 pr-2">Date</th><th className="py-1.5 pr-2">Particulars</th><th className="py-1.5 pr-2 text-right">In</th><th className="py-1.5 pr-2 text-right">Out</th><th className="py-1.5 text-right">Facility, end of day</th></tr></thead>
              <tbody>{(ok(moves) ?? []).slice(0, 16).map((m) => { const K = kindOf(m.type); const sign = movementSign(m); const bal = days.find((x) => x.date === m.occurredAt.slice(0, 10))?.total; return (
                <tr key={m.id} className="border-b border-t-line"><td className="t-num py-1.5 pr-2">{fmtDay(m.occurredAt)}</td><td className="py-1.5 pr-2">{KIND_COPY[K].past} · {m.locationName}{m.counterpartLocationName ? ` → ${m.counterpartLocationName}` : ""} <span className="text-t-ink-3">· {m.createdByLabel}</span></td><td className="t-num py-1.5 pr-2 text-right">{sign > 0 ? m.quantity : ""}</td><td className="t-num py-1.5 pr-2 text-right">{sign < 0 ? m.quantity : ""}</td><td className="t-num py-1.5 text-right text-t-ink-2">{bal ?? "—"}</td></tr>
              ); })}</tbody>
            </table></div>
          </section>
        </section>
        <aside className="grid content-start gap-6">
          <section aria-live="polite" className="min-h-40 border-l-2 border-t-line-strong pl-4">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-t-ink-2">Marginal note</h2>
            {sel ? (
              <div key={sel.locationId} className="t-anim-left">
                <p className="t-display text-xl font-semibold">{sel.locationName}</p>
                <p className="text-sm text-t-ink-2">{sel.usable} {unit} on hand{sel.dailyUse ? `, using about ${sel.dailyUse} a day` : ""}.{sel.note ? ` ${sel.note}.` : ""}</p>
                <ul className="mt-2 grid gap-1 text-sm">{(ok(evidence) ?? []).map((m) => { const K = kindOf(m.type); return <li key={m.id} className="flex gap-2"><span className="t-num w-12 text-t-ink-2">{fmtDay(m.occurredAt)}</span><span className="flex-1">{KIND_COPY[K].past}{m.counterpartLocationName ? ` · ${m.counterpartLocationName}` : ""}</span><span className="t-num">{movementSign(m) > 0 ? "+" : "−"}{m.quantity}</span></li>; })}</ul>
              </div>
            ) : <p className="text-sm italic text-t-ink-2">Choose a room in the table to note its records here.</p>}
          </section>
          <section>
            <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-t-ink-2">Pencil in</h2>
            <ul className="grid gap-2">{plan.list.map((a) => <li key={a.id}><button type="button" aria-pressed={plan.actionId === a.id} onClick={() => { plan.setActionId(plan.actionId === a.id ? null : a.id); setRow(a.prefill.destinationId ?? a.prefill.locationId ?? null); }} className="w-full border-l-2 border-transparent py-1 pl-3 text-left text-sm hover:border-t-line-strong aria-pressed:border-t-plan aria-pressed:italic aria-pressed:text-t-plan"><strong>{a.title}</strong><span className="block not-italic text-t-ink-2">{a.caveat}</span></button></li>)}</ul>
            {plan.list.length === 0 && <p className="text-sm italic text-t-ink-2">No plan suggested.</p>}
            {plan.action && <button type="button" onClick={() => plan.record()} className={`${T_BTN_PRIMARY} mt-3`}>Write this entry</button>}
          </section>
          <section>
            <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-t-ink-2">Batches, first to expire first</h2>
            <ul className="grid gap-1 text-sm">{d.batches.map((b) => <li key={b.batchId} className="flex items-baseline gap-2"><span className="t-num">{b.batchNumber ?? b.batchId}</span><span aria-hidden className="flex-1 border-b border-dotted border-t-line-strong" /><span className="t-num">{b.usableQuantity}</span>{b.state !== "OK" && <StateMark state={b.state} variant="text" />}</li>)}{d.batches.length === 0 && <li className="italic text-t-ink-2">Not batch tracked.</li>}</ul>
          </section>
        </aside>
      </div>
    </div>
  );
}

/* ---------- Index ---------- */

export function LedgerInventory() {
  const { href } = useStudy();
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [states, setStates] = useState<StockState[]>([]);
  const { stock } = useInventory({ search: q, states });
  const rows = [...(ok(stock) ?? [])].sort((a, b) => a.name.localeCompare(b.name));
  const groups = rows.reduce<Record<string, typeof rows>>((acc, r) => { const k = r.name[0].toUpperCase(); (acc[k] ??= []).push(r); return acc; }, {});
  return (
    <div className="t-anim-page">
      <LedgerHead kicker="Index of items" title="Every item in the book">
        <label className="border-b border-t-line-strong"><span className="sr-only">Filter the index</span><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter…" className="min-h-10 w-40 bg-transparent text-sm outline-none" /></label>
        <select aria-label="State" value={states.join(",")} onChange={(e) => setStates(e.target.value ? (e.target.value.split(",") as StockState[]) : [])} className="min-h-10 border-b border-t-line-strong bg-transparent text-sm"><option value="">All states</option><option value="LOW,STOCKOUT">Low or out</option><option value="EXPIRING,EXPIRED">Expiry</option><option value="OK">In stock</option></select>
        <button type="button" className={T_BTN_GHOST} onClick={() => setAdding((v) => !v)}>Add an item</button>
      </LedgerHead>
      {adding && <div className="t-anim-fade mb-6 border border-t-line bg-t-surface p-4"><CreateProductForm onDone={() => setAdding(false)} /></div>}
      {stock.status !== "ok" ? <p className="italic text-t-ink-2">{queryMessage(stock)}</p> : (
        <div className="columns-1 gap-10 md:columns-2">
          {Object.entries(groups).map(([letter, list]) => (
            <section key={letter} className="mb-5 break-inside-avoid">
              <h2 className="t-display border-b border-t-line-strong text-2xl font-semibold text-t-accent">{letter}</h2>
              <ul>{list.map((r) => <li key={r.productId}><Link href={href("product", r.productId)} className="grid grid-cols-[minmax(0,auto)_1fr_auto] items-baseline gap-2 py-1.5 hover:text-t-accent"><span className="truncate">{r.name}</span><span aria-hidden className="border-b border-dotted border-t-line-strong" /><span className="t-num font-semibold">{r.usableQuantity} <span className="font-normal text-t-ink-2">{r.unitOfMeasure}</span></span>
                <span className="col-span-3 flex flex-wrap gap-x-3 text-[12px] text-t-ink-2"><span className="t-num">{r.localCode}</span><span>{r.daysOfCover === null ? "no history" : `${r.daysOfCover} days’ cover`}</span>{r.state !== "OK" && <StateMark state={r.state} variant="text" />}</span></Link></li>)}</ul>
            </section>
          ))}
          {rows.length === 0 && <p className="italic text-t-ink-2">Nothing in the index matches.</p>}
        </div>
      )}
    </div>
  );
}

/* ---------- Journal ---------- */

export function LedgerMovements() {
  const [f, setF] = useState("all");
  const rows = useMovements(f);
  const groups = byDay(ok(rows) ?? []);
  return (
    <div className="t-anim-page">
      <LedgerHead kicker="Journal" title="Entries, day by day">
        <div role="group" aria-label="Kind of entry" className="flex flex-wrap gap-x-3 text-sm">{MOVEMENT_FILTERS.map((m) => <button key={m.key} type="button" aria-pressed={f === m.key} onClick={() => setF(m.key)} className="min-h-9 px-1.5 text-t-ink-2 underline-offset-4 aria-pressed:font-semibold aria-pressed:text-t-ink aria-pressed:underline">{m.label}</button>)}</div>
      </LedgerHead>
      {rows.status !== "ok" ? <p className="italic text-t-ink-2">{queryMessage(rows)}</p> : groups.length === 0 ? <p className="italic text-t-ink-2">No entries of this kind.</p> : (
        <div className="grid gap-6">
          {groups.map(([day, list]) => (
            <section key={day} className="t-anim-fade grid gap-2 sm:grid-cols-[8rem_minmax(0,1fr)]">
              <h2 className="t-display text-lg font-semibold sm:text-right">{weekday(day)} <span className="t-num">{fmtDay(day)}</span></h2>
              <ul className="border-y border-t-line-strong">{list.map((m) => { const K = kindOf(m.type); const Icon = KIND_ICON[K]; return (
                <li key={m.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-2 border-b border-t-line py-1.5 text-sm last:border-0"><Icon aria-hidden className={`size-3.5 self-center ${KIND_COLOR[K]}`} /><span className="truncate">{KIND_COPY[K].past} {m.productName} · {m.locationName}{m.counterpartLocationName ? ` → ${m.counterpartLocationName}` : ""} <span className="text-t-ink-3">{m.createdByLabel}</span></span><span className="t-num font-semibold">{movementSign(m) > 0 ? "+" : "−"}{m.quantity}</span></li>
              ); })}</ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- Asset register ---------- */

export function LedgerEquipment() {
  const { today } = useStudy();
  const eq = useEquipment();
  const [adding, setAdding] = useState(false);
  const [maint, setMaint] = useState<string | null>(null);
  const assets = ok(eq.assets) ?? [];
  const locs = ok(eq.locations) ?? [];
  return (
    <div className="t-anim-page">
      <LedgerHead kicker="Asset register" title="Equipment, kept apart from stock"><button type="button" className={T_BTN_PRIMARY} onClick={() => setAdding((v) => !v)}>Register an asset</button></LedgerHead>
      {adding && today && <div className="t-anim-fade mb-6 border border-t-line bg-t-surface p-4"><EquipmentForm today={today} onDone={() => setAdding(false)} /></div>}
      <Notice message={eq.message} />
      {eq.assets.status === "ok" && assets.length === 0 ? (
        <div className={`border border-t-line bg-t-surface p-6 ${RULED}`}><p className="t-display text-xl">The register is empty in this session.</p><p className="mt-1 text-sm text-t-ink-2">Register an asset, or add three labelled synthetic assets to see how the register reads.</p><button type="button" className={`${T_BTN_GHOST} mt-3`} onClick={() => today && eq.addSamples(today)}>Add 3 synthetic demo assets</button></div>
      ) : (
        <div className="overflow-x-auto"><table className="w-full min-w-[720px] border-y-2 border-double border-t-line-strong text-left text-sm">
          <thead className="text-[11px] uppercase tracking-[0.1em] text-t-ink-2"><tr className="border-b border-t-line"><th className="py-2 pr-2">Tag</th><th className="py-2 pr-2">Asset</th><th className="py-2 pr-2">Kept at</th><th className="py-2 pr-2">Condition</th><th className="py-2 pr-2">Status</th><th className="py-2 pr-2">Service due</th><th className="py-2" /></tr></thead>
          <tbody>{assets.map((a) => (
            <tr key={a.id} className="border-b border-t-line align-top"><td className="t-num py-2 pr-2">{a.assetTag}</td><td className="py-2 pr-2 font-semibold">{a.name}</td><td className="py-2 pr-2">{locationLabel(a.locationId, locs)}</td><td className="py-2 pr-2"><StateMark state={a.condition === "GOOD" ? "OK" : a.condition === "NEEDS_REPAIR" ? "LOW" : "STOCKOUT"} label={conditionLabel(a.condition)} variant="text" /></td><td className="py-2 pr-2">{statusLabel(a.status)}</td><td className={`t-num py-2 pr-2 ${a.maintenanceDueAt && today && a.maintenanceDueAt < today ? "font-semibold text-t-crit-ink" : ""}`}>{a.maintenanceDueAt ? fmtDay(a.maintenanceDueAt, { year: true }) : "—"}</td><td className="py-2"><button type="button" className="text-sm font-semibold text-t-accent underline-offset-4 hover:underline" onClick={() => setMaint(maint === a.id ? null : a.id)}>Log service</button></td></tr>
          ))}</tbody>
        </table></div>
      )}
      {maint && today && <div className="t-anim-fade mt-4 border border-t-line bg-t-surface p-4"><MaintenanceForm assetId={maint} today={today} onDone={(s) => { setMaint(null); if (s) eq.setMessage({ tone: "ok", text: "Service entered in the register." }); }} /></div>}
      <h2 className="t-display mt-8 text-xl font-semibold">Register history</h2>
      <ul className="mt-2 grid gap-1 text-sm">{(ok(eq.events) ?? []).slice(0, 10).map((e) => <li key={e.id} className="flex gap-3"><span className="t-num w-24 text-t-ink-2">{e.occurredAt.slice(0, 10)}</span><span>{e.summary}</span></li>)}</ul>
    </div>
  );
}

/* ---------- Returns (analytics) ---------- */

export function LedgerAnalytics() {
  const { all, locations } = useInventory({});
  const products = ok(all) ?? [];
  const ids = useMemo(() => products.map((p) => p.productId), [products]);
  const trends = useTrends(ids);
  const locs = (ok(locations) ?? []).filter((l) => l.type !== "CENTRAL_STORE");
  const [loc, setLoc] = useState("");
  const weeks = trends ? trends[ids[0]]?.weeks.map((w) => w.label) ?? [] : [];
  return (
    <div className="t-anim-page">
      <LedgerHead kicker="Weekly returns" title="Recorded use, week by week">
        <div role="group" aria-label="Room" className="flex flex-wrap gap-x-3 text-sm"><button type="button" aria-pressed={!loc} onClick={() => setLoc("")} className="min-h-9 px-1.5 text-t-ink-2 underline-offset-4 aria-pressed:font-semibold aria-pressed:text-t-ink aria-pressed:underline">All rooms</button>{locs.map((l) => <button key={l.id} type="button" aria-pressed={loc === l.id} onClick={() => setLoc(l.id)} className="min-h-9 px-1.5 text-t-ink-2 underline-offset-4 aria-pressed:font-semibold aria-pressed:text-t-ink aria-pressed:underline">{l.name}</button>)}</div>
      </LedgerHead>
      {!trends ? <p className="italic text-t-ink-2">Adding up the returns…</p> : (
        <div className="overflow-x-auto"><table className="w-full min-w-[700px] border-y-2 border-double border-t-line-strong text-left text-sm">
          <thead className="text-[11px] uppercase tracking-[0.1em] text-t-ink-2"><tr className="border-b border-t-line"><th className="py-2 pr-2">Item</th>{weeks.map((w) => <th key={w} className="py-2 pr-2 text-right">{w}</th>)}<th className="py-2 pr-2">Trend</th><th className="py-2 text-right">Change</th></tr></thead>
          <tbody>{products.map((p) => {
            const vals = (trends[p.productId]?.weeks ?? []).map((w) => (loc ? w.byLocation[loc] ?? w.byLocation[locationLabel(loc, locs)] ?? 0 : w.used));
            const peak = Math.max(1, ...vals);
            const change = vals[0] ? Math.round(((vals[vals.length - 1] - vals[0]) / vals[0]) * 100) : 0;
            return (
              <tr key={p.productId} className="border-b border-t-line">
                <th scope="row" className="py-2 pr-2 font-semibold">{p.name}<span className="block text-[11px] font-normal text-t-ink-2">{p.unitOfMeasure}</span></th>
                {vals.map((v, i) => <td key={i} className="t-num py-2 pr-2 text-right"><span key={`${loc}-${v}`} className="t-anim-ink inline-block">{v}</span></td>)}
                <td className="py-2 pr-2"><span className="flex h-6 items-end gap-1" aria-hidden>{vals.map((v, i) => <span key={i} className="w-2.5 bg-t-ink/70 transition-[height] duration-[var(--t-dur-3)]" style={{ height: `${Math.max(2, (v / peak) * 24)}px` }} />)}</span></td>
                <td className={`t-num py-2 text-right font-semibold ${change > 25 ? "text-t-crit-ink" : change < 0 ? "text-t-ok-ink" : ""}`}>{change > 0 ? "+" : ""}{change}%</td>
              </tr>
            );
          })}</tbody>
        </table></div>
      )}
      <p className="mt-3 text-[12px] italic text-t-ink-2">Use counts only explicit consumption entries; issues to a room are not use. All returns are synthetic demo data.</p>
    </div>
  );
}

/* ---------- Notes (recommendations) ---------- */

export function LedgerRecommendations() {
  const { href } = useStudy();
  const { attention, ranked } = useOverview();
  return (
    <div className="t-anim-page">
      <LedgerHead kicker="Notes for the week" title="What the book suggests"><StateMark state="ESTIMATE" label="Rule-based estimates" variant="tag" /></LedgerHead>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <ol className="grid gap-5">
          {(ok(attention) ?? []).map((a, i) => (
            <li key={a.id} className="t-anim-fade grid grid-cols-[2.5rem_minmax(0,1fr)] gap-2" style={{ animationDelay: `${i * 80}ms` }}>
              <span className="t-display text-3xl font-semibold text-t-accent">{i + 1}.</span>
              <div><StateMark state={a.state} variant="text" /><h2 className="t-display text-xl font-semibold">{a.title}</h2><p className="text-t-ink-2">{a.detail}</p><Link href={href("product", a.productId)} className="text-sm font-semibold text-t-accent underline-offset-4 hover:underline">Turn to the stock card →</Link></div>
            </li>
          ))}
        </ol>
        <aside className={`border border-t-line bg-t-surface p-4 ${RULED}`}>
          <h2 className="t-display text-lg font-semibold">Days of cover</h2>
          <ul>{ranked.map((f) => <li key={f.productId} className="flex h-8 items-baseline gap-2"><span className="truncate">{f.productName}</span><span aria-hidden className="flex-1 border-b border-dotted border-t-line-strong" /><span className="t-num font-semibold">{f.daysOfCover ?? "—"}</span></li>)}</ul>
          <h2 className="t-display mt-5 text-lg font-semibold">The AI chapters to come</h2>
          <p className="text-sm text-t-ink-2">Now: a reliable ledger and rule-based forecasts. Later: tested demand forecasts, a server-side assistant that cites entries, and network matching with human approval. No external AI service is connected and no model key is in the browser.</p>
        </aside>
      </div>
    </div>
  );
}

/* ---------- Letters (network) ---------- */

export function LedgerNetwork() {
  const n = useNetwork();
  const m = n.match;
  return (
    <div className="t-anim-page">
      <LedgerHead kicker="Correspondence · simulated" title="A letter about surplus gloves"><StateMark state="SIMULATED" variant="tag" /></LedgerHead>
      {!m ? <p className="italic text-t-ink-2">{queryMessage(n.matches)}</p> : (
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
          <article className={`border border-t-line bg-t-surface p-6 sm:p-8 ${RULED}`}>
            <p className="text-sm text-t-ink-2">From {m.senderFacility} to {m.receiverFacility}</p>
            <p className="t-display mt-4 text-xl leading-relaxed">We hold <strong className="t-num">{m.senderUsableQuantity}</strong> {m.unitOfMeasure} of {m.productName} ({m.productCode}), <strong className="t-num">{m.senderSurplusQuantity}</strong> above our reserve. You asked for <strong className="t-num">{m.receiverRequestedQuantity}</strong>. We propose <strong className="t-num">{m.quantity}</strong>.</p>
            <p className="mt-4 text-t-ink-2">{m.rationale}</p>
            <ol className="mt-6 grid gap-3 sm:grid-cols-4">{MATCH_STEPS.map((s, i) => { const reached = !n.declined && n.stepIndex >= i; return <li key={s.status} aria-current={n.stepIndex === i ? "step" : undefined} className="text-sm"><span className={`t-display block text-lg ${reached ? "text-t-ok-ink" : "text-t-ink-3"}`}>{reached ? "Signed" : "Unsigned"}</span><span className="font-semibold">{s.label}</span></li>; })}</ol>
            <div className="mt-6 flex flex-wrap items-center gap-2">
              {m.status === "PROPOSED" && <button className={T_BTN_PRIMARY} disabled={n.busy} onClick={() => n.advance("UNDER_REVIEW")}>Begin the review</button>}
              {m.status === "UNDER_REVIEW" && <><button className={T_BTN_PRIMARY} disabled={n.busy} onClick={() => n.advance("APPROVED")}>Sign for both sides</button><button className={T_BTN_GHOST} disabled={n.busy} onClick={() => n.advance("DECLINED")}>Decline</button></>}
              {m.status === "APPROVED" && <button className={T_BTN_PRIMARY} disabled={n.busy} onClick={() => n.advance("COMPLETED_SIMULATION")}>Simulate the receipt</button>}
              {n.declined && <StateMark state="STOCKOUT" label="Declined" variant="tag" />}
              {m.status === "COMPLETED_SIMULATION" && <span className="t-anim-pop rotate-[-3deg] border-2 border-t-ok px-3 py-1 text-sm font-bold uppercase tracking-[0.2em] text-t-ok-ink">Simulation closed</span>}
              <Notice message={n.message} />
            </div>
          </article>
          <aside><h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-t-ink-2">Postscript: limits</h2><ul className="mt-2 grid gap-2 text-sm text-t-ink-2">{m.limitations.map((l) => <li key={l}>— {l}</li>)}</ul><p className="mt-3 text-sm italic text-t-ink-2">Surplus-to-shortage sharing of usable supplies; not a surge or ICU capacity tool.</p></aside>
        </div>
      )}
    </div>
  );
}

/* ---------- Front matter (settings) ---------- */

export function LedgerSettings() {
  const { facility, clock } = useStudy();
  const { profile, locations } = useSettingsData();
  const [msg, setMsg] = useState<string | null>(null);
  const p = ok(profile);
  return (
    <div className="t-anim-page mx-auto max-w-3xl">
      <LedgerHead kicker="Front matter" title="About this volume" />
      <div className="grid gap-8">
        <section><h2 className="t-display text-xl font-semibold">Keeper of the book</h2><p className="mb-3 text-sm text-t-ink-2">A local demo identity. Not an account and not a security boundary.</p>{p ? <p><strong>{p.displayName}</strong>, {p.role}</p> : <WorkspaceForm onCreated={(n) => setMsg(`New volume “${n}” opened in this session.`)} />}{msg && <p role="status" className="mt-2 font-semibold text-t-ok-ink">{msg}</p>}</section>
        <section><h2 className="t-display text-xl font-semibold">Volume</h2><p className="text-sm">{facility?.name} · dated <span className="t-num">{clock.status === "ok" ? fmtDay(clock.data.demoToday, { weekday: true, year: true }) : "…"}</span> (pinned demo date)</p></section>
        <section><h2 className="t-display mb-2 text-xl font-semibold">Rooms in this volume</h2><LocationForm /><ul className="mt-3 columns-2">{(ok(locations) ?? []).map((l) => <li key={l.id} className="text-sm">{l.name} <span className="text-t-ink-3">· {l.type.replaceAll("_", " ").toLowerCase()}</span></li>)}</ul></section>
        <section><h2 className="t-display mb-2 text-xl font-semibold">Copies and a clean page</h2><p className="mb-3 text-sm text-t-ink-2">This theme keeps its own browser-only session. Export a copy, import one, or reset to the synthetic starting data.</p><BackupControls /></section>
        <section><h2 className="t-display text-xl font-semibold">Provenance</h2><p className="text-sm text-t-ink-2">The Northgate scenario and the challenge dataset are synthetic. Entries stay in this browser. No backend, no sign-in, no sync.</p><SyntheticTag className="mt-2" /></section>
      </div>
    </div>
  );
}

export function LedgerNotFound() {
  const { href, pathname } = useStudy();
  return (
    <div className="t-anim-page mx-auto max-w-xl py-10 text-center">
      <p className="t-num text-t-ink-3">Page {pathname.split("/").pop()}</p>
      <h1 className="t-display mt-2 text-4xl font-semibold">This page is missing from the book</h1>
      <p className="mt-3 text-t-ink-2">It may have been torn out or never written. Turn to a section instead:</p>
      <ul className="mx-auto mt-4 max-w-sm text-left">{NAV_PAGES.map((p, i) => <li key={p.key}><Link href={href(p.key)} className="flex h-9 items-baseline gap-2 hover:text-t-accent"><span>{p.label}</span><span aria-hidden className="flex-1 border-b border-dotted border-t-line-strong" /><span className="t-num text-t-ink-2">{i + 1}</span></Link></li>)}</ul>
    </div>
  );
}

export { TONE_CLASS };
