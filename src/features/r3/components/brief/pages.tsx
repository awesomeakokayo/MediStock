"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { useServiceQuery } from "@/components/service-gateway/use-service";
import type { LocationFlows, MovementPreview, ProductStockRow, RunwayForecast } from "@/components/service-gateway/contract";
import { addDays, byDay, daysFrom, fmtDay, HORIZON, kindOf, locationLabel, MATCH_STEPS, MOVEMENT_FILTERS, ok, projectedState, queryMessage, useActionPreview, useEquipment, useInventory, useMovements, useNetwork, useOverview, usePlan, useProduct, useSettingsData, useStudy, useTrends, weekday } from "../shared/hooks";
import { Notice, pathFrom, scale, STATE_META, StateMark, SyntheticTag, T_BTN_GHOST, T_BTN_PRIMARY, TONE_CLASS } from "../shared/primitives";
import { BackupControls, conditionLabel, CreateProductForm, EquipmentForm, LocationForm, MaintenanceForm, statusLabel, STATUSES, WorkspaceForm } from "../shared/forms";
import { KIND_COPY } from "../shared/record-flow";
import { NAV_PAGES } from "../shared/theme-meta";
import { BriefHead, Kicker } from "./shell";

const PILL = "min-h-11 border border-t-line px-3 text-[14px] aria-pressed:border-t-ink aria-pressed:bg-t-ink aria-pressed:text-t-surface";

const longDay = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", weekday: "long" });

function headline(f: RunwayForecast | undefined, today: string) {
  if (!f) return "Nothing runs out in the next three weeks.";
  const name = f.productName.split(",")[0];
  if (f.runsOutOn && f.nextDelivery) {
    const gap = daysFrom(f.runsOutOn, f.nextDelivery.date);
    return `${name} run out on ${longDay(f.runsOutOn)}${gap > 0 ? `, ${gap} days before ${f.nextDelivery.reference} arrives` : ""}.`;
  }
  if (f.runsOutOn) return `${name} run out on ${longDay(f.runsOutOn)} ${fmtDay(f.runsOutOn)}.`;
  return `${name} last beyond ${fmtDay(addDays(today, HORIZON))}.`;
}

/* ---------- Landing: front page ---------- */

export function BriefLanding() {
  const { href, today } = useStudy();
  const { ranked, attention } = useOverview();
  const top = ranked.find((f) => f.runsOutOn);
  return (
    <div className="min-h-dvh bg-t-bg">
      <div className="mx-auto max-w-5xl px-5 py-8">
        <p className="border-b border-t-ink pb-2 text-center text-[12px] uppercase tracking-[0.2em] text-t-ink-2">medistock · {today ? fmtDay(today, { weekday: true, year: true }) : ""} · Synthetic edition</p>
        <h1 className="t-display mt-4 text-center text-[clamp(3rem,10vw,7rem)] leading-none tracking-tight">The Northgate Brief</h1>
        <div className="mt-8 grid gap-8 border-t border-t-line pt-6 md:grid-cols-[1.4fr_1fr]">
          <article className="t-anim-page">
            <Kicker>Lead story</Kicker>
            <h2 className="t-display mt-2 text-[clamp(1.8rem,4vw,2.8rem)] leading-tight">{today ? headline(top, today) : "…"}</h2>
            <p className="mt-3 text-[18px] leading-relaxed text-t-ink-2">Each morning the brief turns stock records into a short story: what runs out, why, and the one or two movements that would change it, with the evidence printed beside every claim.</p>
            <Link href={href("overview")} className={`${T_BTN_PRIMARY} mt-5 min-h-12`}>Read today’s brief <ArrowRight aria-hidden className="size-4" /></Link>
          </article>
          <aside className="border-t border-t-line pt-4 md:border-l md:border-t-0 md:pl-6 md:pt-0">
            <Kicker>Also in this edition</Kicker>
            <ul className="mt-2 grid gap-3">{(ok(attention) ?? []).map((a) => <li key={a.id} className="border-b border-t-line pb-3"><StateMark state={a.state} variant="text" /><p className="t-display text-xl leading-snug">{a.title}</p></li>)}</ul>
            <p className="mt-4 flex items-start gap-2 text-[13px] text-t-ink-2"><ShieldCheck aria-hidden className="mt-0.5 size-4" />Synthetic demo data. Not clinical guidance.</p>
          </aside>
        </div>
      </div>
    </div>
  );
}

/* ---------- Today: annotated runway with "what if" ---------- */

