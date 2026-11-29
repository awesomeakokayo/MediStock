"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowRight, CalendarClock, ChevronLeft, ChevronRight, MapPin, PackageCheck, Truck } from "lucide-react";
import { useServiceQuery } from "@/components/service-gateway/use-service";
import type { LocationFlows, MovementPreview, RunwayForecast, SuggestedAction } from "@/components/service-gateway/contract";
import { addDays, fmtDay, HORIZON, kindOf, movementSign, ok, projectedState, queryMessage, useActionPreview, useInventory, useOverview, usePlan, useProduct, useStudy } from "../shared/hooks";
import { KIND_COLOR, KIND_ICON, STATE_META, StateMark, T_BTN_GHOST, T_BTN_PRIMARY, TONE_CLASS, useHotkey } from "../shared/primitives";
import { KIND_COPY } from "../shared/record-flow";
import { TriagePageHead } from "./shell";

/* ---------- Countdown strip: one tick per day ---------- */

function tickTone(usable: number, reorder?: number) {
  if (usable <= 0) return "crit" as const;
  if (reorder !== undefined && usable < reorder) return "warn" as const;
  return "ok" as const;
}

export function CountdownStrip({ f, cursor, reorder, ghost, size = "row", today }: { f: RunwayForecast; cursor: number; reorder?: number; ghost?: { day: number; usable: number }[]; size?: "row" | "large"; today: string }) {
  const max = Math.max(1, ...f.projection.map((p) => p.usable), ...(ghost ?? []).map((p) => p.usable));
  const deliveryDay = f.nextDelivery ? Math.round((Date.parse(f.nextDelivery.date) - Date.parse(today)) / 86_400_000) : -1;
  const label = `${f.productName}: ${f.runsOutOn ? `runs out ${fmtDay(f.runsOutOn, { weekday: true })}` : `lasts beyond ${HORIZON} days`}${f.nextDelivery ? `, ${f.nextDelivery.reference} arrives ${fmtDay(f.nextDelivery.date, { weekday: true })}` : ""}.`;
  if (size === "row") {
    return (
      <div role="img" aria-label={label} className="flex h-5 items-end gap-[2px]">
        {f.projection.map((p) => {
          const tone = tickTone(p.usable, reorder);
          return <span key={p.day} className={`relative w-[5px] rounded-[1px] transition-all duration-[var(--t-dur-2)] ${tone === "crit" ? "h-1.5 bg-t-crit" : tone === "warn" ? "h-3 bg-t-warn" : "h-4 bg-t-ink-3/45"} ${p.day === cursor ? "outline outline-2 outline-offset-1 outline-t-accent" : ""} ${p.day === deliveryDay ? "!bg-t-receive !h-5" : ""}`} />;
        })}
      </div>
    );
  }
  return (
    <figure className="grid gap-2">
      <div role="img" aria-label={label} className="relative flex h-40 items-end gap-[3px] border-b border-t-line-strong pb-px">
        {f.projection.map((p) => {
          const tone = tickTone(p.usable, reorder);
          const g = ghost?.find((x) => x.day === p.day);
          const h = Math.max(3, (p.usable / max) * 100);
          return (
            <div key={p.day} className="relative flex h-full flex-1 items-end">
              {g && g.usable !== p.usable && <span aria-hidden className="t-anim-grow-y absolute inset-x-0 bottom-0 rounded-t-[2px] border-2 border-dashed border-t-plan bg-t-plan/10" style={{ height: `${Math.max(3, (g.usable / max) * 100)}%` }} />}
              <span className={`relative w-full rounded-t-[2px] transition-[height,background-color] duration-[var(--t-dur-3)] ${tone === "crit" ? "bg-t-crit" : tone === "warn" ? "bg-t-warn" : "bg-t-ink-3/50"} ${p.day === deliveryDay ? "!bg-t-receive" : ""}`} style={{ height: p.usable <= 0 ? "4px" : `${h}%` }} />
              {p.day === cursor && <span aria-hidden className="absolute -inset-x-[2px] -top-2 bottom-0 rounded-[3px] ring-2 ring-t-accent transition-all duration-[var(--t-dur-2)]" />}
            </div>
          );
        })}
      </div>
      <figcaption className="flex justify-between t-num text-[11px] text-t-ink-2"><span>Today</span><span>{fmtDay(addDays(today, 7))}</span><span>{fmtDay(addDays(today, 14))}</span><span>{fmtDay(addDays(today, HORIZON))}</span></figcaption>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-t-ink-2">
        <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-sm bg-t-ink-3/50" />Usable, end of day</span>
        <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-sm bg-t-warn" />Below reorder point</span>
        <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-sm bg-t-crit" />None left</span>
        <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-sm bg-t-receive" />Delivery booked</span>
        {ghost && <span className="inline-flex items-center gap-1"><span className="size-2.5 rounded-sm border-2 border-dashed border-t-plan" />After proposed action</span>}
      </div>
    </figure>
  );
}

