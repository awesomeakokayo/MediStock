"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Activity, Boxes, ChartColumn, CircleCheck, Database, History, LayoutGrid, Lightbulb, Menu, Network, Plus, Search, Stethoscope, X } from "lucide-react";
import { useRecord } from "@/components/record/record-context";
import { fmtDay, ok, useSearch, useStudy, useTween } from "../shared/hooks";
import { KIND_BG, KIND_COLOR, KIND_ICON, Sheet, StateMark, T_BTN_GHOST, T_BTN_PRIMARY, useHotkey } from "../shared/primitives";
import { KIND_COPY, RECORD_KINDS, recordKey, useRecordFlow, useRecordParams, type RecordFlow } from "../shared/record-flow";
import { RecordFields, focusField } from "../shared/forms";
import { NAV_PAGES, type PageKey } from "../shared/theme-meta";

const ICON: Partial<Record<PageKey, typeof Boxes>> = { overview: LayoutGrid, inventory: Boxes, movements: History, equipment: Stethoscope, analytics: ChartColumn, recommendations: Lightbulb, network: Network, settings: Database };
const MODE: Partial<Record<PageKey, string>> = { overview: "Wall", inventory: "Stock", movements: "Feed", equipment: "Assets", analytics: "Trends", recommendations: "Alerts", network: "Network", settings: "System" };
const TABS: PageKey[] = ["overview", "inventory", "recommendations"];