function StoryChart({ f, today, ghost, cursor }: { f: RunwayForecast; today: string; ghost?: { day: number; usable: number }[]; cursor: number }) {
  const W = 720, H = 300, L = 36, B = 32;
  const max = Math.max(1, ...f.projection.map((p) => p.usable), ...(ghost ?? []).map((p) => p.usable)) * 1.1;
  const x = scale(0, HORIZON, L, W - 16), y = scale(0, max, H - B, 20);
  const line = (pts: { day: number; usable: number }[]) => pathFrom(pts.map((p) => [x(p.day), y(p.usable)]));
  const shown = ghost ?? f.projection;
  const zero = shown.filter((p) => p.usable <= 0).map((p) => p.day);
  const gapStart = zero[0], gapEnd = zero[zero.length - 1];
  const del = f.nextDelivery ? daysFrom(today, f.nextDelivery.date) : null;
  const at = shown[cursor]?.usable ?? 0;
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${f.productName}: usable stock over three weeks. ${zero.length ? `${zero.length} days with none left, from ${fmtDay(addDays(today, gapStart), { weekday: true })}.` : "No days with none left."}`}>
        {[0, 7, 14, 21].map((d) => <text key={d} x={x(d)} y={H - 8} textAnchor="middle" className="fill-t-ink-2 t-num text-[12px]">{d === 0 ? "Today" : fmtDay(addDays(today, d))}</text>)}
        <line x1={L} x2={W - 16} y1={y(0)} y2={y(0)} className="stroke-t-ink" />
        {zero.length > 0 && <g key={`gap-${gapStart}-${gapEnd}`} className="t-anim-fade"><rect x={x(gapStart - 0.5)} y={20} width={x(gapEnd + 0.5) - x(gapStart - 0.5)} height={H - B - 20} className="fill-t-crit/12" /><text x={(x(gapStart - 0.5) + x(gapEnd + 0.5)) / 2} y={36} textAnchor="middle" className="fill-t-crit-ink text-[13px] font-semibold">{zero.length} {zero.length === 1 ? "day" : "days"} with none</text></g>}
        {ghost && <path d={line(f.projection)} fill="none" strokeWidth="2" strokeDasharray="4 4" className="stroke-t-ink-3" />}
        <path key={`a-${ghost ? "g" : "b"}-${shown.map((p) => p.usable).join()}`} d={`${line(shown)} L${x(HORIZON)},${y(0)} L${x(0)},${y(0)} Z`} className="t-anim-fade fill-t-accent/10" />
        <path key={`l-${shown.map((p) => p.usable).join()}`} d={line(shown)} fill="none" strokeWidth="3" className="t-anim-draw stroke-t-accent" style={{ ["--t-len" as string]: 1400 }} />
        {del !== null && del <= HORIZON && <g><line x1={x(del)} x2={x(del)} y1={20} y2={y(0)} className="stroke-t-receive" strokeDasharray="2 3" /><text x={x(del) + 6} y={56} className="fill-t-receive text-[13px] font-semibold">{f.nextDelivery!.reference} +{f.nextDelivery!.quantity}</text></g>}
        {f.runsOutOn && !ghost && <text x={x(daysFrom(today, f.runsOutOn))} y={y(0) - 10} textAnchor="end" className="fill-t-crit-ink text-[13px] font-semibold">runs out {weekday(f.runsOutOn)}</text>}
        <g style={{ transform: `translate(${x(cursor)}px, ${y(at)}px)`, transition: "transform var(--t-dur-2) var(--t-ease)" }}>
          <circle r="6" className="fill-t-ink" /><text x="10" y="-10" className="fill-t-ink t-num text-[14px] font-semibold">{Math.round(at)} {f.unitOfMeasure}</text>
        </g>
      </svg>
      <figcaption className="mt-1 text-[13px] text-t-ink-2">Usable {f.unitOfMeasure} at the end of each day. {ghost ? "Dashed: as things stand. Solid: with the chosen option." : "Planning estimate from recorded use."}</figcaption>
    </figure>
  );
}

export function BriefOverview() {
  const { today, href } = useStudy();
  const { ranked, attention, runways } = useOverview();
  const { all } = useInventory({});
  const reorder = useMemo(() => Object.fromEntries((ok(all) ?? []).map((r) => [r.productId, r.reorderPoint])), [all]);
  const lead = ranked.find((f) => f.runsOutOn) ?? ranked[0];
  const [cursor, setCursor] = useState(0);
  const plan = usePlan(lead?.productId ?? null);
  const pv = ok(useActionPreview(plan.action, lead?.unitOfMeasure ?? ""));
  const { trend, moves } = useProduct(lead?.productId ?? "gloves");
  if (!today) return <p className="text-t-ink-2">Printing…</p>;
  if (runways.status !== "ok" || !lead) return <p className="text-t-ink-2">{queryMessage(runways)}</p>;
  const weeks = ok(trend)?.weeks ?? [];
  const first = weeks[0], last = weeks[weeks.length - 1];
  const keys = last ? Object.keys(last.byLocation).sort((a, b) => (last.byLocation[b] ?? 0) - (last.byLocation[a] ?? 0)) : [];
  const others = (ok(attention) ?? []).filter((a) => a.productId !== lead.productId);
  const outcome = !plan.action || !pv ? null : pv.runsOutOnBefore === pv.runsOutOnAfter ? `It would not change the run-out date. ${plan.action.caveat}` : pv.runsOutOnAfter ? `The empty days would start ${fmtDay(pv.runsOutOnAfter, { weekday: true })} instead.` : "The gap would close: no day without stock in the next three weeks.";
  return (
    <div className="t-anim-page grid gap-10 lg:grid-cols-[180px_minmax(0,1fr)]">
      <nav aria-label="Chapters" className="hidden lg:block"><ol className="sticky top-6 grid gap-2 text-[14px]">{[["gap", "1. The gap"], ["why", "2. Why"], ["also", "3. Also this week"]].map(([id, l]) => <li key={id}><a href={`#b-${id}`} className="block border-l-2 border-t-line py-1 pl-3 text-t-ink-2 hover:border-t-accent hover:text-t-ink">{l}</a></li>)}</ol></nav>
      <div className="min-w-0 max-w-3xl">
        <BriefHead kicker={`Morning brief · ${fmtDay(today, { weekday: true, year: true })}`} title={headline(lead, today)} dek={<>{lead.usableQuantity} {lead.unitOfMeasure} are usable today and the hospital is using about {lead.averageDailyConsumption} a day.{lead.nextDelivery ? ` The next order, ${lead.nextDelivery.reference}, brings ${lead.nextDelivery.quantity} on ${fmtDay(lead.nextDelivery.date, { weekday: true })}.` : ""}</>}><SyntheticTag /><StateMark state={lead.state} /></BriefHead>
        <section id="b-gap" aria-labelledby="b-gap-h" className="scroll-mt-6">
          <h2 id="b-gap-h" className="t-display text-3xl">The gap</h2>
          <div className="mt-3 border-y border-t-line py-4">
            <StoryChart f={lead} today={today} ghost={pv?.projectionAfter} cursor={cursor} />
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <label htmlFor="b-day" className="text-[14px] font-semibold">Read the chart on</label>
              <input id="b-day" type="range" min={0} max={HORIZON} value={cursor} onChange={(e) => setCursor(Number(e.target.value))} aria-valuetext={fmtDay(addDays(today, cursor), { weekday: true })} className="h-10 min-w-0 flex-1 accent-[var(--t-accent)]" />
              <output htmlFor="b-day" className="t-num font-semibold">{fmtDay(addDays(today, cursor), { weekday: true })}</output>
            </div>
            <p className="mt-2 text-[15px]" aria-live="polite">On {fmtDay(addDays(today, cursor), { weekday: true })}, {Math.round((pv?.projectionAfter ?? lead.projection)[cursor]?.usable ?? 0)} {lead.unitOfMeasure} would be left · <StateMark state={projectedState((pv?.projectionAfter ?? lead.projection)[cursor]?.usable ?? 0, reorder[lead.productId], lead.state)} variant="text" /></p>
          </div>
          <h3 className="t-display mt-6 text-2xl">What if…</h3>
          <div role="radiogroup" aria-label="What if" className="mt-2 flex flex-wrap gap-2">
            <button type="button" role="radio" aria-checked={!plan.actionId} onClick={() => plan.setActionId(null)} className={PILL} aria-pressed={!plan.actionId}>Nothing changes</button>
            {plan.list.map((a) => <button key={a.id} type="button" role="radio" aria-checked={plan.actionId === a.id} aria-pressed={plan.actionId === a.id} onClick={() => plan.setActionId(a.id)} className={PILL}>{a.title}</button>)}
          </div>
          <p key={outcome ?? "none"} className="t-anim-fade mt-3 text-[18px] leading-relaxed">{outcome ?? "As things stand, the hospital has no gloves for three days before the order lands."}</p>
          {plan.action && <button type="button" onClick={() => plan.record()} className={`${T_BTN_PRIMARY} mt-3 min-h-12`}>Write this {KIND_COPY[plan.action.kind].short.toLowerCase()} down</button>}
        </section>
        <section id="b-why" aria-labelledby="b-why-h" className="mt-12 scroll-mt-6">
          <h2 id="b-why-h" className="t-display text-3xl">Why: use is rising{keys[0] ? ` in ${locationLabel(keys[0], [])}` : ""}</h2>
          {first && last && <p className="mt-2 text-[18px] leading-relaxed text-t-ink-2">Recorded use went from <strong className="t-num text-t-ink">{first.used}</strong> a week to <strong className="t-num text-t-ink">{last.used}</strong>. {keys[0] && <>The biggest share is {keys[0]}: <span className="t-num">{first.byLocation[keys[0]] ?? 0} → {last.byLocation[keys[0]]}</span>.</>}</p>}
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {keys.map((k) => { const vals = weeks.map((w) => w.byLocation[k] ?? 0); const peak = Math.max(1, ...weeks.flatMap((w) => Object.values(w.byLocation))); return (
              <figure key={k} className="border-t-2 border-t-ink pt-2"><figcaption className="font-semibold">{k}</figcaption>
                <div className="mt-2 flex h-20 items-end gap-1" role="img" aria-label={`${k}: ${vals.join(", ")} by week`}>{vals.map((v, i) => <span key={i} className={`t-anim-grow-y flex-1 ${i === vals.length - 1 ? "bg-t-accent" : "bg-t-ink-3/40"}`} style={{ height: `${(v / peak) * 100}%`, animationDelay: `${i * 80}ms` }} />)}</div>
                <p className="t-num text-[13px] text-t-ink-2">{vals[0]} → {vals[vals.length - 1]} a week</p>
              </figure>
            ); })}
          </div>
          <details className="mt-4 border-t border-t-line pt-3"><summary className="min-h-11 cursor-pointer font-semibold">The records behind this</summary>
            <ul className="mt-2 grid gap-1 text-[14px]">{(ok(moves) ?? []).slice(0, 8).map((m) => <li key={m.id}><span className="t-num text-t-ink-2">{fmtDay(m.occurredAt)}</span> · {m.createdByLabel ?? "Someone"} recorded {m.quantity} {m.unitOfMeasure} {KIND_COPY[kindOf(m.type)].verb} at {m.locationName}{m.counterpartLocationName ? ` → ${m.counterpartLocationName}` : ""}.</li>)}</ul>
          </details>
        </section>
        <section id="b-also" aria-labelledby="b-also-h" className="mt-12 scroll-mt-6">
          <h2 id="b-also-h" className="t-display text-3xl">Also this week</h2>
          <ul className="mt-3 grid gap-5">{others.map((a) => <li key={a.id} className="border-t border-t-line pt-3"><StateMark state={a.state} variant="text" /><h3 className="t-display text-2xl leading-snug">{a.title}</h3><p className="text-[17px] text-t-ink-2">{a.detail}</p><Link href={href("product", a.productId)} className="mt-1 inline-flex min-h-11 items-center gap-1 font-semibold text-t-accent">Read the full story <ArrowRight aria-hidden className="size-4" /></Link></li>)}</ul>
        </section>
      </div>
    </div>
  );
}

