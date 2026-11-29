"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, Boxes, Building2, ChartColumn, Check, ChevronDown, CircleCheck, CornerDownLeft, Database, History, LayoutDashboard, Lightbulb, Network, Plus, Search, Stethoscope, X } from "lucide-react";
import { useRecord } from "@/components/record/record-context";
import type { RecordKind } from "@/components/service-gateway/contract";
import { fmtDay, ok, useSearch, useStudy } from "../shared/hooks";
import { KIND_ICON, KIND_COLOR, Sheet, StateMark, SyntheticTag, T_BTN_GHOST, T_BTN_PRIMARY, useHotkey } from "../shared/primitives";
import { KIND_COPY, RECORD_KINDS, recordKey, useRecordFlow, useRecordParams, type RecordFlow } from "../shared/record-flow";
import { RecordFields, focusField } from "../shared/forms";
import { NAV_PAGES, type PageKey } from "../shared/theme-meta";

const ICONS: Partial<Record<PageKey, typeof Boxes>> = { overview: LayoutDashboard, inventory: Boxes, movements: History, equipment: Stethoscope, analytics: ChartColumn, recommendations: Lightbulb, network: Network, settings: Database };
const SHORT: Partial<Record<PageKey, string>> = { overview: "Queue", inventory: "Stock", movements: "Ledger", equipment: "Assets", analytics: "Trends", recommendations: "Actions", network: "Network", settings: "Data" };
const GO_KEYS: Record<string, PageKey> = { o: "overview", i: "inventory", m: "movements", e: "equipment", a: "analytics", r: "recommendations", n: "network", s: "settings" };

