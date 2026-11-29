"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Boxes, ChartColumn, CircleCheck, Database, History, Lightbulb, Map, MapPin, Menu, Navigation, Network, Plus, Search, Stethoscope, X } from "lucide-react";
import { useRecord } from "@/components/record/record-context";
import { fmtDay, ok, useMediaQueryish, useSearch, useStudy } from "./util";
import { KIND_COLOR, KIND_ICON, Sheet, StateMark, T_BTN_GHOST, T_BTN_PRIMARY } from "../shared/primitives";
import { KIND_COPY, RECORD_KINDS, recordKey, useRecordFlow, useRecordParams, type RecordFlow } from "../shared/record-flow";
import { RecordFields, focusField } from "../shared/forms";
import { NAV_PAGES, type PageKey } from "../shared/theme-meta";

const ICON: Partial<Record<PageKey, typeof Boxes>> = { overview: Navigation, inventory: Boxes, movements: History, equipment: Stethoscope, analytics: ChartColumn, recommendations: Lightbulb, network: Network, settings: Database };
const LABEL: Partial<Record<PageKey, string>> = { overview: "Today", inventory: "Stock", movements: "Journeys", equipment: "Equipment", analytics: "Trends", recommendations: "Next steps", network: "Network", settings: "Settings" };
const TABS: PageKey[] = ["overview", "inventory", "recommendations"];