/* ---------- Product: where it went, room by room ---------- */

function RoomBars({ flows, selected, onSelect, pv }: { flows: LocationFlows; selected: string | null; onSelect: (id: string) => void; pv: MovementPreview | null }) {
  const max = Math.max(1, flows.receivedIntoStore, ...flows.locations.flatMap((l) => [l.movedIn, l.used, l.usable]));
  const h = (v: number) => `${Math.max(1, (v / max) * 100)}%`;
  return (
    <div role="group" aria-label="Rooms: received or moved in, used, and left" className="grid grid-cols-5 gap-2 sm:gap-4">
      {flows.locations.map((l) => {
        const c = pv?.locations.find((m) => m.locationId === l.locationId);
        const inflow = l.locationType === "CENTRAL_STORE" ? flows.receivedIntoStore : l.movedIn;
        const on = selected === l.locationId;
        return (
          <button key={l.locationId} type="button" aria-pressed={on} onClick={() => onSelect(l.locationId)} aria-label={`${l.locationName}: ${inflow} in, ${l.used} used, ${l.usable} left${c ? `; ${c.usableAfter} after the option` : ""}`} className={`group flex min-w-0 flex-col border-t-2 pt-2 text-left transition-colors duration-[var(--t-dur-2)] ${on ? "border-t-accent" : "border-t-ink"}`}>
            <span className="truncate text-[13px] font-semibold sm:text-[15px]">{l.shortName}</span>
            <span className="mt-2 flex h-40 items-end gap-[3px]" aria-hidden>
              <span className="t-anim-grow-y flex-1 bg-t-receive/70" style={{ height: h(inflow) }} />
              <span className="t-anim-grow-y flex-1 bg-t-consume/70" style={{ height: h(l.used), animationDelay: "80ms" }} />
              <span className="relative flex-1 self-stretch">
                <span className="t-anim-grow-y absolute inset-x-0 bottom-0 bg-t-ink" style={{ height: h(l.usable), animationDelay: "160ms" }} />
                {c && <span className="t-anim-grow-y absolute inset-x-0 bottom-0 border-2 border-dashed border-t-plan" style={{ height: h(c.usableAfter) }} />}
              </span>
            </span>
            <span className="t-num mt-1 text-[12px] text-t-ink-2">{inflow} · {l.used} · <strong className="text-t-ink">{c ? c.usableAfter : l.usable}</strong></span>
          </button>
        );
      })}
    </div>
  );
}