export function TriageShell({ children }: { children: ReactNode }) {
  const { href, pathname, facility } = useStudy();
  const router = useRouter();
  const { openRecord } = useRecord();
  const [palette, setPalette] = useState(false);
  const goPending = useRef(false);
  useHotkey((e) => (e.key === "k" && (e.metaKey || e.ctrlKey)) || e.key === "/", (e) => { e.preventDefault(); setPalette(true); });
  useHotkey((e) => !e.metaKey && !e.ctrlKey && !e.altKey && e.key.length === 1, (e) => {
    if (palette || document.querySelector("[role=dialog]")) return;
    if (goPending.current && GO_KEYS[e.key]) { goPending.current = false; router.push(href(GO_KEYS[e.key])); return; }
    if (e.key === "g") { goPending.current = true; window.setTimeout(() => (goPending.current = false), 900); return; }
    if (e.key === "c") openRecord({ kind: "RECEIPT" });
  });
  const active = (key: PageKey) => pathname.startsWith(href(key));
  const current = NAV_PAGES.find((p) => active(p.key));

  return (
    <div className="min-h-dvh text-[13px] lg:grid lg:grid-cols-[72px_minmax(0,1fr)]">
      <a href="#t-main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[90] focus:bg-t-surface focus:p-2">Skip to content</a>
      <nav aria-label="Main" className="sticky top-0 hidden h-dvh flex-col items-center gap-1 border-r border-t-line bg-t-surface py-3 lg:flex">
        <Link href={href("landing")} aria-label="medistock home" className="mb-3 flex size-9 items-center justify-center rounded-t bg-t-ink text-t-surface text-[11px] font-bold tracking-tight">MS</Link>
        {NAV_PAGES.map((p) => {
          const Icon = ICONS[p.key]!;
          return (
            <Link key={p.key} href={href(p.key)} aria-current={active(p.key) ? "page" : undefined} title={p.label}
              className="group relative flex w-14 flex-col items-center gap-0.5 rounded-t py-2 text-[10px] font-medium text-t-ink-2 hover:bg-t-surface-2 hover:text-t-ink aria-[current=page]:bg-t-accent-tint aria-[current=page]:text-t-accent">
              <Icon aria-hidden className="size-[18px]" strokeWidth={2} />{SHORT[p.key]}
              <span aria-hidden className="absolute left-0 top-2 h-0 w-0.5 rounded-full bg-t-accent transition-all duration-[var(--t-dur-2)] group-aria-[current=page]:h-7" />
            </Link>
          );
        })}
        <button type="button" onClick={() => openRecord({ kind: "RECEIPT" })} aria-label="Record a movement (C)" className="mt-auto flex size-10 items-center justify-center rounded-t bg-t-accent text-t-accent-ink hover:brightness-110"><Plus aria-hidden className="size-5" /></button>
      </nav>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b border-t-line bg-t-surface/95 backdrop-blur">
          <div className="flex h-12 items-center gap-2 px-3 sm:px-4">
            <Link href={href("landing")} className="mr-1 flex size-10 shrink-0 items-center justify-center rounded-t bg-t-ink text-[10px] font-bold text-t-surface lg:hidden" aria-label="medistock home">MS</Link>
            <FacilityMenu />
            <span aria-hidden className="hidden text-t-ink-3 sm:inline">/</span>
            <span className="hidden truncate font-semibold sm:inline">{current?.label ?? (pathname.includes("/inventory/") ? "Product" : "")}</span>
            <button type="button" onClick={() => setPalette(true)} aria-label="Search items, pages and actions" className="ml-auto flex h-10 min-w-10 shrink-0 items-center justify-center gap-2 rounded-t border border-t-line bg-t-bg px-2.5 text-t-ink-2 hover:border-t-line-strong sm:w-72">
              <Search aria-hidden className="size-4 shrink-0" /><span className="hidden truncate sm:inline">Search items, pages, actions</span>
              <kbd className="ml-auto hidden rounded border border-t-line px-1 text-[11px] sm:inline">Ctrl K</kbd>
            </button>
            <button type="button" onClick={() => openRecord({ kind: "RECEIPT" })} className={`${T_BTN_PRIMARY} hidden min-h-8 px-3 sm:inline-flex`}><Plus aria-hidden className="size-4" />Record<kbd className="rounded bg-t-accent-ink/20 px-1 text-[10px]">C</kbd></button>
          </div>
          <nav aria-label="Main" className="flex gap-1 overflow-x-auto border-t border-t-line px-2 py-1.5 lg:hidden">
            {NAV_PAGES.map((p) => (
              <Link key={p.key} href={href(p.key)} aria-current={active(p.key) ? "page" : undefined} className="inline-flex min-h-9 shrink-0 items-center rounded-t px-2.5 font-medium text-t-ink-2 aria-[current=page]:bg-t-accent-tint aria-[current=page]:text-t-accent">{SHORT[p.key]}</Link>
            ))}
          </nav>
        </header>
        <div className="flex items-center justify-between gap-2 border-b border-t-line bg-t-bg px-3 py-1 text-[11px] text-t-ink-2 sm:px-4">
          <SyntheticTag label={`Synthetic demo · ${facility?.name ?? "…"}`} />
          <span className="hidden sm:inline">Keys: <kbd>j</kbd>/<kbd>k</kbd> move · <kbd>Enter</kbd> open · <kbd>g</kbd> then <kbd>o</kbd>/<kbd>i</kbd>/<kbd>m</kbd> go · <kbd>c</kbd> record</span>
        </div>
        <main id="t-main" className="min-w-0 pb-24 lg:pb-8">{children}</main>
        <button type="button" onClick={() => openRecord({ kind: "RECEIPT" })} aria-label="Record a movement" className="fixed bottom-4 right-4 z-40 flex size-14 items-center justify-center rounded-full bg-t-accent text-t-accent-ink shadow-t sm:hidden"><Plus aria-hidden className="size-6" /></button>
      </div>
      {palette && <Palette onClose={() => setPalette(false)} />}
      <TriageRecordController />
    </div>
  );
}