export function RouteShell({ children }: { children: ReactNode }) {
  const { href, pathname, facility, facilities, select } = useStudy();
  const { openRecord } = useRecord();
  const [more, setMore] = useState(false);
  const [search, setSearch] = useState(false);
  const active = (k: PageKey) => pathname.startsWith(href(k));
  return (
    <div className="min-h-dvh bg-t-bg text-[15px] lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <a href="#r-main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[90] focus:bg-t-surface focus:p-2">Skip to content</a>
      <aside className="sticky top-0 hidden h-dvh flex-col gap-1 border-r border-t-line bg-t-surface p-4 lg:flex">
        <Link href={href("landing")} className="mb-4 flex items-center gap-2 px-2"><span className="flex size-9 items-center justify-center rounded-full bg-t-accent text-t-accent-ink"><Map aria-hidden className="size-5" /></span><span className="t-display text-lg font-bold">Route</span></Link>
        <nav aria-label="Main" className="grid gap-1">
          {NAV_PAGES.map((p) => { const Icon = ICON[p.key]!; return <Link key={p.key} href={href(p.key)} aria-current={active(p.key) ? "page" : undefined} className="flex min-h-12 items-center gap-3 rounded-full px-4 font-semibold text-t-ink-2 transition-colors duration-[var(--t-dur-1)] hover:bg-t-surface-2 aria-[current=page]:bg-t-accent-tint aria-[current=page]:text-t-accent"><Icon aria-hidden className="size-5" />{LABEL[p.key]}</Link>; })}
        </nav>
        <button type="button" onClick={() => openRecord({ kind: "RECEIPT" })} className={`${T_BTN_PRIMARY} mt-4 min-h-12 rounded-full`}><Plus aria-hidden className="size-5" />Record a movement</button>
        <label className="mt-auto grid gap-1 px-2 text-[12px] text-t-ink-2">Facility<select value={facility?.id ?? ""} onChange={(e) => select(e.target.value)} className="min-h-11 rounded-full border border-t-line bg-t-bg px-3 text-[14px] text-t-ink">{(ok(facilities) ?? []).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-t-line bg-t-surface/95 px-3 backdrop-blur sm:px-5">
          <Link href={href("landing")} className="flex size-9 items-center justify-center rounded-full bg-t-accent text-t-accent-ink lg:hidden" aria-label="Route home"><Map aria-hidden className="size-5" /></Link>
          <span className="flex min-w-0 items-center gap-1 rounded-full bg-t-surface-2 px-3 py-1.5 text-[13px] font-semibold"><MapPin aria-hidden className="size-4 shrink-0 text-t-accent" /><span className="truncate">{facility?.name ?? "…"}</span></span>
          <span className="hidden text-[12px] text-t-ink-3 sm:inline">Synthetic demo</span>
          <button type="button" onClick={() => setSearch(true)} aria-label="Search items" className="ml-auto flex size-11 items-center justify-center rounded-full hover:bg-t-surface-2"><Search aria-hidden className="size-5" /></button>
        </header>
        <main id="r-main" className="px-3 pb-32 pt-4 sm:px-5 lg:pb-10">{children}</main>
      </div>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 items-end border-t border-t-line bg-t-surface px-2 pb-[env(safe-area-inset-bottom)] lg:hidden">
        {TABS.slice(0, 2).map((k) => <TabLink key={k} k={k} on={active(k)} />)}
        <button type="button" onClick={() => openRecord({ kind: "RECEIPT" })} aria-label="Record a movement" className="mx-auto -mt-5 mb-2 flex size-14 items-center justify-center rounded-full bg-t-accent text-t-accent-ink shadow-t"><Plus aria-hidden className="size-6" /></button>
        <TabLink k={TABS[2]} on={active(TABS[2])} />
        <button type="button" onClick={() => setMore(true)} aria-expanded={more} className="flex min-h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-t-ink-2"><Menu aria-hidden className="size-5" />More</button>
      </nav>
      {more && (
        <Sheet side="bottom" label="More" onClose={() => setMore(false)} className="rounded-t-[28px] bg-t-surface p-5 pb-[calc(env(safe-area-inset-bottom)+20px)] shadow-t">
          <span aria-hidden className="mx-auto mb-4 block h-1.5 w-12 rounded-full bg-t-line-strong" />
          <ul className="grid gap-1">{NAV_PAGES.map((p) => { const Icon = ICON[p.key]!; return <li key={p.key}><Link href={href(p.key)} onClick={() => setMore(false)} aria-current={active(p.key) ? "page" : undefined} className="flex min-h-12 items-center gap-3 rounded-full px-4 font-semibold aria-[current=page]:bg-t-accent-tint aria-[current=page]:text-t-accent"><Icon aria-hidden className="size-5" />{LABEL[p.key]}</Link></li>; })}</ul>
          <label className="mt-3 grid gap-1 text-[12px] text-t-ink-2">Facility<select value={facility?.id ?? ""} onChange={(e) => select(e.target.value)} className="min-h-12 rounded-full border border-t-line px-4 text-[16px] text-t-ink">{(ok(facilities) ?? []).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
        </Sheet>
      )}
      {search && <SearchSheet onClose={() => setSearch(false)} />}
      <RouteRecordController />
    </div>
  );
}

function TabLink({ k, on }: { k: PageKey; on: boolean }) {
  const { href } = useStudy();
  const Icon = ICON[k]!;
  return <Link href={href(k)} aria-current={on ? "page" : undefined} className="flex min-h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold text-t-ink-2 aria-[current=page]:text-t-accent"><Icon aria-hidden className="size-5" />{LABEL[k]}</Link>;
}

function SearchSheet({ onClose }: { onClose: () => void }) {
  const { href } = useStudy();
  const [q, setQ] = useState("");
  const { products } = useSearch(q);
  return (
    <Sheet side="top" label="Search items" onClose={onClose} initialFocus="input" className="mx-auto w-full max-w-xl rounded-b-[24px] bg-t-surface p-4 shadow-t">
      <div className="flex items-center gap-2"><Search aria-hidden className="size-5 text-t-ink-2" /><input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search items" placeholder="Where is…" className="min-h-12 flex-1 bg-transparent text-[18px] outline-none" /><button type="button" onClick={onClose} aria-label="Close search" className="flex size-11 items-center justify-center rounded-full hover:bg-t-surface-2"><X aria-hidden className="size-5" /></button></div>
      <ul className="mt-2 max-h-[60vh] overflow-y-auto">{products.map((p) => <li key={p.productId}><Link href={href("product", p.productId)} onClick={onClose} className="flex min-h-14 items-center gap-3 rounded-[14px] px-3 hover:bg-t-surface-2"><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{p.name}</span><span className="text-[13px] text-t-ink-2">{p.locationCount} places · {p.usableQuantity} {p.unitOfMeasure}</span></span><StateMark state={p.state} /></Link></li>)}</ul>
    </Sheet>
  );
}

/* ---------- Record: step-by-step wizard in a sheet ---------- */

function RouteRecordController() {
  const params = useRecordParams();
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(null), 4500); return () => window.clearTimeout(t); }, [toast]);
  return (
    <>
      {params && <RouteRecord key={recordKey(params)} params={params} onToast={setToast} />}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-[90] flex justify-center px-4 lg:bottom-6">
        {toast && <p className="t-anim-pop pointer-events-auto flex items-center gap-2 rounded-full bg-t-ink px-5 py-3 text-t-surface shadow-t"><CircleCheck aria-hidden className="size-5 text-t-ok-tint" />{toast}</p>}
      </div>
    </>
  );
}