export function BriefProduct() {
  const { productId } = useParams<{ productId: string }>();
  const { href, facilityId } = useStudy();
  const [windowDays, setWindowDays] = useState(28);
  const { detail, flows } = useProduct(productId, windowDays);
  const plan = usePlan(productId);
  const d = ok(detail), fl = ok(flows);
  const pv = ok(useActionPreview(plan.action, d?.product.unitOfMeasure ?? ""));
  const [room, setRoom] = useState<string | null>(null);
  const ev = useServiceQuery("inventory.listMovements", facilityId && room ? [facilityId, { productId, locationId: room, limit: 6 }] : null, "Pick a room.");
  if (detail.status === "ok" && !d) return <BriefHead kicker="Correction" title="This story has moved" dek={<Link href={href("inventory")} className="text-t-accent underline">See the stock table</Link>} />;
  if (!d) return <p className="text-t-ink-2">{queryMessage(detail)}</p>;
  const unit = d.product.unitOfMeasure;
  const loc = fl?.locations.find((l) => l.locationId === room) ?? null;
  const ed = fl?.locations.slice().sort((a, b) => b.used - a.used)[0];
  return (
    <div className="t-anim-page max-w-4xl">
      <BriefHead kicker={`${d.product.category} · ${d.product.localCode}`} title={d.product.name} dek={<>In the last {d.flow.windowDays} days the hospital received <strong className="t-num text-t-ink">{d.flow.received}</strong>, moved <strong className="t-num text-t-ink">{d.flow.issued}</strong> between rooms and recorded <strong className="t-num text-t-ink">{d.flow.consumed}</strong> {unit} as used. {d.usableQuantity} are usable today{ed && ed.used ? `, and ${ed.locationName} used the most` : ""}.</>}><StateMark state={d.state} /><SyntheticTag /></BriefHead>
      <section aria-labelledby="b-where">
        <div className="flex flex-wrap items-end gap-3"><h2 id="b-where" className="t-display text-3xl">Where it went, room by room</h2><div role="group" aria-label="Window" className="ml-auto flex gap-1">{[7, 28].map((w) => <button key={w} type="button" aria-pressed={windowDays === w} onClick={() => setWindowDays(w)} className={PILL}>{w} days</button>)}</div></div>
        <p className="mt-1 text-[14px] text-t-ink-2"><span className="mr-3 inline-flex items-center gap-1"><span className="size-3 bg-t-receive/70" />In (received or moved in)</span><span className="mr-3 inline-flex items-center gap-1"><span className="size-3 bg-t-consume/70" />Used</span><span className="mr-3 inline-flex items-center gap-1"><span className="size-3 bg-t-ink" />Left today</span>{pv && <span className="inline-flex items-center gap-1"><span className="size-3 border-2 border-dashed border-t-plan" />With the option</span>}</p>
        <div className="mt-4">{fl ? <RoomBars flows={fl} selected={room} onSelect={setRoom} pv={pv} /> : <p className="text-t-ink-2">{queryMessage(flows)}</p>}</div>
        <div aria-live="polite" className="mt-5 min-h-24 border-l-4 border-t-accent pl-4">
          {loc ? (
            <div key={loc.locationId} className="t-anim-fade">
              <p className="text-[18px] leading-relaxed"><strong>{loc.locationName}</strong> {loc.locationType === "CENTRAL_STORE" ? `took in ${fl!.receivedIntoStore} from suppliers` : `received ${loc.movedIn} from the store and used ${loc.used}`}. {loc.usable} {unit} are there now{loc.dailyUse ? `, about ${Math.floor(loc.usable / loc.dailyUse)} days at ${loc.dailyUse} a day` : ""}. <StateMark state={loc.state} variant="text" /></p>
              <ul className="mt-2 grid gap-1 text-[14px] text-t-ink-2">{(ok(ev) ?? []).map((m) => <li key={m.id}><span className="t-num">{fmtDay(m.occurredAt)}</span> · {KIND_COPY[kindOf(m.type)].past} {m.quantity}{m.counterpartLocationName ? ` · ${m.counterpartLocationName}` : ""} · {m.createdByLabel}</li>)}</ul>
            </div>
          ) : <p className="text-t-ink-2">Choose a room above to read its part of the story and the records behind it.</p>}
        </div>
      </section>
      <section className="mt-10" aria-labelledby="b-opt">
        <h2 id="b-opt" className="t-display text-3xl">Options</h2>
        <div role="radiogroup" aria-label="Options" className="mt-3 flex flex-wrap gap-2"><button type="button" role="radio" aria-checked={!plan.actionId} aria-pressed={!plan.actionId} onClick={() => plan.setActionId(null)} className={PILL}>Nothing changes</button>{plan.list.map((a) => <button key={a.id} type="button" role="radio" aria-checked={plan.actionId === a.id} aria-pressed={plan.actionId === a.id} onClick={() => { plan.setActionId(a.id); setRoom(a.prefill.destinationId ?? a.prefill.locationId ?? null); }} className={PILL}>{a.title}</button>)}</div>
        {plan.list.length === 0 && <p className="mt-2 text-t-ink-2">No option suggested for this item.</p>}
        {plan.action && <p className="t-anim-fade mt-3 text-[17px] text-t-ink-2">{plan.action.summary} {plan.action.caveat}</p>}
        {plan.action && <button type="button" onClick={() => plan.record()} className={`${T_BTN_PRIMARY} mt-3 min-h-12`}>Write it down</button>}
      </section>
      {d.batches.length > 0 && <section className="mt-10"><h2 className="t-display text-3xl">Batches, earliest expiry first</h2><table className="mt-3 w-full border-y-2 border-t-ink text-left text-[15px]"><tbody>{d.batches.map((b) => <tr key={b.batchId} className="border-b border-t-line"><td className="t-num py-2">{b.batchNumber}</td><td className="t-num py-2">{b.expiryDate ? fmtDay(b.expiryDate, { year: true }) : "—"}</td><td className="t-num py-2 text-right">{b.usableQuantity}</td><td className="py-2 pl-3"><StateMark state={b.state} variant="text" /></td></tr>)}</tbody></table></section>}
    </div>
  );
}