function LookAhead({ cursor, setCursor, today }: { cursor: number; setCursor: (n: number) => void; today: string }) {
  return (
    <div className="flex items-center gap-2">
      <CalendarClock aria-hidden className="size-4 text-t-ink-2" />
      <label htmlFor="t-look" className="whitespace-nowrap font-medium">Look ahead</label>
      <button type="button" aria-label="Previous day" onClick={() => setCursor(Math.max(0, cursor - 1))} className="flex size-8 items-center justify-center rounded-t hover:bg-t-surface-2"><ChevronLeft aria-hidden className="size-4" /></button>
      <input id="t-look" type="range" min={0} max={HORIZON} value={cursor} onChange={(e) => setCursor(Number(e.target.value))} aria-valuetext={`${fmtDay(addDays(today, cursor), { weekday: true })}, day ${cursor}`} className="h-10 w-28 accent-[var(--t-accent)] sm:w-44" />
      <button type="button" aria-label="Next day" onClick={() => setCursor(Math.min(HORIZON, cursor + 1))} className="flex size-8 items-center justify-center rounded-t hover:bg-t-surface-2"><ChevronRight aria-hidden className="size-4" /></button>
      <output htmlFor="t-look" className="t-num min-w-[7.5rem] font-semibold">{fmtDay(addDays(today, cursor), { weekday: true })}{cursor ? ` +${cursor}d` : " · today"}</output>
    </div>
  );
}

/* ---------- Overview: exception queue ---------- */