function RouteRecord({ params, onToast }: { params: NonNullable<ReturnType<typeof useRecordParams>>; onToast: (m: string) => void }) {
  const flow = useRecordFlow(params);
  const wide = useMediaQueryish("(min-width: 1024px)");
  const ref = useRef<HTMLDivElement>(null);
  const prefilled = !!(params.productId && params.locationId);
  const [step, setStep] = useState<1 | 2>(prefilled ? 2 : 1);
  const { kind, status } = flow;
  const done = () => { if (status === "saved") onToast(flow.savedMessage); flow.close(); };
  const n = status === "form" ? step : status === "saved" ? 4 : 3;
  const titles = ["What happened?", "Details", "Check the route", flow.planned ? "Plan noted" : "Recorded"];
  return (
    <Sheet side={wide ? "right" : "bottom"} label={`Record: ${titles[n - 1]}`} onClose={done} focusKey={`${status}-${step}`} initialFocus={n === 1 ? "[aria-checked=true]" : "[data-focus]"} className={`bg-t-surface shadow-t ${wide ? "" : "rounded-t-[28px]"}`}>
      {!wide && <span aria-hidden className="mx-auto mt-2 block h-1.5 w-12 shrink-0 rounded-full bg-t-line-strong" />}
      <div className="flex items-center gap-2 px-5 pb-2 pt-3">
        {n === 2 && !prefilled ? <button type="button" onClick={() => setStep(1)} aria-label="Back to type" className="flex size-11 items-center justify-center rounded-full hover:bg-t-surface-2"><ArrowLeft aria-hidden className="size-5" /></button> : null}
        <div className="min-w-0"><p className="text-[12px] font-semibold text-t-ink-2">Step {n} of 4</p><h2 data-focus={n !== 1 || undefined} tabIndex={-1} className="t-display text-xl font-bold outline-none">{titles[n - 1]}</h2></div>
        <button type="button" onClick={done} aria-label="Close" className="ml-auto flex size-11 items-center justify-center rounded-full hover:bg-t-surface-2"><X aria-hidden className="size-5" /></button>
      </div>
      <div className="mx-5 mb-2 h-1.5 overflow-hidden rounded-full bg-t-surface-2"><span className="block h-full rounded-full bg-t-accent transition-[width] duration-[var(--t-dur-3)]" style={{ width: `${n * 25}%` }} /></div>
      <div ref={ref} className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
        {n === 1 && (
          <div key="s1" role="radiogroup" aria-label="Movement type" className="t-anim-right grid grid-cols-2 gap-3"
            onKeyDown={(e) => { const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0; if (!d) return; e.preventDefault(); const nx = RECORD_KINDS[(RECORD_KINDS.indexOf(kind) + d + 6) % 6]; flow.switchKind(nx); const group = e.currentTarget; requestAnimationFrame(() => (group.querySelector(`[data-kind="${nx}"]`) as HTMLElement | null)?.focus()); }}>
            {RECORD_KINDS.map((k) => { const Icon = KIND_ICON[k]; return (
              <button key={k} type="button" role="radio" aria-checked={k === kind} tabIndex={k === kind ? 0 : -1} data-kind={k} onClick={() => { flow.switchKind(k); setStep(2); }} className="flex min-h-28 flex-col items-start justify-between rounded-[18px] border-2 border-t-line p-4 text-left transition-[border-color,transform] duration-[var(--t-dur-2)] active:scale-[0.98] aria-checked:border-t-accent aria-checked:bg-t-accent-tint">
                <Icon aria-hidden className={`size-6 ${KIND_COLOR[k]}`} /><span><span className="block font-bold">{KIND_COPY[k].label}</span><span className="text-[13px] text-t-ink-2">{KIND_COPY[k].from} → {KIND_COPY[k].to}</span></span>
              </button>
            ); })}
          </div>
        )}
        {n === 2 && <div key="s2" className="t-anim-right grid gap-4"><RouteStrip flow={flow} /><RecordFields flow={flow} columns={1} /></div>}
        {(n === 3 || n === 4) && <RouteReview flow={flow} />}
      </div>
      <div className="flex gap-2 border-t border-t-line px-5 py-3 pb-[calc(env(safe-area-inset-bottom)+12px)]">
        {n === 1 && <button type="button" className={`${T_BTN_PRIMARY} min-h-12 flex-1 rounded-full`} onClick={() => setStep(2)}>Continue with {KIND_COPY[kind].short.toLowerCase()}</button>}
        {n === 2 && <button type="button" data-step="review" className={`${T_BTN_PRIMARY} min-h-12 flex-1 rounded-full`} onClick={() => focusField(ref.current, flow.review())}>Check the route</button>}
        {n === 3 && <><button type="button" className={`${T_BTN_GHOST} min-h-12 rounded-full`} onClick={() => { flow.back(); setStep(2); }} disabled={status === "saving"}>Edit</button><button type="button" data-step="confirm" className={`${T_BTN_PRIMARY} min-h-12 flex-1 rounded-full`} disabled={status === "saving" || flow.preview.status !== "ok" || (flow.preview.status === "ok" && !flow.preview.data.valid)} onClick={flow.confirm}>{status === "saving" ? "Recording…" : flow.planned ? "Keep as a plan" : "Record it"}</button></>}
        {n === 4 && <><button type="button" className={`${T_BTN_GHOST} min-h-12 rounded-full`} onClick={() => { flow.again(); setStep(2); }}>Record another</button><button type="button" className={`${T_BTN_PRIMARY} min-h-12 flex-1 rounded-full`} onClick={done}>Done</button></>}
      </div>
    </Sheet>
  );
}