/* ---------- Stock table (sortable) ---------- */

type SortKey = "name" | "usableQuantity" | "daysOfCover" | "state";

export function BriefInventory() {
  const { href } = useStudy();
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "daysOfCover", dir: 1 });
  const [adding, setAdding] = useState(false);
  const { stock } = useInventory({ search: q });
  const rows = [...(ok(stock) ?? [])].sort((a, b) => {
    const va = a[sort.key] ?? 999, vb = b[sort.key] ?? 999;
    return (typeof va === "string" ? String(va).localeCompare(String(vb)) : Number(va) - Number(vb)) * sort.dir;
  });
  const th = (key: SortKey, label: string, right = false) => (
    <th aria-sort={sort.key === key ? (sort.dir === 1 ? "ascending" : "descending") : "none"} className={`py-2 ${right ? "text-right" : ""}`}><button type="button" onClick={() => setSort((s) => ({ key, dir: s.key === key ? (s.dir === 1 ? -1 : 1) : 1 }))} className="min-h-11 font-semibold uppercase tracking-[0.08em]">{label}{sort.key === key ? (sort.dir === 1 ? " ↑" : " ↓") : ""}</button></th>
  );
  return (
    <div className="t-anim-page">
      <BriefHead kicker="Reference" title="The stock table" dek="Every item, sorted by how soon it runs short. Click a column to re-sort.">
        <label className="flex items-center gap-2 border-b border-t-ink"><span className="sr-only">Filter</span><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by name or code" className="min-h-11 bg-transparent text-[16px] outline-none" /></label>
        <button type="button" className={T_BTN_GHOST} onClick={() => setAdding((v) => !v)}>Add an item</button><SyntheticTag />
      </BriefHead>
      {adding && <div className="t-anim-fade mb-6 border-y border-t-line py-4"><CreateProductForm onDone={() => setAdding(false)} /></div>}
      {stock.status !== "ok" ? <p className="text-t-ink-2">{queryMessage(stock)}</p> : (
        <div className="overflow-x-auto"><table className="w-full min-w-[640px] border-y-2 border-t-ink text-left text-[15px]">
          <thead className="text-[12px] text-t-ink-2"><tr className="border-b border-t-line">{th("name", "Item")}{th("state", "State")}{th("usableQuantity", "Usable", true)}{th("daysOfCover", "Days of cover", true)}<th className="py-2 text-right text-[12px] uppercase tracking-[0.08em]">Next expiry</th></tr></thead>
          <tbody>{rows.map((r: ProductStockRow) => <tr key={r.productId} className="border-b border-t-line"><td className="py-2"><Link href={href("product", r.productId)} className="t-display text-xl hover:text-t-accent">{r.name}</Link><span className="t-num ml-2 text-[12px] text-t-ink-3">{r.localCode}</span></td><td className="py-2"><StateMark state={r.state} variant="text" /></td><td className="t-num py-2 text-right">{r.usableQuantity} <span className="text-t-ink-3">{r.unitOfMeasure}</span></td><td className={`t-num py-2 text-right ${r.daysOfCover !== null && r.daysOfCover < 7 ? "font-semibold text-t-crit-ink" : ""}`}>{r.daysOfCover ?? "—"}</td><td className="t-num py-2 text-right">{r.nextExpiry ? fmtDay(r.nextExpiry.expiryDate, { year: true }) : "—"}</td></tr>)}</tbody>
        </table></div>
      )}
    </div>
  );
}