export function TriageOverview() {
  const { today, href } = useStudy();
  const router = useRouter();
  const { ranked, runways, snapshot } = useOverview();
  const { all } = useInventory({});
  const reorder = useMemo(() => Object.fromEntries((ok(all) ?? []).map((r) => [r.productId, r.reorderPoint])), [all]);
  const [cursor, setCursor] = useState(0);
  const [selId, setSelId] = useState<string | null>(null);
  const [filter, setFilter] = useState<"risk" | "all">("risk");
  const list = ranked.filter((f) => filter === "all" || f.state !== "OK" || f.runsOutOn || f.expiring);
  const sel = list.find((f) => f.productId === selId) ?? list[0] ?? null;
  const idx = sel ? list.indexOf(sel) : -1;
  useHotkey((e) => ["j", "k", "Enter", "[", "]"].includes(e.key) && !document.querySelector("[role=dialog]"), (e) => {
    if (e.key === "j" && list[idx + 1]) setSelId(list[idx + 1].productId);
    if (e.key === "k" && list[idx - 1]) setSelId(list[idx - 1].productId);
    if (e.key === "[") setCursor((c) => Math.max(0, c - 1));
    if (e.key === "]") setCursor((c) => Math.min(HORIZON, c + 1));
    if (e.key === "Enter" && sel && (e.target as HTMLElement).tagName !== "BUTTON" && (e.target as HTMLElement).tagName !== "A") router.push(href("product", sel.productId));
  });
  const snap = ok(snapshot);
  if (!today) return <p className="p-4 text-t-ink-2">Loading the demo clock…</p>;
  return (
    <div className="t-anim-page">
      <TriagePageHead title="Exception queue" meta={<><span className="t-num">{fmtDay(today, { weekday: true, year: true })}</span>{snap && <><span>·</span><span>{snap.lowStockProductCount} low</span><span>·</span><span>{snap.expiringBatchCount} expiring</span></>}</>}
        actions={<LookAhead cursor={cursor} setCursor={setCursor} today={today} />} />
      <div className="grid min-h-[calc(100dvh-8rem)] lg:grid-cols-[minmax(320px,420px)_minmax(0,1fr)]">
        <section aria-label="Queue" className="border-b border-t-line bg-t-surface lg:border-b-0 lg:border-r">
          <div role="tablist" aria-label="Queue filter" className="flex gap-1 border-b border-t-line px-3 py-2">
            {(["risk", "all"] as const).map((k) => <button key={k} role="tab" aria-selected={filter === k} onClick={() => setFilter(k)} className="min-h-8 rounded-t px-2.5 font-medium text-t-ink-2 aria-selected:bg-t-surface-2 aria-selected:text-t-ink">{k === "risk" ? "Needs attention" : "All items"} <span className="t-num text-t-ink-3">{k === "risk" ? ranked.filter((f) => f.state !== "OK" || f.runsOutOn || f.expiring).length : ranked.length}</span></button>)}
          </div>
          {runways.status !== "ok" ? <p className="p-4 text-t-ink-2">{queryMessage(runways, "Loading forecasts…")}</p> : (
            <ul role="listbox" aria-label="Items by urgency" className="divide-y divide-t-line">
              {list.map((f) => {
                const at = f.projection[cursor]?.usable ?? f.usableQuantity;
                const st = projectedState(at, reorder[f.productId], f.state);
                return (
                  <li key={f.productId} role="option" aria-selected={f === sel} className="group">
                    <button type="button" onClick={() => setSelId(f.productId)} onDoubleClick={() => router.push(href("product", f.productId))}
                      className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-3 py-2.5 text-left hover:bg-t-surface-2 group-aria-selected:bg-t-accent-tint">
                      <span className="flex min-w-0 items-center gap-2"><span key={st} className="t-anim-flash rounded-full"><StateMark state={st} variant="text" label={st === "OK" ? "OK" : undefined} /></span><span className="truncate font-semibold">{f.productName}</span></span>
                      <span className="t-num text-right text-[12px] text-t-ink-2">{at} {f.unitOfMeasure}</span>
                      <CountdownStrip f={f} cursor={cursor} reorder={reorder[f.productId]} today={today} />
                      <span className={`t-num text-right text-[12px] ${f.runsOutOn ? "font-semibold text-t-crit-ink" : "text-t-ink-2"}`}>{f.runsOutOn ? `Out ${fmtDay(f.runsOutOn, { weekday: true })}` : f.expiring ? `Expiry ${fmtDay(f.expiring.date)}` : `${f.daysOfCover ?? "–"}d cover`}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        <section aria-label="Selected item" className="min-w-0">
          {sel ? <QueueDetail key={sel.productId} f={sel} cursor={cursor} reorder={reorder[sel.productId]} today={today} /> : <p className="p-6 text-t-ink-2">Nothing needs attention.</p>}
        </section>
      </div>
    </div>
  );
}

function QueueDetail({ f, cursor, reorder, today }: { f: RunwayForecast; cursor: number; reorder?: number; today: string }) {
  const { href } = useStudy();
  const plan = usePlan(f.productId);
  const preview = useActionPreview(plan.action, f.unitOfMeasure);
  const pv = ok(preview);
  const { trend, moves } = useProduct(f.productId);
  const weeks = ok(trend)?.weeks ?? [];
  const last = weeks[weeks.length - 1];
  const at = f.projection[cursor]?.usable ?? 0;
  return (
    <div className="t-anim-right grid gap-5 p-3 sm:p-5">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0">
          <h2 className="text-[20px] font-semibold tracking-tight">{f.productName}</h2>
          <p className="text-t-ink-2">{f.runsOutOn ? <>Runs out <strong className="text-t-crit-ink">{fmtDay(f.runsOutOn, { weekday: true })}</strong>{f.nextDelivery && <> · {f.nextDelivery.reference} ({f.nextDelivery.quantity} {f.unitOfMeasure}) due {fmtDay(f.nextDelivery.date, { weekday: true })}</>}</> : f.expiring ? <>{f.expiring.quantityAtRisk} {f.unitOfMeasure} of {f.expiring.batchNumber} expire {fmtDay(f.expiring.date, { weekday: true })}</> : "Covered through the look-ahead window"}</p>
        </div>
        <Link href={href("product", f.productId)} className={`${T_BTN_GHOST} ml-auto min-h-9`}>Open item <ArrowRight aria-hidden className="size-4" /></Link>
      </div>
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-t border border-t-line bg-t-line sm:grid-cols-4">
        {[["Usable now", `${f.usableQuantity} ${f.unitOfMeasure}`], [`On ${fmtDay(addDays(today, cursor))}`, `${at} ${f.unitOfMeasure}`], ["Daily use", f.averageDailyConsumption === null ? "No history" : `${f.averageDailyConsumption} / day`], ["Cover", f.daysOfCover === null ? "–" : `${f.daysOfCover} days`]].map(([k, v]) => (
          <div key={k} className="bg-t-surface p-3"><dt className="text-[11px] text-t-ink-2">{k}</dt><dd className="t-num mt-0.5 text-[16px] font-semibold">{v}</dd></div>
        ))}
      </dl>
      <CountdownStrip f={f} cursor={cursor} reorder={reorder} ghost={pv?.projectionAfter} size="large" today={today} />
      <div className="grid gap-5 xl:grid-cols-2">
        <section aria-labelledby="t-plan">
          <h3 id="t-plan" className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-t-ink-2">Close the gap</h3>
          {plan.list.length === 0 ? <p className="text-t-ink-2">{plan.actions.status === "ok" ? "No suggested movement for this item." : queryMessage(plan.actions)}</p> : (
            <div role="radiogroup" aria-label="Suggested actions" className="grid gap-2">
              {plan.list.map((a) => <ActionOption key={a.id} a={a} on={plan.actionId === a.id} onSelect={() => plan.setActionId(plan.actionId === a.id ? null : a.id)} />)}
            </div>
          )}
          {plan.action && pv && <ActionEffect a={plan.action} pv={pv} />}
          {plan.action && <button type="button" onClick={() => plan.record()} className={`${T_BTN_PRIMARY} mt-3`}>Record this {KIND_COPY[plan.action.kind].short.toLowerCase()} <ArrowRight aria-hidden className="size-4" /></button>}
        </section>
        <section aria-labelledby="t-ev">
          <h3 id="t-ev" className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-t-ink-2">Evidence</h3>
          {last && (
            <div className="mb-3 rounded-t border border-t-line bg-t-surface p-3">
              <p className="mb-2 font-medium">Recorded use by week</p>
              <div className="flex h-20 items-end gap-2" role="img" aria-label={weeks.map((w) => `${w.label}: ${w.used}`).join(", ")}>
                {weeks.map((w) => { const peak = Math.max(...weeks.map((x) => x.used), 1); return <div key={w.label} className="flex flex-1 flex-col items-center gap-1"><span className="t-num text-[11px]">{w.used}</span><span className="t-anim-grow-y w-full rounded-t-[2px] bg-t-accent/70" style={{ height: `${(w.used / peak) * 52}px` }} /><span className="text-[10px] text-t-ink-2">{w.label}</span></div>; })}
              </div>
              <p className="mt-2 text-[12px] text-t-ink-2">Latest week by location: {Object.entries(last.byLocation).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(" · ")}</p>
            </div>
          )}
          <ul className="divide-y divide-t-line rounded-t border border-t-line bg-t-surface">
            {(ok(moves) ?? []).slice(0, 5).map((m) => { const K = kindOf(m.type); const Icon = KIND_ICON[K]; return (
              <li key={m.id} className="flex items-center gap-2 px-3 py-1.5"><Icon aria-hidden className={`size-3.5 ${KIND_COLOR[K]}`} /><span className="t-num w-14 text-[11px] text-t-ink-2">{fmtDay(m.occurredAt)}</span><span className="min-w-0 flex-1 truncate">{KIND_COPY[K].past} · {m.locationName}{m.counterpartLocationName ? ` → ${m.counterpartLocationName}` : ""}</span><span className="t-num font-semibold">{movementSign(m) > 0 ? "+" : "−"}{m.quantity}</span></li>
            ); })}
          </ul>
        </section>
      </div>
    </div>
  );
}

function ActionOption({ a, on, onSelect }: { a: SuggestedAction; on: boolean; onSelect: () => void }) {
  const Icon = KIND_ICON[a.kind];
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onSelect} className="grid grid-cols-[auto_1fr] gap-x-2 rounded-t border border-t-line bg-t-surface p-3 text-left transition-colors duration-[var(--t-dur-1)] hover:border-t-line-strong aria-checked:border-t-accent aria-checked:bg-t-accent-tint">
      <Icon aria-hidden className={`mt-0.5 size-4 ${KIND_COLOR[a.kind]}`} />
      <span><span className="font-semibold">{a.title}</span>{a.planned && <StateMark state="PLANNED" variant="text" className="ml-2" />}<span className="mt-0.5 block text-t-ink-2">{a.summary}</span></span>
    </button>
  );
}

function ActionEffect({ a, pv }: { a: SuggestedAction; pv: MovementPreview }) {
  const changed = pv.runsOutOnBefore !== pv.runsOutOnAfter;
  return (
    <div className="t-anim-fade mt-3 rounded-t border-l-2 border-t-plan bg-t-surface p-3">
      <p className="font-semibold">{changed ? `Run-out moves from ${pv.runsOutOnBefore ? fmtDay(pv.runsOutOnBefore, { weekday: true }) : "–"} to ${pv.runsOutOnAfter ? fmtDay(pv.runsOutOnAfter, { weekday: true }) : "beyond 21 days"}` : "Run-out date does not change"}</p>
      <ul className="mt-1 grid gap-0.5 text-[12px]">
        {pv.locations.map((l) => <li key={l.locationId} className="t-num">{l.locationName}: {l.usableBefore} → <strong>{l.usableAfter}</strong></li>)}
      </ul>
      <p className="mt-1 text-[12px] text-t-ink-2">{a.caveat}</p>
    </div>
  );
}

/* ---------- Product detail: tube map ---------- */

export function TriageProduct() {
  const { productId } = useParams<{ productId: string }>();
  const { today, href } = useStudy();
  const [windowDays, setWindowDays] = useState(28);
  const { detail, flows, moves } = useProduct(productId, windowDays);
  const plan = usePlan(productId);
  const d = ok(detail);
  const fl = ok(flows);
  const preview = useActionPreview(plan.action, d?.product.unitOfMeasure ?? "");
  const pv = ok(preview);
  const [station, setStation] = useState<string | null>(null);
  const [tab, setTab] = useState<"map" | "batches" | "history">("map");
  if (detail.status === "ok" && !d) return <div className="p-6"><h1 className="text-lg font-semibold">No item “{productId}”</h1><Link href={href("inventory")} className="text-t-accent">Back to stock</Link></div>;
  if (!d || !today) return <p className="p-4 text-t-ink-2">{queryMessage(detail, "Loading item…")}</p>;
  const loc = fl?.locations.find((l) => l.locationId === station) ?? null;
  return (
    <div className="t-anim-page">
      <TriagePageHead title={d.product.name} meta={<><StateMark state={d.state} /><span className="t-num">{d.product.localCode}</span><span>·</span><span>{d.product.category}</span></>}
        actions={<><Link href={href("overview")} className={`${T_BTN_GHOST} min-h-9`}>Queue</Link></>} />
      <div className="grid gap-px border-b border-t-line bg-t-line sm:grid-cols-4">
        {[["Usable", `${d.usableQuantity} ${d.product.unitOfMeasure}`], ["Received · 28d", d.flow.received], ["Issued · 28d", d.flow.issued], ["Used · 28d", d.flow.consumed]].map(([k, v]) => <div key={String(k)} className="bg-t-surface px-4 py-2.5"><p className="text-[11px] text-t-ink-2">{k}</p><p className="t-num text-[16px] font-semibold">{v}</p></div>)}
      </div>
      <div role="tablist" aria-label="Item view" className="flex gap-1 border-b border-t-line bg-t-surface px-3 py-1.5">
        {(["map", "batches", "history"] as const).map((k) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className="min-h-9 rounded-t px-3 font-medium text-t-ink-2 aria-selected:bg-t-surface-2 aria-selected:text-t-ink">{{ map: "Where it is", batches: `Batches (${d.batches.length})`, history: "History" }[k]}</button>)}
      </div>
      {tab === "map" && (
        <div className="grid gap-5 p-3 sm:p-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <h2 className="font-semibold">Supply line</h2>
              <span className="text-t-ink-2">Select a stop to see its evidence.</span>
              <label className="ml-auto flex items-center gap-2 text-t-ink-2">Window<select value={windowDays} onChange={(e) => setWindowDays(Number(e.target.value))} className="min-h-9 rounded-t border border-t-line-strong bg-t-surface px-2"><option value={7}>7 days</option><option value={28}>28 days</option></select></label>
            </div>
            {fl ? <TubeMap flows={fl} selected={station} onSelect={setStation} pv={pv} /> : <p className="text-t-ink-2">{queryMessage(flows)}</p>}
            <section className="mt-5" aria-labelledby="t-p-plan">
              <h3 id="t-p-plan" className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-t-ink-2">Suggested movements</h3>
              {plan.list.length ? <div role="radiogroup" aria-label="Suggested movements" className="grid gap-2 md:grid-cols-2">{plan.list.map((a) => <ActionOption key={a.id} a={a} on={plan.actionId === a.id} onSelect={() => { plan.setActionId(plan.actionId === a.id ? null : a.id); if (a.prefill.destinationId) setStation(a.prefill.destinationId); }} />)}</div> : <p className="text-t-ink-2">No suggestion for this item.</p>}
              {plan.action && pv && <ActionEffect a={plan.action} pv={pv} />}
              {plan.action && <button type="button" onClick={() => plan.record()} className={`${T_BTN_PRIMARY} mt-3`}>Record this {KIND_COPY[plan.action.kind].short.toLowerCase()}</button>}
            </section>
          </div>
          <aside aria-live="polite" className="min-w-0">
            {loc ? <StopEvidence key={loc.locationId} productId={productId} loc={loc} unit={fl!.unitOfMeasure} windowDays={windowDays} /> : (
              <div className="rounded-t border border-dashed border-t-line-strong p-4 text-t-ink-2"><MapPin aria-hidden className="mb-1 size-4" />Choose a stop on the line to see stock, what moved in, what was used and the records behind it.</div>
            )}
          </aside>
        </div>
      )}
      {tab === "batches" && (
        <div className="overflow-x-auto p-3 sm:p-5">
          <table className="w-full min-w-[560px] bg-t-surface text-left">
            <thead className="text-[11px] uppercase tracking-wide text-t-ink-2"><tr className="border-b border-t-line"><th className="px-3 py-2">Batch (FEFO)</th><th className="px-3 py-2">Expiry</th><th className="px-3 py-2">State</th><th className="px-3 py-2 text-right">Usable</th><th className="px-3 py-2">Where</th></tr></thead>
            <tbody>{d.batches.map((b) => <tr key={b.batchId} className="border-b border-t-line"><td className="t-num px-3 py-2">{b.batchNumber ?? b.batchId}</td><td className="t-num px-3 py-2">{b.expiryDate ? fmtDay(b.expiryDate, { year: true }) : "–"}</td><td className="px-3 py-2"><StateMark state={b.state} variant="text" /></td><td className="t-num px-3 py-2 text-right">{b.usableQuantity}</td><td className="px-3 py-2 text-t-ink-2">{b.byLocation.map((l) => `${l.locationName} ${l.usableQuantity}`).join(" · ")}</td></tr>)}
              {d.batches.length === 0 && <tr><td colSpan={5} className="px-3 py-4 text-t-ink-2">Not batch tracked.</td></tr>}</tbody>
          </table>
        </div>
      )}
      {tab === "history" && (
        <ul className="divide-y divide-t-line bg-t-surface">
          {(ok(moves) ?? []).map((m) => { const K = kindOf(m.type); const Icon = KIND_ICON[K]; return <li key={m.id} className="flex items-center gap-3 px-4 py-2"><Icon aria-hidden className={`size-4 ${KIND_COLOR[K]}`} /><span className="t-num w-16 text-t-ink-2">{fmtDay(m.occurredAt)}</span><span className="min-w-0 flex-1 truncate">{KIND_COPY[K].past} · {m.locationName}{m.counterpartLocationName ? ` → ${m.counterpartLocationName}` : ""} <span className="text-t-ink-3">{m.createdByLabel}</span></span><span className="t-num font-semibold">{movementSign(m) > 0 ? "+" : "−"}{m.quantity}</span></li>; })}
        </ul>
      )}
    </div>
  );
}

function TubeMap({ flows, selected, onSelect, pv }: { flows: LocationFlows; selected: string | null; onSelect: (id: string) => void; pv: MovementPreview | null }) {
  const stops = [{ id: "SUPPLIER", name: "Supplier", short: "Supplier", usable: null as number | null, state: "OK" as const, sub: flows.nextDelivery ? `${flows.nextDelivery.reference} · ${flows.nextDelivery.quantity} on ${fmtDay(flows.nextDelivery.date)}` : `${flows.receivedIntoStore} received` }, ...flows.locations.map((l) => ({ id: l.locationId, name: l.locationName, short: l.shortName, usable: l.usable, state: l.state, sub: l.dailyUse ? `${l.dailyUse}/day · ${l.dailyUse ? Math.floor(l.usable / l.dailyUse) : "–"}d left` : l.note ?? "Store" }))];
  const change = (id: string) => pv?.locations.find((l) => l.locationId === id);
  const ids = stops.map((s) => s.id);
  return (
    <ol aria-label="Supply line stops" className="relative flex flex-col gap-0 rounded-t border border-t-line bg-t-surface p-3 sm:flex-row sm:items-start sm:justify-between sm:p-5"
      onKeyDown={(e) => {
        const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
        if (!d) return; e.preventDefault();
        const i = Math.max(0, ids.indexOf(selected ?? ids[0]));
        const next = ids[(i + d + ids.length) % ids.length];
        if (next !== "SUPPLIER") onSelect(next);
        (e.currentTarget.querySelector(`[data-stop="${next}"]`) as HTMLElement | null)?.focus();
      }}>
      <span aria-hidden className="absolute bottom-6 left-[29px] top-6 w-1 rounded-full bg-t-issue/70 sm:bottom-auto sm:left-10 sm:right-10 sm:top-[37px] sm:h-1 sm:w-auto" />
      <span aria-hidden className="absolute left-[29px] top-6 h-14 w-1 rounded-full bg-t-receive sm:left-10 sm:top-[37px] sm:h-1 sm:w-[calc((100%-80px)/5)]" />
      {stops.map((s) => {
        const c = change(s.id);
        const on = selected === s.id;
        const tone = STATE_META[s.state].tone;
        return (
          <li key={s.id} className="relative z-10 flex sm:flex-1 sm:justify-center">
            <button type="button" data-stop={s.id} disabled={s.id === "SUPPLIER"} aria-pressed={on} onClick={() => onSelect(s.id)}
              className="group flex w-full items-center gap-3 rounded-t p-2 text-left disabled:cursor-default sm:w-auto sm:flex-col sm:gap-1 sm:text-center enabled:hover:bg-t-surface-2 aria-pressed:bg-t-accent-tint">
              <span className={`flex size-[26px] shrink-0 items-center justify-center rounded-full border-[3px] bg-t-surface transition-transform duration-[var(--t-dur-2)] ${s.id === "SUPPLIER" ? "border-t-receive" : `${TONE_CLASS[tone].border}`} ${on ? "scale-125 t-anim-ring" : ""}`}>
                {s.id === "SUPPLIER" ? <Truck aria-hidden className="size-3 text-t-receive" /> : <span className={`size-2 rounded-full ${TONE_CLASS[tone].solid}`} />}
              </span>
              <span className="min-w-0">
                <span className="block font-semibold">{s.short}</span>
                {s.usable !== null && <span className="t-num block text-[15px] font-semibold">{c ? <><span className="text-t-ink-3 line-through">{c.usableBefore}</span> <span key={c.usableAfter} className="t-anim-pop inline-block text-t-plan">{c.usableAfter}</span></> : s.usable}</span>}
                <span className="block text-[11px] text-t-ink-2">{s.sub}</span>
                {s.id !== "SUPPLIER" && s.state !== "OK" && <StateMark state={s.state} variant="text" className="mt-0.5" />}
                {c && <span className={`t-anim-left mt-1 inline-block rounded-full px-1.5 text-[11px] font-semibold ${c.usableAfter > c.usableBefore ? "bg-t-plan text-t-accent-ink" : "bg-t-surface-2 text-t-ink-2"}`}>{c.usableAfter > c.usableBefore ? "+" : "−"}{Math.abs(c.usableAfter - c.usableBefore)} proposed</span>}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function StopEvidence({ productId, loc, unit, windowDays }: { productId: string; loc: LocationFlows["locations"][number]; unit: string; windowDays: number }) {
  const { facilityId } = useStudy();
  const rows = useServiceQuery("inventory.listMovements", facilityId ? [facilityId, { productId, locationId: loc.locationId, limit: 8 }] : null);
  return (
    <div className="t-anim-right rounded-t border border-t-line bg-t-surface">
      <div className="border-b border-t-line p-3"><p className="text-[11px] font-semibold uppercase tracking-wide text-t-ink-2">Stop</p><h3 className="text-[16px] font-semibold">{loc.locationName}</h3><StateMark state={loc.state} className="mt-1" /></div>
      <dl className="grid grid-cols-3 gap-px bg-t-line">
        {[["Usable", loc.usable], [`In · ${windowDays}d`, loc.movedIn], [`Used · ${windowDays}d`, loc.used]].map(([k, v]) => <div key={String(k)} className="bg-t-surface p-2.5"><dt className="text-[11px] text-t-ink-2">{k}</dt><dd className="t-num text-[16px] font-semibold">{v}</dd></div>)}
      </dl>
      {loc.note && <p className="border-t border-t-line p-3 text-t-warn-ink"><PackageCheck aria-hidden className="mr-1 inline size-4" />{loc.note}</p>}
      <p className="border-t border-t-line px-3 pt-2 text-[11px] font-semibold uppercase tracking-wide text-t-ink-2">Records at this stop</p>
      <ul className="t-stagger divide-y divide-t-line px-1 pb-2">
        {(ok(rows) ?? []).map((m, i) => { const K = kindOf(m.type); return <li key={m.id} style={{ ["--i" as string]: i }} className="t-anim-fade flex items-center gap-2 px-2 py-1.5 text-[12px]"><span className="t-num w-12 text-t-ink-2">{fmtDay(m.occurredAt)}</span><span className="min-w-0 flex-1 truncate">{KIND_COPY[K].past}{m.counterpartLocationName ? ` · ${m.counterpartLocationName}` : ""}</span><span className="t-num font-semibold">{movementSign(m) > 0 ? "+" : "−"}{m.quantity} {unit}</span></li>; })}
        {rows.status === "ok" && rows.data.length === 0 && <li className="px-2 py-2 text-t-ink-2">No records at this stop in the ledger.</li>}
      </ul>
    </div>
  );
}