/** From → to strip that keeps the route of this movement in view. */
function RouteStrip({ flow, travel = false }: { flow: RecordFlow; travel?: boolean }) {
  const c = KIND_COPY[flow.kind];
  const from = flow.form.locationId ? flow.locName(flow.form.locationId) : c.from;
  const to = flow.kind === "ISSUE" || flow.kind === "RETURN" ? (flow.form.destinationId ? flow.locName(flow.form.destinationId) : c.to) : c.to;
  const start = flow.kind === "RECEIPT" ? "Supplier" : from;
  const end = flow.kind === "RECEIPT" ? from : to;
  return (
    <div className="rounded-[18px] bg-t-surface-2 p-4">
      <div className="relative flex items-center justify-between gap-2">
        <span className="z-10 flex flex-col items-start"><span className="size-4 rounded-full border-4 border-t-accent bg-t-surface" /><span className="mt-1 max-w-[9rem] truncate text-[13px] font-semibold">{start}</span></span>
        <span aria-hidden className="absolute left-2 right-2 top-2 h-1 rounded-full bg-[repeating-linear-gradient(90deg,var(--t-accent)_0_8px,transparent_8px_14px)] opacity-60" />
        {flow.form.quantity && <span aria-hidden className={`absolute top-[-4px] z-20 rounded-full bg-t-plan px-2 py-0.5 text-[12px] font-bold text-t-accent-ink transition-[left] ${travel ? "duration-[1200ms]" : "duration-[var(--t-dur-2)]"}`} style={{ left: travel ? "calc(100% - 48px)" : "8px" }}>{flow.form.quantity}</span>}
        <span className="z-10 flex flex-col items-end"><span className="size-4 rounded-full bg-t-accent" /><span className="mt-1 max-w-[9rem] truncate text-[13px] font-semibold">{end}</span></span>
      </div>
    </div>
  );
}

