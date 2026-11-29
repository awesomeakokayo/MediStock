"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowRight, Check, Clock, Plus, Search, ShieldCheck, Stethoscope, Wrench, X } from "lucide-react";
import type { StockState } from "@/components/service-gateway/contract";
import { addDays, byDay, fmtDay, kindOf, locationLabel, MATCH_STEPS, MOVEMENT_FILTERS, movementSign, ok, queryMessage, useEquipment, useInventory, useMovements, useNetwork, useOverview, useSettingsData, useStudy, useTrends } from "../shared/hooks";
import { KIND_COLOR, KIND_ICON, Notice, StateMark, SyntheticTag, T_BTN_GHOST, T_BTN_PRIMARY, T_INPUT, useHotkey } from "../shared/primitives";
import { BackupControls, conditionLabel, CreateProductForm, EquipmentForm, LocationForm, MaintenanceForm, statusLabel, WorkspaceForm } from "../shared/forms";
import { KIND_COPY } from "../shared/record-flow";
import { NAV_PAGES } from "../shared/theme-meta";
import { CountdownStrip } from "./overview";
import { TriagePageHead } from "./shell";

/* ---------- Landing ---------- */

export function TriageLanding() {
  const { href, today } = useStudy();
  const { ranked } = useOverview();
  return (
    <div className="min-h-dvh bg-t-bg text-[14px]">
      <header className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-4 sm:px-6">
        <span className="flex size-8 items-center justify-center rounded-t bg-t-ink text-[11px] font-bold text-t-surface">MS</span><span className="font-semibold">medistock</span>
        <SyntheticTag className="ml-3 hidden sm:inline-flex" />
        <Link href={href("overview")} className={`${T_BTN_PRIMARY} ml-auto min-h-9`}>Open the queue <ArrowRight aria-hidden className="size-4" /></Link>
      </header>
      <main className="mx-auto grid max-w-6xl gap-10 px-4 pb-16 pt-8 sm:px-6 lg:grid-cols-[1fr_1.1fr] lg:pt-16">
        <div className="t-anim-page">
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-t-accent">Supply exceptions, first</p>
          <h1 className="mt-3 text-[clamp(2.2rem,5vw,3.6rem)] font-semibold leading-[1.02] tracking-tight">Start the shift with what will run out, not with a dashboard.</h1>
          <p className="mt-4 max-w-[52ch] text-t-ink-2">medistock ranks every item by when it runs out or expires, shows the records behind the forecast and lets you record the fix without leaving the keyboard.</p>
          <ul className="mt-6 grid gap-2 text-t-ink-2">
            {["Queue ordered by run-out date, not alphabet", "Every forecast traced to receipts, issues and recorded use", "⌘K for items, pages and the Record drawer"].map((t) => <li key={t} className="flex items-center gap-2"><Check aria-hidden className="size-4 text-t-ok" />{t}</li>)}
          </ul>
          <p className="mt-8 flex items-start gap-2 text-[12px] text-t-ink-2"><ShieldCheck aria-hidden className="mt-0.5 size-4" />Operational planning only: no diagnosis, prescribing or clinical records. All figures are synthetic demo data.</p>
        </div>
        <div className="t-anim-right rounded-t-lg border border-t-line bg-t-surface shadow-t" style={{ animationDelay: "120ms" }}>
          <div className="flex items-center gap-2 border-b border-t-line px-4 py-2.5"><span className="font-semibold">Today’s queue</span><span className="t-num text-t-ink-2">{today ? fmtDay(today, { weekday: true }) : ""}</span><SyntheticTag className="ml-auto" label="Live demo data" /></div>
          <ul className="divide-y divide-t-line">
            {ranked.slice(0, 5).map((f) => (
              <li key={f.productId}><Link href={href("product", f.productId)} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-2.5 hover:bg-t-surface-2"><span className="flex min-w-0 items-center gap-2"><StateMark state={f.state} variant="text" /><span className="truncate font-medium">{f.productName}</span></span><span className={`t-num text-[12px] ${f.runsOutOn ? "font-semibold text-t-crit-ink" : "text-t-ink-2"}`}>{f.runsOutOn ? `Out ${fmtDay(f.runsOutOn, { weekday: true })}` : `${f.daysOfCover}d`}</span>{today && <CountdownStrip f={f} cursor={0} today={today} />}</Link></li>
            ))}
          </ul>
        </div>
      </main>
    </div>
  );
}