export function PulseShell({ children }: { children: ReactNode }) {
  const { href, pathname, today, facilities, facility, select } = useStudy();
  const { openRecord } = useRecord();
  const [more, setMore] = useState(false);
  const active = (k: PageKey) => pathname.startsWith(href(k));
  return (
    <div className="min-h-dvh bg-t-bg text-[14px]">
      <a href="#p-main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[90] focus:bg-t-surface focus:p-2">Skip to content</a>
      <header className="sticky top-0 z-40 border-b border-t-line bg-t-bg/90 backdrop-blur">
        <div className="flex h-14 items-center gap-3 px-3 sm:px-5">
          <Link href={href("landing")} className="flex items-center gap-2 font-semibold tracking-tight"><span className="flex size-8 items-center justify-center rounded-t bg-t-accent-tint text-t-accent"><Activity aria-hidden className="size-4" /></span><span className="hidden sm:inline">medistock <span className="text-t-accent">Pulse</span></span></Link>
          <nav aria-label="Modes" className="hidden items-center gap-0.5 lg:flex">
            {NAV_PAGES.map((p) => (
              <Link key={p.key} href={href(p.key)} aria-current={active(p.key) ? "page" : undefined} className="relative rounded-t px-3 py-2 text-[13px] font-medium text-t-ink-2 hover:text-t-ink aria-[current=page]:text-t-ink">
                {MODE[p.key]}<span aria-hidden className={`absolute inset-x-3 -bottom-[9px] h-0.5 rounded-full bg-t-accent transition-transform duration-[var(--t-dur-2)] ${active(p.key) ? "scale-x-100" : "scale-x-0"}`} />
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <span className="t-num hidden rounded-t border border-t-line px-2 py-1 text-[11px] uppercase tracking-wider text-t-ink-2 md:inline">{today ? fmtDay(today, { weekday: true, year: true }) : "…"} · demo clock</span>
            <label className="hidden xl:block"><span className="sr-only">Facility</span><select value={facility?.id ?? ""} onChange={(e) => select(e.target.value)} className="h-9 max-w-[14rem] rounded-t border border-t-line bg-t-surface px-2 text-[13px]">{(ok(facilities) ?? []).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
            <PulseSearch />
            <button type="button" onClick={() => openRecord({ kind: "RECEIPT" })} className={`${T_BTN_PRIMARY} min-h-9 px-3`}><Plus aria-hidden className="size-4" /><span className="hidden sm:inline">Log event</span></button>
          </div>
        </div>
      </header>
      <div className="flex items-center gap-2 px-3 py-1.5 text-[11px] uppercase tracking-wider text-t-ink-3 sm:px-5"><span className="size-1.5 rounded-full bg-t-ok t-anim-ring" />Synthetic demo feed · {facility?.name ?? "…"}</div>
      <main id="p-main" className="px-3 pb-28 pt-1 sm:px-5 lg:pb-10">{children}</main>
      <nav aria-label="Modes" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-t-line bg-t-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        {TABS.map((k) => { const Icon = ICON[k]!; return <Link key={k} href={href(k)} aria-current={active(k) ? "page" : undefined} className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] text-t-ink-2 aria-[current=page]:text-t-accent"><Icon aria-hidden className="size-5" />{MODE[k]}</Link>; })}
        <button type="button" onClick={() => setMore(true)} aria-expanded={more} className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] text-t-ink-2"><Menu aria-hidden className="size-5" />More</button>
      </nav>
      {more && (
        <Sheet side="bottom" label="More modes" onClose={() => setMore(false)} className="rounded-t-[16px] border-t border-t-line bg-t-surface p-4 pb-[calc(env(safe-area-inset-bottom)+16px)]">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-t-line-strong" />
          <ul className="grid grid-cols-3 gap-2">{NAV_PAGES.map((p) => { const Icon = ICON[p.key]!; return <li key={p.key}><Link href={href(p.key)} onClick={() => setMore(false)} aria-current={active(p.key) ? "page" : undefined} className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-t border border-t-line text-[12px] aria-[current=page]:border-t-accent aria-[current=page]:text-t-accent"><Icon aria-hidden className="size-5" />{MODE[p.key]}</Link></li>; })}</ul>
          <label className="mt-3 grid gap-1 text-[12px] text-t-ink-2">Facility<select value={facility?.id ?? ""} onChange={(e) => select(e.target.value)} className="min-h-11 rounded-t border border-t-line bg-t-bg px-2 text-t-ink">{(ok(facilities) ?? []).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
        </Sheet>
      )}
      <PulseRecordController />
    </div>
  );
}

function PulseSearch() {
  const { href } = useStudy();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const { products } = useSearch(q);
  useHotkey((e) => e.key === "/" || (e.key === "k" && (e.metaKey || e.ctrlKey)), (e) => { e.preventDefault(); setOpen(true); requestAnimationFrame(() => input.current?.focus()); });
  return (
    <div className="relative">
      <button type="button" aria-label="Search" aria-expanded={open} onClick={() => { setOpen((v) => !v); requestAnimationFrame(() => input.current?.focus()); }} className="flex size-9 items-center justify-center rounded-t border border-t-line hover:border-t-line-strong"><Search aria-hidden className="size-4" /></button>
      {open && (
        <div className="t-anim-pop fixed inset-x-3 top-16 z-50 rounded-t-lg border border-t-line bg-t-surface p-2 shadow-t sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-96" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && products[0]) { router.push(href("product", products[0].productId)); setOpen(false); } }} placeholder="Search items… (Enter opens the first)" aria-label="Search items" className="h-11 w-full rounded-t border border-t-line bg-t-bg px-3 text-[16px] outline-none sm:text-sm" />
          <ul className="mt-1 max-h-72 overflow-y-auto">
            {products.map((p) => <li key={p.productId}><Link href={href("product", p.productId)} onClick={() => setOpen(false)} className="flex min-h-11 items-center gap-2 rounded-t px-2 hover:bg-t-surface-2"><span className="min-w-0 flex-1 truncate">{p.name}</span><StateMark state={p.state} variant="text" /><span className="t-num w-10 text-right text-t-ink-2">{p.usableQuantity}</span></Link></li>)}
            {products.length === 0 && <li className="p-3 text-t-ink-2">No match.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ---------- Record: console with before/after gauges ---------- */

function PulseRecordController() {
  const params = useRecordParams();
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(null), 4200); return () => window.clearTimeout(t); }, [toast]);
  return (
    <>
      {params && <PulseRecord key={recordKey(params)} params={params} onToast={setToast} />}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-[90] flex justify-center px-4 lg:bottom-6">
        {toast && <p className="t-anim-pop pointer-events-auto flex items-center gap-2 rounded-t border border-t-ok/50 bg-t-ok-tint px-4 py-2 text-t-ok-ink shadow-t"><CircleCheck aria-hidden className="size-4" />{toast}</p>}
      </div>
    </>
  );
}

function PulseRecord({ params, onToast }: { params: NonNullable<ReturnType<typeof useRecordParams>>; onToast: (m: string) => void }) {
  const flow = useRecordFlow(params);
  const ref = useRef<HTMLDivElement>(null);
  const { kind, status } = flow;
  const done = () => { if (status === "saved") onToast(flow.savedMessage); flow.close(); };
  return (
    <Sheet side="center" label={`Log event: ${KIND_COPY[kind].label}`} onClose={done} focusKey={status} initialFocus={status === "form" ? "[aria-checked=true]" : "[data-focus]"} className="!top-[4vh] max-h-[92dvh] !w-[min(860px,calc(100vw-24px))] overflow-hidden rounded-t-lg border border-t-line bg-t-surface shadow-t">
      <div className="flex items-center gap-3 border-b border-t-line px-5 py-3">
        <span className={`size-2 rounded-full ${status === "saved" ? "bg-t-ok t-anim-ring" : "bg-t-accent"}`} />
        <h2 data-focus={status === "saved" || undefined} tabIndex={-1} className="font-semibold outline-none">{status === "form" ? "Log an event" : status === "saved" ? (flow.planned ? "Plan logged, not committed" : "Event committed") : "Check the effect"}</h2>
        <ol aria-label="Steps" className="ml-4 hidden gap-1 sm:flex">{["Entry", "Effect", "Committed"].map((s, i) => { const on = i === 0 || (i === 1 && status !== "form") || (i === 2 && status === "saved"); return <li key={s} className={`h-1.5 w-10 rounded-full transition-colors duration-[var(--t-dur-2)] ${on ? "bg-t-accent" : "bg-t-line"}`}><span className="sr-only">{s}{on ? " (reached)" : ""}</span></li>; })}</ol>
        <button type="button" onClick={done} aria-label="Close" className="ml-auto flex size-9 items-center justify-center rounded-t hover:bg-t-surface-2"><X aria-hidden className="size-4" /></button>
      </div>
      <div ref={ref} className="min-h-0 flex-1 overflow-y-auto p-5">
        {status === "form" ? (
          <form onSubmit={(e) => e.preventDefault()} className="grid gap-5 md:grid-cols-[220px_minmax(0,1fr)]">
            <div role="radiogroup" aria-label="Event type" className="grid grid-cols-2 gap-2 md:grid-cols-1"
              onKeyDown={(e) => { const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0; if (!d) return; e.preventDefault(); const n = RECORD_KINDS[(RECORD_KINDS.indexOf(kind) + d + 6) % 6]; flow.switchKind(n); const group = e.currentTarget; requestAnimationFrame(() => (group.querySelector(`[data-kind="${n}"]`) as HTMLElement | null)?.focus()); }}>
              {RECORD_KINDS.map((k) => { const Icon = KIND_ICON[k]; return (
                <button key={k} type="button" role="radio" aria-checked={k === kind} tabIndex={k === kind ? 0 : -1} data-kind={k} onClick={() => flow.switchKind(k)} className="flex min-h-12 items-center gap-2 rounded-t border border-t-line px-3 text-left text-[13px] transition-[border-color,background-color] duration-[var(--t-dur-1)] aria-checked:border-t-accent aria-checked:bg-t-accent-tint">
                  <Icon aria-hidden className={`size-4 ${KIND_COLOR[k]}`} /><span><span className="block font-semibold">{KIND_COPY[k].short}</span><span className="block text-[11px] text-t-ink-2">{KIND_COPY[k].from} → {KIND_COPY[k].to}</span></span>
                </button>
              ); })}
            </div>
            <div><p className="mb-3 text-t-ink-2">{KIND_COPY[kind].effect}</p><RecordFields flow={flow} /></div>
          </form>
        ) : <PulseEffect flow={flow} />}
      </div>
      <div className="flex items-center gap-2 border-t border-t-line px-5 py-3">
        {status === "form" && <><button type="button" className={T_BTN_GHOST} onClick={done}>Cancel</button><button type="button" data-step="review" className={`${T_BTN_PRIMARY} ml-auto`} onClick={() => focusField(ref.current, flow.review())}>Check effect</button></>}
        {(status === "review" || status === "saving" || status === "error") && <><button type="button" className={T_BTN_GHOST} onClick={flow.back} disabled={status === "saving"}>Edit</button><button type="button" className={`${T_BTN_PRIMARY} ml-auto`} disabled={status === "saving" || flow.preview.status !== "ok" || (flow.preview.status === "ok" && !flow.preview.data.valid)} onClick={flow.confirm} data-step="confirm">{status === "saving" ? "Committing…" : flow.planned ? "Log as plan only" : "Commit event"}</button></>}
        {status === "saved" && <><button type="button" className={T_BTN_GHOST} onClick={flow.again}>Log another</button><button type="button" className={`${T_BTN_PRIMARY} ml-auto`} onClick={done}>Back to the wall</button></>}
      </div>
    </Sheet>
  );
}

function Gauge({ label, before, after, max, committed }: { label: string; before: number; after: number; max: number; committed: boolean }) {
  const shown = useTween(committed ? after : before, 600);
  const [go, setGo] = useState(false);
  useEffect(() => { const r = requestAnimationFrame(() => setGo(true)); return () => cancelAnimationFrame(r); }, []);
  const w = (v: number) => `${Math.max(1, Math.min(100, (v / Math.max(1, max)) * 100))}%`;
  return (
    <div>
      <div className="flex items-baseline justify-between text-[13px]"><span className="text-t-ink-2">{label}</span><span className="t-num font-semibold">{before} → <span className={after > before ? "text-t-ok-ink" : after < before ? "text-t-warn-ink" : ""}>{committed ? shown : after}</span></span></div>
      <div className="relative mt-1 h-2.5 overflow-hidden rounded-full bg-t-surface-2" role="img" aria-label={`${label}: ${before} before, ${after} after`}>
        <span className="absolute inset-y-0 left-0 rounded-full bg-t-line-strong" style={{ width: w(before) }} />
        <span className="absolute inset-y-0 left-0 rounded-full bg-t-accent transition-[width] duration-[var(--t-dur-3)]" style={{ width: go ? w(after) : w(before), opacity: 0.85 }} />
      </div>
    </div>
  );
}

function PulseEffect({ flow }: { flow: RecordFlow }) {
  const { preview, status, planned, kind, form } = flow;
  const pv = ok(preview);
  const max = pv ? Math.max(...pv.locations.flatMap((l) => [l.usableBefore, l.usableAfter]), pv.facilityUsableAfter, pv.facilityUsableBefore) : 1;
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <div className="grid content-start gap-3">
        <p data-focus={status !== "saved" || undefined} tabIndex={-1} className="text-[15px] font-semibold outline-none"><span className={`mr-2 inline-block size-2 rounded-full ${KIND_BG[kind]}`} />{KIND_COPY[kind].past} {form.quantity} {flow.unit} · {flow.productName}</p>
        <p className="text-t-ink-2">{flow.locName(form.locationId)}{(kind === "ISSUE" || kind === "RETURN") && ` → ${flow.locName(form.destinationId)}`} · <span className="t-num">{fmtDay(form.occurredAt || flow.today, { weekday: true })}</span></p>
        {planned && <p className="rounded-t border border-t-info/40 bg-t-info-tint p-3 text-t-info-ink"><StateMark state="PLANNED" variant="text" /> Dated after today: logged as a plan only. Stock changes when the delivery is counted in.</p>}
        {pv?.problems.map((p) => <p key={p.message} role="alert" className="rounded-t bg-t-crit-tint p-2 text-t-crit-ink">{p.message}</p>)}
        {flow.saveError && <p role="alert" className="rounded-t bg-t-crit-tint p-2 text-t-crit-ink">{flow.saveError}</p>}
        {status === "saved" && <p className="t-anim-pop rounded-t border border-t-ok/40 bg-t-ok-tint p-3 text-t-ok-ink">{flow.savedMessage}</p>}
      </div>
      <div className="grid content-start gap-3 rounded-t border border-t-line bg-t-bg p-4">
        <p className="text-[11px] uppercase tracking-wider text-t-ink-3">Effect (service preview)</p>
        {pv ? <>
          <Gauge label="Facility usable" before={pv.facilityUsableBefore} after={pv.facilityUsableAfter} max={max} committed={status === "saved" && !planned} />
          {pv.locations.map((l) => <Gauge key={l.locationId} label={l.locationName} before={l.usableBefore} after={l.usableAfter} max={max} committed={status === "saved" && !planned} />)}
          <ul className="mt-1 grid gap-1 border-t border-t-line pt-2 text-[13px]">{pv.impacts.map((m) => <li key={m.label} className="flex justify-between gap-2"><span className="text-t-ink-2">{m.label}</span><span className="t-num">{m.before} → <strong className={m.better ? "text-t-ok-ink" : ""}>{m.after}</strong></span></li>)}</ul>
        </> : <p className="text-t-ink-2">{preview.status === "error" ? preview.message : "Computing effect…"}</p>}
      </div>
    </div>
  );
}

export function Tile({ title, children, className = "", action }: { title?: ReactNode; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section className={`min-w-0 rounded-t-lg border border-t-line bg-t-surface p-4 ${className}`}>
      {(title || action) && <div className="mb-3 flex items-center gap-2"><h2 className="text-[12px] font-semibold uppercase tracking-wider text-t-ink-2">{title}</h2><div className="ml-auto">{action}</div></div>}
      {children}
    </section>
  );
}

export function PulseHead({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="mb-4 flex flex-wrap items-center gap-3"><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1><div className="ml-auto flex flex-wrap items-center gap-2">{children}</div></div>;
}