/* ---------- The record ---------- */

export function BriefMovements() {
  const [f, setF] = useState("all");
  const rows = useMovements(f);
  const groups = byDay(ok(rows) ?? []);
  return (
    <div className="t-anim-page max-w-3xl">
      <BriefHead kicker="The record" title="What happened, day by day" dek="Every receipt, move and use, written as it was recorded."><SyntheticTag /></BriefHead>
      <div role="group" aria-label="Kind" className="mb-6 flex flex-wrap gap-2">{MOVEMENT_FILTERS.map((m) => <button key={m.key} type="button" aria-pressed={f === m.key} onClick={() => setF(m.key)} className={PILL}>{m.label}</button>)}</div>
      {rows.status !== "ok" ? <p className="text-t-ink-2">{queryMessage(rows)}</p> : groups.length === 0 ? <p className="text-t-ink-2">Nothing of this kind on the record.</p> : (
        <div className="grid gap-8">{groups.slice(0, 10).map(([day, list]) => (
          <section key={day} className="t-anim-fade"><h2 className="t-display border-b border-t-ink pb-1 text-2xl">{weekday(day)} {fmtDay(day)}</h2>
            <ul className="mt-2 grid gap-1.5 text-[16px] leading-relaxed">{list.map((m) => <li key={m.id}>{m.createdByLabel ?? "Someone"} recorded <strong className="t-num">{m.quantity}</strong> {m.unitOfMeasure} of {m.productName} {KIND_COPY[kindOf(m.type)].verb} {kindOf(m.type) === "ISSUE" ? `from ${m.locationName} to ${m.counterpartLocationName}` : `at ${m.locationName}`}.</li>)}</ul>
          </section>
        ))}</div>
      )}
    </div>
  );
}

/* ---------- Equipment ---------- */