function RouteReview({ flow }: { flow: RecordFlow }) {
  const { preview, status, planned } = flow;
  const [travel, setTravel] = useState(false);
  useEffect(() => { const r = requestAnimationFrame(() => setTravel(status === "saved" && !planned)); return () => cancelAnimationFrame(r); }, [status, planned]);
  const pv = ok(preview);
  return (
    <div key="s3" className="t-anim-right grid gap-4">
      <RouteStrip flow={flow} travel={travel} />
      <p className="text-[14px]"><strong>{KIND_COPY[flow.kind].past} {flow.form.quantity} {flow.unit}</strong> of {flow.productName} on <span className="t-num">{fmtDay(flow.form.occurredAt || flow.today, { weekday: true })}</span>.</p>
      {planned && <p className="rounded-[14px] bg-t-info-tint p-3 text-t-info-ink"><StateMark state="PLANNED" variant="text" /> This delivery is in the future, so it stays a plan. Record the receipt when the boxes are counted in.</p>}
      {pv ? (
        <ol className="grid gap-2">
          {pv.locations.map((l, i) => <li key={l.locationId} className="t-anim-page flex min-h-14 items-center gap-3 rounded-[14px] border border-t-line px-4" style={{ animationDelay: `${i * 90}ms` }}><MapPin aria-hidden className="size-5 text-t-accent" /><span className="flex-1 font-semibold">{l.locationName}</span><span className="t-num text-t-ink-2">{l.usableBefore}</span><span aria-hidden>→</span><span className="t-num text-lg font-bold">{l.usableAfter}</span></li>)}
          {pv.impacts.map((m) => <li key={m.label} className="flex justify-between gap-2 px-1 text-[14px]"><span className="text-t-ink-2">{m.label}</span><span className="t-num">{m.before} → <strong className={m.better ? "text-t-ok-ink" : ""}>{m.after}</strong></span></li>)}
          {pv.problems.map((p) => <li key={p.message} role="alert" className="rounded-[14px] bg-t-crit-tint p-3 text-t-crit-ink">{p.message}</li>)}
        </ol>
      ) : <p className="text-t-ink-2">{preview.status === "error" ? preview.message : "Checking the route…"}</p>}
      {flow.saveError && <p role="alert" className="rounded-[14px] bg-t-crit-tint p-3 text-t-crit-ink">{flow.saveError}</p>}
      {status === "saved" && <p className="t-anim-pop flex items-start gap-2 rounded-[14px] bg-t-ok-tint p-3 text-t-ok-ink"><CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0" />{flow.savedMessage}</p>}
    </div>
  );
}

export function RouteHead({ title, sub, children }: { title: string; sub?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end gap-3">
      <div className="min-w-0"><h1 className="t-display text-[clamp(1.6rem,4vw,2.3rem)] font-bold leading-tight tracking-tight">{title}</h1>{sub && <p className="text-t-ink-2">{sub}</p>}</div>
      {children && <div className="ml-auto flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