/* ---------- Inventory ---------- */

const STATE_FILTERS: { key: string; label: string; states: StockState[] }[] = [
  { key: "all", label: "All", states: [] }, { key: "risk", label: "Low or out", states: ["LOW", "STOCKOUT"] }, { key: "exp", label: "Expiry", states: ["EXPIRING", "EXPIRED"] }, { key: "ok", label: "In stock", states: ["OK"] },
];

export function TriageInventory() {
  const { href } = useStudy();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [f, setF] = useState("all");
  const [loc, setLoc] = useState("");
  const [adding, setAdding] = useState(false);
  const [row, setRow] = useState(0);
  const { stock, all, locations } = useInventory({ search: q, states: STATE_FILTERS.find((s) => s.key === f)!.states, locationId: loc });
  const rows = ok(stock) ?? [];
  const counts = (states: StockState[]) => (ok(all) ?? []).filter((r) => !states.length || states.includes(r.state)).length;
  useHotkey((e) => (e.key === "j" || e.key === "k") && !document.querySelector("[role=dialog]"), (e) => setRow((r) => Math.max(0, Math.min(rows.length - 1, r + (e.key === "j" ? 1 : -1)))));
  return (
    <div className="t-anim-page">
      <TriagePageHead title="Stock" meta={<SyntheticTag />} actions={<button type="button" className={`${T_BTN_GHOST} min-h-9`} onClick={() => setAdding((v) => !v)}><Plus aria-hidden className="size-4" />Add item</button>} />
      {adding && <div className="t-anim-fade border-b border-t-line bg-t-surface p-4"><CreateProductForm onDone={() => setAdding(false)} /></div>}
      <div className="flex flex-wrap items-center gap-2 border-b border-t-line bg-t-surface px-3 py-2 sm:px-4">
        <label className="relative"><span className="sr-only">Search stock</span><Search aria-hidden className="absolute left-2 top-1/2 size-4 -translate-y-1/2 text-t-ink-2" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by name, code, category" className={`${T_INPUT} min-h-9 w-64 pl-8`} /></label>
        <div role="group" aria-label="State" className="flex flex-wrap gap-1">{STATE_FILTERS.map((s) => <button key={s.key} type="button" aria-pressed={f === s.key} onClick={() => setF(s.key)} className="min-h-9 rounded-t border border-t-line px-2.5 font-medium aria-pressed:border-t-accent aria-pressed:bg-t-accent-tint aria-pressed:text-t-accent">{s.label} <span className="t-num text-t-ink-3">{counts(s.states)}</span></button>)}</div>
        <label className="ml-auto flex items-center gap-2 text-t-ink-2">Location<select value={loc} onChange={(e) => setLoc(e.target.value)} className="min-h-9 rounded-t border border-t-line-strong bg-t-surface px-2"><option value="">All</option>{(ok(locations) ?? []).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
      </div>
      {stock.status !== "ok" ? <p className="p-4 text-t-ink-2">{queryMessage(stock)}</p> : (
        <div className="bg-t-surface">
          <table className="hidden w-full text-left md:table">
            <thead className="text-[11px] uppercase tracking-wide text-t-ink-2"><tr className="border-b border-t-line"><th className="px-4 py-2">Item</th><th className="px-3 py-2">State</th><th className="px-3 py-2 text-right">Usable</th><th className="px-3 py-2 text-right">Reorder at</th><th className="px-3 py-2 text-right">Cover</th><th className="px-3 py-2">Next expiry</th><th className="px-3 py-2 text-right">Locations</th></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.productId} onClick={() => router.push(href("product", r.productId))} aria-selected={i === row} className="cursor-pointer border-b border-t-line hover:bg-t-surface-2 aria-selected:bg-t-accent-tint">
                  <td className="px-4 py-2"><Link href={href("product", r.productId)} className="font-semibold hover:underline">{r.name}</Link><span className="t-num ml-2 text-[11px] text-t-ink-3">{r.localCode}</span></td>
                  <td className="px-3 py-2"><StateMark state={r.state} variant="text" /></td>
                  <td className="t-num px-3 py-2 text-right font-semibold">{r.usableQuantity} <span className="font-normal text-t-ink-3">{r.unitOfMeasure}</span></td>
                  <td className="t-num px-3 py-2 text-right text-t-ink-2">{r.reorderPoint ?? "–"}</td>
                  <td className={`t-num px-3 py-2 text-right ${r.daysOfCover !== null && r.daysOfCover < 7 ? "font-semibold text-t-crit-ink" : ""}`}>{r.daysOfCover === null ? "–" : `${r.daysOfCover}d`}</td>
                  <td className="t-num px-3 py-2">{r.nextExpiry ? fmtDay(r.nextExpiry.expiryDate, { year: true }) : "–"}</td>
                  <td className="t-num px-3 py-2 text-right">{r.locationCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <ul className="divide-y divide-t-line md:hidden">
            {rows.map((r) => <li key={r.productId}><Link href={href("product", r.productId)} className="flex min-h-14 items-center gap-3 px-3 py-2"><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{r.name}</span><StateMark state={r.state} variant="text" /></span><span className="t-num text-right"><span className="block font-semibold">{r.usableQuantity}</span><span className="text-[11px] text-t-ink-2">{r.daysOfCover ?? "–"}d cover</span></span></Link></li>)}
          </ul>
          {rows.length === 0 && <p className="p-4 text-t-ink-2">No items match. Clear a filter to see more.</p>}
        </div>
      )}
    </div>
  );
}

/* ---------- Movements: log viewer ---------- */

export function TriageMovements() {
  const { today } = useStudy();
  const [f, setF] = useState("all");
  const rows = useMovements(f);
  const list = ok(rows) ?? [];
  const perDay = useMemo(() => {
    if (!today) return [];
    return Array.from({ length: 28 }, (_, i) => { const d = addDays(today, i - 27); return { d, n: list.filter((r) => r.occurredAt.slice(0, 10) === d).length }; });
  }, [list, today]);
  const peak = Math.max(1, ...perDay.map((p) => p.n));
  return (
    <div className="t-anim-page">
      <TriagePageHead title="Ledger" meta={<SyntheticTag />} />
      <div className="border-b border-t-line bg-t-surface px-3 py-2 sm:px-4">
        <div role="tablist" aria-label="Movement type" className="flex flex-wrap gap-1">
          {MOVEMENT_FILTERS.map((m) => { const Icon = m.kind ? KIND_ICON[m.kind] : null; return <button key={m.key} role="tab" aria-selected={f === m.key} onClick={() => setF(m.key)} className="inline-flex min-h-9 items-center gap-1.5 rounded-t px-2.5 font-medium text-t-ink-2 aria-selected:bg-t-surface-2 aria-selected:text-t-ink">{Icon && <Icon aria-hidden className={`size-3.5 ${KIND_COLOR[m.kind!]}`} />}{m.label}</button>; })}
        </div>
        <div className="mt-2 flex h-12 items-end gap-[2px]" role="img" aria-label={`Movements per day over 28 days, filter ${f}`}>
          {perDay.map((p) => <span key={p.d} title={`${fmtDay(p.d)}: ${p.n}`} className="flex-1 rounded-t-[1px] bg-t-accent/60 transition-[height] duration-[var(--t-dur-3)]" style={{ height: `${Math.max(2, (p.n / peak) * 100)}%` }} />)}
        </div>
      </div>
      {rows.status !== "ok" ? <p className="p-4 text-t-ink-2">{queryMessage(rows)}</p> : (
        <div className="overflow-x-auto bg-t-surface">
          <table className="w-full min-w-[720px] text-left">
            <thead className="text-[11px] uppercase tracking-wide text-t-ink-2"><tr className="border-b border-t-line"><th className="px-4 py-2">Date</th><th className="px-3 py-2">Type</th><th className="px-3 py-2">Item</th><th className="px-3 py-2">Where</th><th className="px-3 py-2 text-right">Qty</th><th className="px-3 py-2">By</th></tr></thead>
            <tbody className="t-stagger">
              {list.map((r, i) => { const K = kindOf(r.type); const Icon = KIND_ICON[K]; return (
                <tr key={r.id} style={{ ["--i" as string]: Math.min(i, 12) }} className="t-anim-fade border-b border-t-line">
                  <td className="t-num px-4 py-1.5 text-t-ink-2">{r.occurredAt.slice(0, 10)}</td>
                  <td className="px-3 py-1.5"><span className="inline-flex items-center gap-1.5"><Icon aria-hidden className={`size-3.5 ${KIND_COLOR[K]}`} />{KIND_COPY[K].past}</span></td>
                  <td className="px-3 py-1.5 font-medium">{r.productName}{r.batchNumber && <span className="t-num ml-1 text-[11px] text-t-ink-3">{r.batchNumber}</span>}</td>
                  <td className="px-3 py-1.5 text-t-ink-2">{r.locationName}{r.counterpartLocationName ? ` → ${r.counterpartLocationName}` : ""}</td>
                  <td className="t-num px-3 py-1.5 text-right font-semibold">{movementSign(r) > 0 ? "+" : "−"}{r.quantity}</td>
                  <td className="px-3 py-1.5 text-t-ink-2">{r.createdByLabel ?? "–"}</td>
                </tr>
              ); })}
            </tbody>
          </table>
          {list.length === 0 && <p className="p-4 text-t-ink-2">No movements of this type yet.</p>}
        </div>
      )}
    </div>
  );
}

/* ---------- Equipment ---------- */

export function TriageEquipment() {
  const { today } = useStudy();
  const eq = useEquipment();
  const [adding, setAdding] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [maint, setMaint] = useState(false);
  const assets = ok(eq.assets) ?? [];
  const locs = ok(eq.locations) ?? [];
  const asset = assets.find((a) => a.id === sel) ?? null;
  return (
    <div className="t-anim-page">
      <TriagePageHead title="Assets" meta={<SyntheticTag label="Saved in this theme’s session" />} actions={<button type="button" className={`${T_BTN_PRIMARY} min-h-9`} onClick={() => setAdding((v) => !v)}><Plus aria-hidden className="size-4" />Register asset</button>} />
      {adding && today && <div className="t-anim-fade border-b border-t-line bg-t-surface p-4"><EquipmentForm today={today} onDone={() => setAdding(false)} /></div>}
      <div className="px-4 pt-3"><Notice message={eq.message} /></div>
      {eq.assets.status === "ok" && assets.length === 0 ? (
        <div className="m-4 grid justify-items-start gap-2 rounded-t border border-dashed border-t-line-strong bg-t-surface p-6">
          <Stethoscope aria-hidden className="size-6 text-t-ink-2" /><h2 className="font-semibold">No assets registered in this session</h2>
          <p className="text-t-ink-2">Equipment is tracked separately from consumable stock. Register one, or add three labelled synthetic assets to explore the flow.</p>
          <button type="button" className={T_BTN_GHOST} onClick={() => today && eq.addSamples(today)}>Add 3 synthetic demo assets</button>
        </div>
      ) : (
        <div className="grid lg:grid-cols-[minmax(0,1fr)_360px]">
          <ul className="divide-y divide-t-line border-y border-t-line bg-t-surface">
            {assets.map((a) => { const overdue = !!a.maintenanceDueAt && !!today && a.maintenanceDueAt < today; return (
              <li key={a.id}><button type="button" aria-pressed={a.id === sel} onClick={() => { setSel(a.id); setMaint(false); }} className="grid w-full grid-cols-[minmax(0,1fr)_auto] gap-1 px-4 py-2.5 text-left hover:bg-t-surface-2 aria-pressed:bg-t-accent-tint">
                <span className="truncate font-semibold">{a.name} <span className="t-num text-[11px] font-normal text-t-ink-3">{a.assetTag}</span></span>
                <span className="text-right text-t-ink-2">{locationLabel(a.locationId, locs)}</span>
                <span className="flex flex-wrap gap-2 text-[12px]"><StateMark state={a.condition === "GOOD" ? "OK" : a.condition === "NEEDS_REPAIR" ? "LOW" : "STOCKOUT"} label={conditionLabel(a.condition)} variant="text" /><span className="text-t-ink-2">{statusLabel(a.status)}</span></span>
                <span className={`t-num text-right text-[12px] ${overdue ? "font-semibold text-t-crit-ink" : "text-t-ink-2"}`}>{a.maintenanceDueAt ? `${overdue ? "Overdue " : "Due "}${fmtDay(a.maintenanceDueAt)}` : "No service date"}</span>
              </button></li>
            ); })}
          </ul>
          <aside className="border-t border-t-line bg-t-surface p-4 lg:border-l lg:border-t-0">
            {asset ? (
              <div key={asset.id} className="t-anim-right grid gap-3">
                <h2 className="text-[16px] font-semibold">{asset.name}</h2>
                <label className="grid gap-1">Location<select className={T_INPUT} value={asset.locationId} onChange={(e) => eq.run(() => eq.update.run!(asset.id, { locationId: e.target.value }, "Moved by local demo user"), "Location updated.")}>{locs.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
                <label className="grid gap-1">Status<select className={T_INPUT} value={asset.status} onChange={(e) => eq.run(() => eq.update.run!(asset.id, { status: e.target.value as typeof asset.status }), "Status updated.")}>{["AVAILABLE", "IN_USE", "MAINTENANCE", "RETIRED"].map((s) => <option key={s} value={s}>{statusLabel(s as typeof asset.status)}</option>)}</select></label>
                {maint && today ? <MaintenanceForm assetId={asset.id} today={today} onDone={(saved) => { setMaint(false); if (saved) eq.setMessage({ tone: "ok", text: "Maintenance logged." }); }} /> : <button type="button" className={T_BTN_GHOST} onClick={() => setMaint(true)}><Wrench aria-hidden className="size-4" />Log maintenance</button>}
                <h3 className="mt-2 text-[11px] font-semibold uppercase tracking-wide text-t-ink-2">Activity</h3>
                <ul className="grid gap-1 text-[12px]">{(ok(eq.events) ?? []).filter((e) => e.assetId === asset.id).map((e) => <li key={e.id} className="flex gap-2"><Clock aria-hidden className="mt-0.5 size-3.5 text-t-ink-3" /><span>{e.summary} <span className="t-num text-t-ink-3">{e.occurredAt.slice(0, 10)}</span></span></li>)}</ul>
              </div>
            ) : <p className="text-t-ink-2">Select an asset to change its location or status, or to log maintenance.</p>}
          </aside>
        </div>
      )}
    </div>
  );
}

/* ---------- Analytics: small multiples with location filter ---------- */

export function TriageAnalytics() {
  const { all, locations } = useInventory({});
  const products = ok(all) ?? [];
  const ids = useMemo(() => products.map((p) => p.productId), [products]);
  const trends = useTrends(ids);
  const locs = ok(locations) ?? [];
  const [loc, setLoc] = useState("");
  const [metric, setMetric] = useState<"used" | "share">("used");
  return (
    <div className="t-anim-page">
      <TriagePageHead title="Trends" meta={<SyntheticTag />} actions={<>
        <label className="flex items-center gap-2 text-t-ink-2">Location<select value={loc} onChange={(e) => setLoc(e.target.value)} className="min-h-9 rounded-t border border-t-line-strong bg-t-surface px-2"><option value="">All departments</option>{locs.filter((l) => l.type !== "CENTRAL_STORE").map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
        <div role="group" aria-label="Measure" className="flex rounded-t border border-t-line">{(["used", "share"] as const).map((m) => <button key={m} type="button" aria-pressed={metric === m} onClick={() => setMetric(m)} className="min-h-9 px-2.5 font-medium aria-pressed:bg-t-accent-tint aria-pressed:text-t-accent">{m === "used" ? "Units used" : "Change vs wk 1"}</button>)}</div>
      </>} />
      {!trends ? <p className="p-4 text-t-ink-2">Loading usage…</p> : (
        <div className="grid gap-px bg-t-line sm:grid-cols-2 xl:grid-cols-3">
          {products.map((p) => {
            const weeks = trends[p.productId]?.weeks ?? [];
            const vals = weeks.map((w) => (loc ? w.byLocation[loc] ?? w.byLocation[locationLabel(loc, locs)] ?? 0 : w.used));
            const base = vals[0] || 1;
            const shown = metric === "used" ? vals : vals.map((v) => Math.round(((v - base) / base) * 100));
            const peak = Math.max(1, ...shown.map((v) => Math.abs(v)));
            return (
              <section key={p.productId} className="bg-t-surface p-4" aria-label={`${p.name} usage`}>
                <div className="flex items-start justify-between gap-2"><h2 className="truncate font-semibold">{p.name}</h2><StateMark state={p.state} variant="text" /></div>
                <div className="mt-3 flex h-24 items-end gap-2" role="img" aria-label={weeks.map((w, i) => `${w.label}: ${shown[i]}${metric === "share" ? "%" : ""}`).join(", ")}>
                  {weeks.map((w, i) => <div key={w.label} className="flex flex-1 flex-col items-center justify-end gap-1"><span className="t-num text-[11px]">{shown[i]}{metric === "share" ? "%" : ""}</span><span className={`w-full rounded-t-[2px] transition-[height,background-color] duration-[var(--t-dur-3)] ${shown[i] < 0 ? "bg-t-ok" : i === weeks.length - 1 ? "bg-t-accent" : "bg-t-ink-3/40"}`} style={{ height: `${Math.max(3, (Math.abs(shown[i]) / peak) * 72)}px` }} /><span className="text-[10px] text-t-ink-2">{w.label.split("–")[0]}</span></div>)}
                </div>
                <p className="mt-2 text-[12px] text-t-ink-2">{loc ? locationLabel(loc, locs) : "All departments"} · {p.unitOfMeasure}</p>
              </section>
            );
          })}
        </div>
      )}
      <p className="p-4 text-[12px] text-t-ink-2">Only explicit consumption records count as use; an issue to a ward is not proof of use. Figures are synthetic demo data.</p>
    </div>
  );
}

/* ---------- Recommendations: actionable inbox ---------- */

export function TriageRecommendations() {
  const { href } = useStudy();
  const { attention, ranked } = useOverview();
  const [done, setDone] = useState<string[]>([]);
  const items = (ok(attention) ?? []).filter((a) => !done.includes(a.id));
  return (
    <div className="t-anim-page">
      <TriagePageHead title="Actions" meta={<><StateMark state="ESTIMATE" label="Rule-based planning estimates" variant="text" /><SyntheticTag /></>} />
      <div className="grid gap-4 p-3 sm:p-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-label="Signals">
          <ul className="divide-y divide-t-line rounded-t border border-t-line bg-t-surface">
            {items.map((a) => (
              <li key={a.id} className="t-anim-fade grid gap-2 p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><StateMark state={a.state} /><span className="font-semibold">{a.title}</span></div><p className="mt-1 text-t-ink-2">{a.detail}</p></div>
                <div className="flex gap-1"><Link href={href("product", a.productId)} className={`${T_BTN_PRIMARY} min-h-9`}>Review <ArrowRight aria-hidden className="size-4" /></Link><button type="button" className={`${T_BTN_GHOST} min-h-9`} aria-label={`Hide “${a.title}” for this visit`} onClick={() => setDone((d) => [...d, a.id])}><X aria-hidden className="size-4" /></button></div>
              </li>
            ))}
            {items.length === 0 && <li className="p-4 text-t-ink-2">Queue clear for this visit. Hidden signals return when you reload.</li>}
          </ul>
          <p className="mt-2 text-[12px] text-t-ink-2">Hiding a signal only affects this screen; it does not change any record.</p>
        </section>
        <aside className="grid content-start gap-3">
          <section className="rounded-t border border-t-line bg-t-surface p-3"><h2 className="mb-2 font-semibold">Cover ranking</h2><ol className="grid gap-1">{ranked.slice(0, 6).map((f, i) => <li key={f.productId} className="flex items-center gap-2"><span className="t-num w-4 text-t-ink-3">{i + 1}</span><Link href={href("product", f.productId)} className="flex min-h-10 min-w-0 flex-1 items-center truncate hover:underline">{f.productName}</Link><span className="t-num text-t-ink-2">{f.daysOfCover ?? "–"}d</span></li>)}</ol></section>
          <section className="rounded-t border border-t-line bg-t-surface p-3"><h2 className="mb-2 font-semibold">AI roadmap</h2><ol className="grid gap-2 text-[12px] text-t-ink-2">{[["Now", "Reliable ledger and rule-based forecasts (this demo)."], ["Phase 2", "Evaluate demand forecasting against recorded history."], ["Phase 3", "Server-side assistant that cites records. No model key in the browser."], ["Phase 4", "Network surplus matching with human approval."]].map(([k, v]) => <li key={k}><strong className="text-t-ink">{k}.</strong> {v}</li>)}</ol><p className="mt-2 text-[11px] text-t-ink-3">No external AI service is connected.</p></section>
        </aside>
      </div>
    </div>
  );
}

/* ---------- Network ---------- */

export function TriageNetwork() {
  const n = useNetwork();
  const m = n.match;
  return (
    <div className="t-anim-page">
      <TriagePageHead title="Resource network" meta={<StateMark state="SIMULATED" label="Simulated surplus match" />} />
      {!m ? <p className="p-4 text-t-ink-2">{n.matches.status === "ok" ? "No simulated match for this facility." : queryMessage(n.matches)}</p> : (
        <div className="grid gap-4 p-3 sm:p-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section className="rounded-t border border-t-line bg-t-surface">
            <div className="grid gap-px bg-t-line sm:grid-cols-[1fr_auto_1fr]">
              <div className="bg-t-surface p-4"><p className="text-[11px] uppercase tracking-wide text-t-ink-2">Surplus at</p><p className="font-semibold">{m.senderFacility}</p><p className="t-num text-t-ink-2">{m.senderUsableQuantity} usable · <span className="text-t-ok-ink">{m.senderSurplusQuantity} above reserve</span></p></div>
              <div className="flex items-center justify-center bg-t-surface px-4 py-2"><span className="t-num rounded-full bg-t-accent-tint px-3 py-1 font-semibold text-t-accent">{m.quantity} {m.unitOfMeasure} →</span></div>
              <div className="bg-t-surface p-4"><p className="text-[11px] uppercase tracking-wide text-t-ink-2">Requested by</p><p className="font-semibold">{m.receiverFacility}</p><p className="t-num text-t-ink-2">{m.receiverRequestedQuantity} requested</p></div>
            </div>
            <div className="p-4"><p className="font-semibold">{m.productName} <span className="t-num text-t-ink-3">{m.productCode}</span></p><p className="mt-1 text-t-ink-2">{m.rationale}</p></div>
            <ol aria-label="Approval steps" className="grid border-t border-t-line sm:grid-cols-4">
              {MATCH_STEPS.map((s, i) => { const reached = !n.declined && n.stepIndex >= i; return <li key={s.status} aria-current={n.stepIndex === i ? "step" : undefined} className={`border-b border-t-line p-3 sm:border-b-0 sm:border-r ${reached ? "bg-t-accent-tint" : ""}`}><p className="t-num text-[11px] text-t-ink-3">0{i + 1}</p><p className="font-semibold">{s.label}</p><p className="text-[12px] text-t-ink-2">{s.detail}</p></li>; })}
            </ol>
            <div className="flex flex-wrap items-center gap-2 border-t border-t-line p-4">
              {n.declined ? <StateMark state="STOCKOUT" label="Declined in simulation" /> : <StateMark state="SIMULATED" label={MATCH_STEPS[n.stepIndex]?.label} />}
              {m.status === "PROPOSED" && <button className={T_BTN_PRIMARY} disabled={n.busy} onClick={() => n.advance("UNDER_REVIEW")}>Start review</button>}
              {m.status === "UNDER_REVIEW" && <><button className={T_BTN_PRIMARY} disabled={n.busy} onClick={() => n.advance("APPROVED")}>Record both approvals</button><button className={T_BTN_GHOST} disabled={n.busy} onClick={() => n.advance("DECLINED")}>Decline</button></>}
              {m.status === "APPROVED" && <button className={T_BTN_PRIMARY} disabled={n.busy} onClick={() => n.advance("COMPLETED_SIMULATION")}>Simulate receipt</button>}
              <Notice message={n.message} />
            </div>
          </section>
          <aside className="rounded-t border border-t-line bg-t-surface p-4"><h2 className="mb-2 font-semibold">Limits of this demo</h2><ul className="grid gap-2 text-[12px] text-t-ink-2">{m.limitations.map((l) => <li key={l} className="flex gap-2"><ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-t-ok" />{l}</li>)}</ul><p className="mt-3 text-[12px] text-t-ink-2">Surplus-to-shortage coordination for usable supplies. Not an ICU or surge-capacity tool.</p></aside>
        </div>
      )}
    </div>
  );
}

/* ---------- Settings ---------- */

export function TriageSettings() {
  const { facility, clock } = useStudy();
  const { profile, locations } = useSettingsData();
  const [msg, setMsg] = useState<string | null>(null);
  const sections = [["profile", "Workspace"], ["locations", "Locations"], ["data", "Backup"], ["about", "About this data"]];
  const p = ok(profile);
  return (
    <div className="t-anim-page">
      <TriagePageHead title="Data" meta={<SyntheticTag />} />
      <div className="grid gap-6 p-3 sm:p-5 lg:grid-cols-[180px_minmax(0,720px)]">
        <nav aria-label="Settings sections" className="hidden lg:block"><ul className="sticky top-28 grid gap-1">{sections.map(([id, l]) => <li key={id}><a href={`#s-${id}`} className="block rounded-t px-2 py-1.5 text-t-ink-2 hover:bg-t-surface-2 hover:text-t-ink">{l}</a></li>)}</ul></nav>
        <div className="grid gap-4">
          <section id="s-profile" className="rounded-t border border-t-line bg-t-surface p-4"><h2 className="mb-1 font-semibold">Local workspace</h2><p className="mb-3 text-t-ink-2">A demo identity in this browser. Not an account, no sign-in, no security boundary.</p>
            {p ? <p><strong>{p.displayName}</strong> · {p.role}</p> : <WorkspaceForm onCreated={(n) => setMsg(`Workspace “${n}” created in this theme’s session.`)} />}
            {msg && <p role="status" className="mt-2 font-semibold text-t-ok-ink">{msg}</p>}
            <p className="mt-3 text-t-ink-2">Current facility: <strong className="text-t-ink">{facility?.name}</strong> · demo date <span className="t-num">{clock.status === "ok" ? fmtDay(clock.data.demoToday, { weekday: true, year: true }) : "…"}</span> (pinned)</p>
          </section>
          <section id="s-locations" className="rounded-t border border-t-line bg-t-surface p-4"><h2 className="mb-3 font-semibold">Facility locations</h2><LocationForm /><ul className="mt-3 grid gap-1 sm:grid-cols-2">{(ok(locations) ?? []).map((l) => <li key={l.id} className="flex justify-between rounded-t bg-t-bg px-2 py-1.5"><span>{l.name}</span><span className="text-[11px] text-t-ink-2">{l.type.replaceAll("_", " ").toLowerCase()}</span></li>)}</ul></section>
          <section id="s-data" className="rounded-t border border-t-line bg-t-surface p-4"><h2 className="mb-1 font-semibold">Backup and reset</h2><p className="mb-3 text-t-ink-2">This theme has its own isolated demo session. Reset returns it to the synthetic starting data.</p><BackupControls /></section>
          <section id="s-about" className="rounded-t border border-t-line bg-t-surface p-4"><h2 className="mb-1 font-semibold">About this data</h2><p className="text-t-ink-2">The Northgate scenario and the challenge research dataset are synthetic. Records you create stay in this browser’s IndexedDB. There is no backend, authentication or cloud sync in this build.</p></section>
        </div>
      </div>
    </div>
  );
}

/* ---------- Not found ---------- */

export function TriageNotFound() {
  const { href, pathname } = useStudy();
  return (
    <div className="t-anim-page mx-auto grid max-w-xl gap-3 p-6">
      <p className="t-num text-t-ink-3">404 · {pathname}</p>
      <h1 className="text-[22px] font-semibold">No page at this address</h1>
      <p className="text-t-ink-2">Press <kbd className="rounded border border-t-line px-1">Ctrl K</kbd> to search, or jump to:</p>
      <ul className="grid gap-1 sm:grid-cols-2">{NAV_PAGES.map((p) => <li key={p.key}><Link href={href(p.key)} className="flex min-h-10 items-center justify-between rounded-t border border-t-line bg-t-surface px-3 hover:border-t-accent">{p.label}<ArrowRight aria-hidden className="size-4 text-t-ink-3" /></Link></li>)}</ul>
    </div>
  );
}

export { byDay };