export function BriefEquipment() {
  const { today } = useStudy();
  const eq = useEquipment();
  const [adding, setAdding] = useState(false);
  const [maint, setMaint] = useState<string | null>(null);
  const assets = ok(eq.assets) ?? [];
  const locs = ok(eq.locations) ?? [];
  return (
    <div className="t-anim-page max-w-3xl">
      <BriefHead kicker="Equipment" title="Notes on the hospital’s equipment" dek="Reusable assets are kept apart from consumable stock."><button type="button" className={T_BTN_PRIMARY} onClick={() => setAdding((v) => !v)}>Register an asset</button></BriefHead>
      {adding && today && <div className="t-anim-fade mb-6 border-y border-t-line py-4"><EquipmentForm today={today} onDone={() => setAdding(false)} /></div>}
      <Notice message={eq.message} />
      {eq.assets.status === "ok" && assets.length === 0 ? (
        <div className="border-y border-t-line py-6"><p className="t-display text-2xl">No equipment has been registered in this edition.</p><button type="button" className={`${T_BTN_GHOST} mt-3`} onClick={() => today && eq.addSamples(today)}>Add 3 synthetic demo assets</button></div>
      ) : (
        <dl className="grid gap-6">{assets.map((a) => { const overdue = !!a.maintenanceDueAt && !!today && a.maintenanceDueAt < today; return (
          <div key={a.id} className="t-anim-fade border-t border-t-ink pt-3">
            <dt className="t-display text-2xl">{a.name} <span className="t-num text-[14px] text-t-ink-3">{a.assetTag}</span></dt>
            <dd className="mt-1 text-[16px] text-t-ink-2">Kept at {locationLabel(a.locationId, locs)}, {statusLabel(a.status).toLowerCase()}, condition <StateMark state={a.condition === "GOOD" ? "OK" : a.condition === "NEEDS_REPAIR" ? "LOW" : "STOCKOUT"} label={conditionLabel(a.condition)} variant="text" />. {a.maintenanceDueAt ? <span className={overdue ? "font-semibold text-t-crit-ink" : ""}>Service {overdue ? "was due" : "due"} {fmtDay(a.maintenanceDueAt, { year: true })}.</span> : "No service date."}</dd>
            <dd className="mt-2 flex flex-wrap gap-2"><label className="sr-only" htmlFor={`b-st-${a.id}`}>Status</label><select id={`b-st-${a.id}`} value={a.status} onChange={(e) => eq.run(() => eq.update.run!(a.id, { status: e.target.value as typeof a.status }), "Status updated.")} className="min-h-11 border border-t-line-strong bg-t-surface px-2">{STATUSES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select><button type="button" className={T_BTN_GHOST} onClick={() => setMaint(maint === a.id ? null : a.id)}>Log a service</button></dd>
            {maint === a.id && today && <dd className="mt-3"><MaintenanceForm assetId={a.id} today={today} onDone={(s) => { setMaint(null); if (s) eq.setMessage({ tone: "ok", text: "Service logged." }); }} /></dd>}
          </div>
        ); })}</dl>
      )}
    </div>
  );
}

/* ---------- The numbers: dumbbell week 1 → week 4 ---------- */

export function BriefAnalytics() {
  const { all, locations } = useInventory({});
  const products = ok(all) ?? [];
  const ids = useMemo(() => products.map((p) => p.productId), [products]);
  const trends = useTrends(ids);
  const locs = (ok(locations) ?? []).filter((l) => l.type !== "CENTRAL_STORE");
  const [loc, setLoc] = useState("");
  const data = products.map((p) => { const w = trends?.[p.productId]?.weeks ?? []; const v = (i: number) => (loc ? w[i]?.byLocation[loc] ?? w[i]?.byLocation[locationLabel(loc, locs)] ?? 0 : w[i]?.used ?? 0); return { p, a: v(0), b: v(w.length - 1) }; }).sort((x, y) => (y.b - y.a) - (x.b - x.a));
  const max = Math.max(1, ...data.flatMap((d) => [d.a, d.b]));
  const rising = data[0];
  return (
    <div className="t-anim-page max-w-4xl">
      <BriefHead kicker="The numbers" title={rising && rising.b > rising.a ? `${rising.p.name.split(",")[0]} use rose the most${loc ? ` in ${locationLabel(loc, locs)}` : ""}` : "Use held steady"} dek="Recorded use in the first and the latest week of the window. Only consumption records count; moves between rooms do not."><SyntheticTag /></BriefHead>
      <div role="group" aria-label="Room" className="mb-6 flex flex-wrap gap-2"><button type="button" aria-pressed={!loc} onClick={() => setLoc("")} className={PILL}>Whole hospital</button>{locs.map((l) => <button key={l.id} type="button" aria-pressed={loc === l.id} onClick={() => setLoc(l.id)} className={PILL}>{l.name}</button>)}</div>
      {!trends ? <p className="text-t-ink-2">Counting…</p> : (
        <ul className="grid gap-3" aria-label="Week 1 and week 4 use by item">
          {data.map(({ p, a, b }) => (
            <li key={p.productId} className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)_4rem] items-center gap-3 sm:grid-cols-[14rem_minmax(0,1fr)_5rem]">
              <span className="truncate text-[15px]">{p.name}</span>
              <span className="relative h-6" role="img" aria-label={`${p.name}: ${a} in week 1, ${b} in week 4`}>
                <span className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-t-ink-3 transition-all duration-[var(--t-dur-3)]" style={{ left: `${(Math.min(a, b) / max) * 100}%`, width: `${(Math.abs(b - a) / max) * 100}%` }} />
                <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-t-ink-3 bg-t-surface transition-[left] duration-[var(--t-dur-3)]" style={{ left: `${(a / max) * 100}%` }} />
                <span className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-t-accent transition-[left] duration-[var(--t-dur-3)]" style={{ left: `${(b / max) * 100}%` }} />
              </span>
              <span className={`t-num text-right text-[15px] font-semibold ${b > a ? "text-t-crit-ink" : b < a ? "text-t-ok-ink" : "text-t-ink-2"}`}>{a} → {b}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-[13px] text-t-ink-2"><span className="mr-3 inline-flex items-center gap-1"><span className="size-3 rounded-full border-2 border-t-ink-3" />First week</span><span className="inline-flex items-center gap-1"><span className="size-3 rounded-full bg-t-accent" />Latest week</span></p>
    </div>
  );
}

/* ---------- What to do ---------- */

export function BriefRecommendations() {
  const { href } = useStudy();
  const { attention } = useOverview();
  return (
    <div className="t-anim-page max-w-3xl">
      <BriefHead kicker="What to do" title="Three things for this morning" dek="Rule-based signals from synthetic records. Each needs a person to decide."><StateMark state="ESTIMATE" label="Planning estimates" /></BriefHead>
      <ol className="grid gap-8">{(ok(attention) ?? []).map((a, i) => (
        <li key={a.id} className="t-anim-page grid grid-cols-[4rem_minmax(0,1fr)] gap-3" style={{ animationDelay: `${i * 120}ms` }}>
          <span className="t-display text-6xl leading-none text-t-accent">{i + 1}</span>
          <div><StateMark state={a.state} variant="text" /><h2 className="t-display text-3xl leading-tight">{a.title}</h2><p className="mt-1 text-[17px] text-t-ink-2">{a.detail}</p><Link href={href("product", a.productId)} className="mt-2 inline-flex min-h-11 items-center gap-1 font-semibold text-t-accent">Read the evidence <ArrowRight aria-hidden className="size-4" /></Link></div>
        </li>
      ))}</ol>
      <aside className="mt-10 border-y-2 border-t-ink py-4"><Kicker>On artificial intelligence</Kicker><p className="mt-1 text-[16px] text-t-ink-2">This edition uses deterministic local rules. Later stages may test demand forecasting, then a server-side assistant that cites the records it uses, then network matching with human approval. No external AI service is connected.</p></aside>
    </div>
  );
}

/* ---------- Sharing surplus ---------- */

export function BriefNetwork() {
  const n = useNetwork();
  const m = n.match;
  return (
    <div className="t-anim-page max-w-3xl">
      <BriefHead kicker="Feature · simulated" title="When one hospital’s surplus meets another’s shortage" dek="A walkthrough of a fictional match between two facilities. No stock moves."><StateMark state="SIMULATED" /></BriefHead>
      {!m ? <p className="text-t-ink-2">{queryMessage(n.matches)}</p> : (
        <>
          <p className="text-[18px] leading-relaxed">{m.senderFacility} holds <strong className="t-num">{m.senderUsableQuantity}</strong> {m.unitOfMeasure} of {m.productName}, <strong className="t-num">{m.senderSurplusQuantity}</strong> above its reserve. {m.receiverFacility} has asked for <strong className="t-num">{m.receiverRequestedQuantity}</strong>. The proposal: <strong className="t-num">{m.quantity}</strong>.</p>
          <p className="mt-3 text-[16px] text-t-ink-2">{m.rationale}</p>
          <ol className="mt-6 grid gap-0 border-y-2 border-t-ink" aria-label="Approval steps">{MATCH_STEPS.map((s, i) => { const r = !n.declined && n.stepIndex >= i; return <li key={s.status} aria-current={n.stepIndex === i ? "step" : undefined} className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-baseline gap-2 border-b border-t-line py-3 last:border-0"><span className="t-display text-2xl text-t-ink-3">{i + 1}</span><span><strong>{s.label}.</strong> <span className="text-t-ink-2">{s.detail}</span></span>{r ? <StateMark state="OK" label="Done" variant="text" /> : <span className="text-[13px] text-t-ink-3">Not yet</span>}</li>; })}</ol>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {m.status === "PROPOSED" && <button className={T_BTN_PRIMARY} disabled={n.busy} onClick={() => n.advance("UNDER_REVIEW")}>Start the review</button>}
            {m.status === "UNDER_REVIEW" && <><button className={T_BTN_PRIMARY} disabled={n.busy} onClick={() => n.advance("APPROVED")}>Record both approvals</button><button className={T_BTN_GHOST} disabled={n.busy} onClick={() => n.advance("DECLINED")}>Decline</button></>}
            {m.status === "APPROVED" && <button className={T_BTN_PRIMARY} disabled={n.busy} onClick={() => n.advance("COMPLETED_SIMULATION")}>Simulate the receipt</button>}
            {n.declined && <StateMark state="STOCKOUT" label="Declined" />}
            <Notice message={n.message} />
          </div>
          <aside className="mt-8 bg-t-surface-2 p-5"><Kicker>The fine print</Kicker><ul className="mt-2 grid gap-2 text-[15px] text-t-ink-2">{m.limitations.map((l) => <li key={l}>{l}</li>)}<li>This is surplus-to-shortage sharing of usable supplies, not an ICU or surge-capacity tool.</li></ul></aside>
        </>
      )}
    </div>
  );
}

/* ---------- This edition ---------- */

export function BriefSettings() {
  const { facility, clock } = useStudy();
  const { profile, locations } = useSettingsData();
  const [msg, setMsg] = useState<string | null>(null);
  const p = ok(profile);
  return (
    <div className="t-anim-page max-w-3xl">
      <BriefHead kicker="About this edition" title="Masthead and housekeeping" />
      <div className="grid gap-10">
        <section><h2 className="t-display text-2xl">Editor</h2><p className="mb-3 text-t-ink-2">A local demo identity, not an account.</p>{p ? <p className="text-lg"><strong>{p.displayName}</strong>, {p.role}</p> : <WorkspaceForm onCreated={(nm) => setMsg(`A new edition for “${nm}” is ready.`)} />}{msg && <p role="status" className="mt-2 font-semibold text-t-ok-ink">{msg}</p>}</section>
        <section><h2 className="t-display text-2xl">Dateline</h2><p className="text-lg">{facility?.name}, <span className="t-num">{clock.status === "ok" ? fmtDay(clock.data.demoToday, { weekday: true, year: true }) : "…"}</span> (pinned demo date)</p></section>
        <section><h2 className="t-display mb-3 text-2xl">Rooms covered</h2><LocationForm /><p className="mt-3 text-t-ink-2">{(ok(locations) ?? []).map((l) => l.name).join(" · ")}</p></section>
        <section><h2 className="t-display mb-3 text-2xl">Archive</h2><p className="mb-3 text-t-ink-2">This theme keeps its own browser-only session from the synthetic seed.</p><BackupControls /></section>
      </div>
    </div>
  );
}

export function BriefNotFound() {
  const { href, pathname } = useStudy();
  return (
    <div className="t-anim-page max-w-2xl">
      <BriefHead kicker="Correction" title="This story has moved" dek={<>We couldn’t find <span className="t-num">{pathname}</span>. Try one of today’s sections.</>} />
      <ol className="grid gap-0 border-t-2 border-t-ink">{NAV_PAGES.map((p, i) => <li key={p.key}><Link href={href(p.key)} className="flex min-h-12 items-baseline gap-3 border-b border-t-line hover:text-t-accent"><span className="t-num w-6 text-t-ink-3">{i + 1}</span><span className="t-display text-xl">{p.label}</span></Link></li>)}</ol>
    </div>
  );
}

export { STATE_META, TONE_CLASS };