function FacilityMenu() {
  const { facilities, facility, select } = useStudy();
  const [open, setOpen] = useState(false);
  const list = ok(facilities) ?? [];
  return (
    <div className="relative min-w-0">
      <button type="button" aria-expanded={open} aria-haspopup="listbox" onClick={() => setOpen((v) => !v)} className="flex h-8 min-w-0 items-center gap-1.5 rounded-t px-2 font-semibold hover:bg-t-surface-2">
        <Building2 aria-hidden className="size-4 shrink-0 text-t-ink-2" /><span className="max-w-[11rem] truncate sm:max-w-[16rem]">{facility?.name ?? "Facility"}</span><ChevronDown aria-hidden className="size-3.5 text-t-ink-2" />
      </button>
      {open && (
        <ul role="listbox" aria-label="Facility" className="t-anim-pop absolute left-0 top-9 z-50 w-72 rounded-t-lg border border-t-line bg-t-surface p-1 shadow-t">
          {list.map((f) => (
            <li key={f.id} role="option" aria-selected={f.id === facility?.id}>
              <button type="button" className="flex min-h-10 w-full items-center gap-2 rounded-t px-2 text-left hover:bg-t-surface-2" onClick={() => { select(f.id); setOpen(false); }}>
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{f.name}</span><span className="text-[11px] text-t-ink-2">{f.isDemo ? "Synthetic demo facility" : "Local workspace"}</span></span>
                {f.id === facility?.id && <Check aria-hidden className="size-4 text-t-accent" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------- ⌘K palette: search products, jump to pages, start a Record ---------- */

function Palette({ onClose }: { onClose: () => void }) {
  const { href } = useStudy();
  const router = useRouter();
  const { openRecord } = useRecord();
  const [q, setQ] = useState("");
  const [i, setI] = useState(0);
  const { products, term } = useSearch(q);
  const items: { id: string; group: string; label: string; hint?: ReactNode; run: () => void }[] = [
    ...products.slice(0, 6).map((p) => ({ id: `p-${p.productId}`, group: "Items", label: p.name, hint: <StateMark state={p.state} variant="text" />, run: () => router.push(href("product", p.productId)) })),
    ...NAV_PAGES.filter((p) => !term || p.label.toLowerCase().includes(term)).map((p) => ({ id: `n-${p.key}`, group: "Go to", label: p.label, hint: <span className="text-t-ink-3">page</span>, run: () => router.push(href(p.key)) })),
    ...RECORD_KINDS.filter((k) => !term || KIND_COPY[k].label.toLowerCase().includes(term) || "record".includes(term)).map((k) => ({ id: `r-${k}`, group: "Record", label: KIND_COPY[k].label, hint: <span className="text-t-ink-3">{KIND_COPY[k].from} → {KIND_COPY[k].to}</span>, run: () => openRecord({ kind: k }) })),
  ];
  const sel = Math.min(i, Math.max(0, items.length - 1));
  const go = (n: number) => { const it = items[n]; if (it) { onClose(); it.run(); } };
  return (
    <Sheet side="center" label="Search and commands" onClose={onClose} className="overflow-hidden rounded-t-lg border border-t-line bg-t-surface shadow-t" initialFocus="input">
      <div className="flex items-center gap-2 border-b border-t-line px-3">
        <Search aria-hidden className="size-4 text-t-ink-2" />
        <input value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} role="combobox" aria-expanded="true" aria-controls="t-palette-list" aria-activedescendant={items[sel]?.id} aria-label="Search items, pages and actions"
          onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setI((sel + 1) % items.length); } if (e.key === "ArrowUp") { e.preventDefault(); setI((sel - 1 + items.length) % items.length); } if (e.key === "Enter") { e.preventDefault(); go(sel); } }}
          placeholder="Type an item, a page or ‘receive’…" className="h-12 flex-1 bg-transparent text-[15px] outline-none" />
        <kbd className="rounded border border-t-line px-1 text-[11px] text-t-ink-2">Esc</kbd>
      </div>
      <ul id="t-palette-list" role="listbox" aria-label="Results" className="max-h-[50vh] overflow-y-auto p-1">
        {items.length === 0 && <li className="p-4 text-t-ink-2">Nothing matches “{q}”.</li>}
        {items.map((it, n) => (
          <li key={it.id}>
            {(n === 0 || items[n - 1].group !== it.group) && <p className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-t-ink-3">{it.group}</p>}
            <div id={it.id} role="option" aria-selected={n === sel} onMouseEnter={() => setI(n)} onClick={() => go(n)} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-t px-2 aria-selected:bg-t-accent-tint">
              <span className="min-w-0 flex-1 truncate font-medium">{it.label}</span>{it.hint}
              {n === sel && <CornerDownLeft aria-hidden className="size-3.5 text-t-ink-2" />}
            </div>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

/* ---------- Record: right drawer, diff-style review ---------- */

function TriageRecordController() {
  const params = useRecordParams();
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(null), 4200); return () => window.clearTimeout(t); }, [toast]);
  return (
    <>
      {params && <TriageRecord key={recordKey(params)} params={params} onToast={setToast} />}
      <div aria-live="polite" className="pointer-events-none fixed bottom-4 left-1/2 z-[90] -translate-x-1/2">
        {toast && <p className="t-anim-pop pointer-events-auto flex items-center gap-2 rounded-t bg-t-ink px-3 py-2 text-[13px] font-medium text-t-surface shadow-t"><CircleCheck aria-hidden className="size-4 text-t-ok-tint" />{toast}</p>}
      </div>
    </>
  );
}

function TriageRecord({ params, onToast }: { params: NonNullable<ReturnType<typeof useRecordParams>>; onToast: (m: string) => void }) {
  const flow = useRecordFlow(params);
  const formRef = useRef<HTMLDivElement>(null);
  const { kind, status } = flow;
  const done = () => { if (status === "saved") onToast(flow.savedMessage); flow.close(); };
  return (
    <Sheet side="right" label={`Record: ${KIND_COPY[kind].label}`} onClose={done} focusKey={status} initialFocus={status === "form" ? "[role=radio][aria-checked=true]" : "[data-focus]"} className="border-l border-t-line bg-t-surface shadow-t">
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-t-line px-4">
        <span className="font-semibold">Record</span>
        <ol className="flex items-center gap-1 text-[11px] text-t-ink-2" aria-label="Progress">
          {(["form", "review", "saved"] as const).map((s, n) => {
            const reached = s === "form" || (s === "review" && status !== "form") || (s === "saved" && status === "saved");
            return <li key={s} className={`flex items-center gap-1 ${reached ? "text-t-ink" : ""}`}>{n > 0 && <span aria-hidden>›</span>}<span className={reached ? "font-semibold" : ""}>{["Entry", "Review", "Saved"][n]}</span></li>;
          })}
        </ol>
        <button type="button" onClick={done} aria-label="Close" className="ml-auto flex size-8 items-center justify-center rounded-t hover:bg-t-surface-2"><X aria-hidden className="size-4" /></button>
      </div>
      <div ref={formRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        {status === "form" && <TriageEntry flow={flow} />}
        {(status === "review" || status === "saving" || status === "error") && <TriageReview flow={flow} />}
        {status === "saved" && <TriageSaved flow={flow} />}
      </div>
      <div className="flex shrink-0 items-center gap-2 border-t border-t-line px-4 py-3">
        {status === "form" && <><button type="button" className={T_BTN_GHOST} onClick={done}>Cancel</button><button type="button" data-step="review" className={`${T_BTN_PRIMARY} ml-auto`} onClick={() => focusField(formRef.current, flow.review())}>Review<kbd className="text-[10px] opacity-80">↵</kbd></button></>}
        {(status === "review" || status === "error" || status === "saving") && <><button type="button" className={T_BTN_GHOST} onClick={flow.back} disabled={status === "saving"}>Back</button><button type="button" className={`${T_BTN_PRIMARY} relative ml-auto overflow-hidden`} disabled={status === "saving" || flow.preview.status !== "ok" || (flow.preview.status === "ok" && !flow.preview.data.valid)} onClick={flow.confirm} data-step="confirm">
          {status === "saving" && <span aria-hidden className="t-anim-grow-x absolute inset-x-0 bottom-0 h-0.5 bg-t-accent-ink/70" />}
          {status === "saving" ? "Saving…" : flow.planned ? "Keep as plan" : `Save ${KIND_COPY[kind].short.toLowerCase()}`}</button></>}
        {status === "saved" && <><button type="button" className={T_BTN_GHOST} onClick={flow.again}>Record another</button><button type="button" className={`${T_BTN_PRIMARY} ml-auto`} onClick={done}>Done</button></>}
      </div>
    </Sheet>
  );
}

function TriageEntry({ flow }: { flow: RecordFlow }) {
  const { kind, switchKind } = flow;
  return (
    <form onSubmit={(e) => e.preventDefault()} onKeyDown={(e) => { if (e.key === "Enter" && (e.target as HTMLElement).tagName !== "TEXTAREA" && (e.target as HTMLElement).tagName !== "BUTTON") { e.preventDefault(); } }} className="grid gap-5">
      <fieldset>
        <legend className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-t-ink-2">What happened</legend>
        <div role="radiogroup" aria-label="Movement type" className="grid grid-cols-3 gap-1 rounded-t bg-t-surface-2 p-1"
          onKeyDown={(e) => {
            const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
            if (!d) return;
            e.preventDefault();
            const next = RECORD_KINDS[(RECORD_KINDS.indexOf(kind) + d + RECORD_KINDS.length) % RECORD_KINDS.length];
            switchKind(next);
            const group = e.currentTarget; requestAnimationFrame(() => (group.querySelector(`[data-kind="${next}"]`) as HTMLElement | null)?.focus());
          }}>
          {RECORD_KINDS.map((k) => {
            const Icon = KIND_ICON[k];
            return (
              <button key={k} type="button" role="radio" aria-checked={k === kind} tabIndex={k === kind ? 0 : -1} data-kind={k} onClick={() => switchKind(k)}
                className="flex min-h-11 items-center justify-center gap-1.5 rounded-t text-[12px] font-semibold text-t-ink-2 transition-colors duration-[var(--t-dur-1)] aria-checked:bg-t-surface aria-checked:text-t-ink aria-checked:shadow-sm">
                <Icon aria-hidden className={`size-4 ${k === kind ? KIND_COLOR[k] : ""}`} />{KIND_COPY[k].short}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-t-ink-2"><span className="font-semibold text-t-ink">{KIND_COPY[kind].from} → {KIND_COPY[kind].to}.</span> {KIND_COPY[kind].effect}</p>
      </fieldset>
      <RecordFields flow={flow} />
    </form>
  );
}

function TriageReview({ flow }: { flow: RecordFlow }) {
  const { preview, planned, kind, form } = flow;
  return (
    <div className="grid gap-4">
      <h2 data-focus tabIndex={-1} className="text-[15px] font-semibold outline-none">Review: {KIND_COPY[kind].label.toLowerCase()}</h2>
      <dl className="grid grid-cols-[7rem_1fr] gap-y-1 rounded-t border border-t-line p-3">
        <dt className="text-t-ink-2">Item</dt><dd className="font-medium">{flow.productName}</dd>
        <dt className="text-t-ink-2">Quantity</dt><dd className="t-num font-medium">{form.quantity} {flow.unit}</dd>
        <dt className="text-t-ink-2">Where</dt><dd>{flow.locName(form.locationId)}{(kind === "ISSUE" || kind === "RETURN") && <> → {flow.locName(form.destinationId)}</>}</dd>
        <dt className="text-t-ink-2">Date</dt><dd className="t-num">{fmtDay(form.occurredAt || flow.today, { weekday: true })}</dd>
      </dl>
      {planned && <p className="rounded-t border-l-2 border-t-info bg-t-info-tint p-2 text-t-info-ink"><StateMark state="PLANNED" variant="text" /> This receipt is dated after today. It is shown as a plan and is not saved as stock until it arrives.</p>}
      {preview.status === "ok" ? (
        <>
          {preview.data.problems.length > 0 && <ul role="alert" className="grid gap-1 rounded-t bg-t-crit-tint p-3 text-t-crit-ink">{preview.data.problems.map((p) => <li key={p.field + p.message}>• {p.message}</li>)}</ul>}
          <div className="overflow-hidden rounded-t border border-t-line">
            <p className="border-b border-t-line bg-t-surface-2 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-t-ink-2">What changes (service preview)</p>
            <table className="w-full t-num text-[12px]">
              <tbody>
                {preview.data.locations.map((l) => (
                  <tr key={l.locationId} className="t-anim-fade border-b border-t-line last:border-0">
                    <td className="px-3 py-1.5 font-sans">{l.locationName}</td>
                    <td className="px-2 py-1.5 text-right text-t-crit-ink line-through decoration-t-crit/50">{l.usableBefore}</td>
                    <td className="px-2 py-1.5 text-right font-semibold text-t-ok-ink">{l.usableAfter}</td>
                  </tr>
                ))}
                {preview.data.impacts.map((m) => (
                  <tr key={m.label} className="border-b border-t-line last:border-0">
                    <td className="px-3 py-1.5 font-sans text-t-ink-2">{m.label}</td>
                    <td className="px-2 py-1.5 text-right text-t-ink-2">{m.before}</td>
                    <td className={`px-2 py-1.5 text-right font-semibold ${m.better ? "text-t-ok-ink" : ""}`}>{m.after}{m.better && <span className="sr-only"> (better)</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : <p className="text-t-ink-2">{preview.status === "error" ? preview.message : "Asking the service for a preview…"}</p>}
      {flow.saveError && <p role="alert" className="rounded-t bg-t-crit-tint p-2 text-t-crit-ink">{flow.saveError}</p>}
      <p className="text-[12px] text-t-ink-2">Nothing changes until you save. Saves go to this theme’s browser-only demo session.</p>
    </div>
  );
}

function TriageSaved({ flow }: { flow: RecordFlow }) {
  return (
    <div className="grid justify-items-start gap-3 pt-6">
      <svg viewBox="0 0 40 40" className="size-12" aria-hidden><circle cx="20" cy="20" r="18" className="fill-t-ok-tint" /><path d="M12 20.5l5.5 5.5L28 15" fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="t-anim-check stroke-t-ok" /></svg>
      <h2 data-focus tabIndex={-1} className="text-[17px] font-semibold outline-none">{flow.planned ? "Plan noted" : "Saved"}</h2>
      <p className="max-w-[40ch] text-t-ink-2">{flow.savedMessage}</p>
      {!flow.planned && <p className="t-num text-[11px] text-t-ink-3">tx {flow.command?.transactionId.slice(0, 8)}</p>}
      <Link href="#" onClick={(e) => { e.preventDefault(); flow.close(); }} className="inline-flex items-center gap-1 font-semibold text-t-accent">Back to the queue <ArrowRight aria-hidden className="size-4" /></Link>
    </div>
  );
}

export function TriagePageHead({ title, meta, actions }: { title: string; meta?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-t-line bg-t-surface px-3 py-3 sm:px-4">
      <h1 className="text-[17px] font-semibold tracking-tight">{title}</h1>
      {meta && <div className="flex flex-wrap items-center gap-2 text-t-ink-2">{meta}</div>}
      {actions && <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export type { RecordKind };
