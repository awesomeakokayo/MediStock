"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BookOpen, PenLine, Search, X } from "lucide-react";
import { useRecord } from "@/components/record/record-context";
import { fmtDay, ok, useSearch, useStudy } from "../shared/hooks";
import { KIND_ICON, KIND_COLOR, Sheet, StateMark, T_BTN_GHOST, T_BTN_PRIMARY } from "../shared/primitives";
import { KIND_COPY, RECORD_KINDS, recordKey, useRecordFlow, useRecordParams, type RecordFlow } from "../shared/record-flow";
import { RecordFields, focusField } from "../shared/forms";
import { NAV_PAGES, type PageKey } from "../shared/theme-meta";

const TAB: Partial<Record<PageKey, string>> = { overview: "Day book", inventory: "Index", movements: "Journal", equipment: "Assets", analytics: "Returns", recommendations: "Notes", network: "Letters", settings: "Front matter" };

export function LedgerShell({ children }: { children: ReactNode }) {
  const { href, pathname, facility, facilities, select, today } = useStudy();
  const { openRecord } = useRecord();
  const active = (k: PageKey) => pathname.startsWith(href(k));
  return (
    <div className="min-h-dvh bg-t-bg">
      <a href="#l-main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[90] focus:bg-t-surface focus:p-2">Skip to content</a>
      <header className="border-b-2 border-double border-t-line-strong bg-t-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-end gap-x-6 gap-y-2 px-4 pt-4 sm:px-6">
          <Link href="/" className="flex items-baseline gap-2">
            <BookOpen aria-hidden className="size-5 self-center text-t-accent" />
            <span className="t-display text-2xl font-semibold tracking-tight">medistock</span>
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-t-ink-2">Stock Book</span>
          </Link>
          <p className="t-num text-sm text-t-ink-2">{today ? `Volume ${fmtDay(today, { year: true }).split(" ").slice(1).join(" ")}` : ""} · <label className="inline-flex items-center gap-1"><span className="sr-only">Facility</span>
            <select value={facility?.id ?? ""} onChange={(e) => select(e.target.value)} className="max-w-[16rem] rounded-t border-b border-dotted border-t-line-strong bg-transparent py-0.5 font-sans text-sm font-semibold text-t-ink">
              {(ok(facilities) ?? []).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select></label></p>
          <div className="ml-auto flex items-center gap-2 pb-1">
            <IndexSearch />
            <button type="button" onClick={() => openRecord({ kind: "RECEIPT" })} className={`${T_BTN_PRIMARY} min-h-10`}><PenLine aria-hidden className="size-4" />New entry</button>
          </div>
        </div>
        <nav aria-label="Book sections" className="mx-auto mt-3 flex max-w-6xl gap-1 overflow-x-auto px-4 sm:px-6">
          {NAV_PAGES.map((p) => (
            <Link key={p.key} href={href(p.key)} aria-current={active(p.key) ? "page" : undefined}
              className="relative -mb-[2px] shrink-0 rounded-t-[6px] border border-b-0 border-t-line bg-t-surface-2 px-3 pb-1.5 pt-2 text-sm text-t-ink-2 transition-[padding,background-color] duration-[var(--t-dur-2)] hover:bg-t-surface aria-[current=page]:z-10 aria-[current=page]:border-t-line-strong aria-[current=page]:bg-t-bg aria-[current=page]:pt-2.5 aria-[current=page]:font-semibold aria-[current=page]:text-t-ink">
              {TAB[p.key]}
            </Link>
          ))}
        </nav>
      </header>
      <p className="mx-auto max-w-6xl px-4 pt-2 text-[12px] italic text-t-ink-2 sm:px-6">Synthetic demo book: every entry and balance in this volume is fictional demo data.</p>
      <main id="l-main" className="mx-auto max-w-6xl px-4 pb-24 pt-4 sm:px-6">{children}</main>
      <LedgerRecordController />
    </div>
  );
}

function IndexSearch() {
  const { href } = useStudy();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const { products } = useSearch(q);
  return (
    <div className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <label className="flex min-h-10 items-center gap-2 border-b border-t-line-strong px-1">
        <Search aria-hidden className="size-4 text-t-ink-2" /><span className="sr-only">Find in the index</span>
        <input value={q} onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onKeyDown={(e) => { if (e.key === "Enter" && products[0]) { router.push(href("product", products[0].productId)); setOpen(false); } if (e.key === "Escape") setOpen(false); }}
          placeholder="Find an item…" className="h-10 w-32 bg-transparent text-sm outline-none sm:w-44" aria-controls="l-index" aria-expanded={open} role="combobox" />
      </label>
      {open && (
        <ul id="l-index" role="listbox" className="t-anim-fade absolute right-0 top-11 z-50 max-h-80 w-72 overflow-y-auto border border-t-line-strong bg-t-surface p-2 shadow-t">
          <li className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-t-ink-2">Index of items</li>
          {products.map((p) => (
            <li key={p.productId} role="option" aria-selected={false}>
              <Link href={href("product", p.productId)} onClick={() => setOpen(false)} className="flex min-h-9 items-baseline gap-1 px-2 text-sm hover:bg-t-surface-2">
                <span className="truncate">{p.name}</span><span aria-hidden className="min-w-4 flex-1 border-b border-dotted border-t-line-strong" /><span className="t-num text-t-ink-2">{p.localCode}</span>
              </Link>
            </li>
          ))}
          {products.length === 0 && <li className="px-2 py-2 text-sm italic text-t-ink-2">No item by that name.</li>}
        </ul>
      )}
    </div>
  );
}

/* ---------- Record: a new ledger line, pencilled then inked ---------- */

function LedgerRecordController() {
  const params = useRecordParams();
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(null), 4500); return () => window.clearTimeout(t); }, [toast]);
  return (
    <>
      {params && <LedgerRecord key={recordKey(params)} params={params} onToast={setToast} />}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[90] flex justify-center px-4">
        {toast && <p className="t-anim-ink pointer-events-auto border border-t-line-strong bg-t-surface px-4 py-2 text-sm shadow-t"><span className="mr-2 font-semibold text-t-ok-ink">Entered.</span>{toast}</p>}
      </div>
    </>
  );
}

function LedgerRecord({ params, onToast }: { params: NonNullable<ReturnType<typeof useRecordParams>>; onToast: (m: string) => void }) {
  const flow = useRecordFlow(params);
  const ref = useRef<HTMLDivElement>(null);
  const { kind, status } = flow;
  const done = () => { if (status === "saved") onToast(flow.savedMessage); flow.close(); };
  return (
    <Sheet side="bottom" label={`New entry: ${KIND_COPY[kind].label}`} onClose={done} focusKey={status} initialFocus={status === "form" ? "[aria-checked=true]" : "[data-focus]"} className="mx-auto w-full max-w-3xl border-x border-t-2 border-t-line-strong bg-t-surface shadow-t sm:bottom-6 sm:rounded-t-lg sm:border-b-2">
      <div className="flex items-center gap-3 border-b border-t-line px-5 py-3">
        <PenLine aria-hidden className="size-4 text-t-accent" />
        <h2 data-focus={status === "saved" || undefined} tabIndex={-1} className="t-display text-xl font-semibold outline-none">{status === "saved" ? (flow.planned ? "Pencilled as a plan" : "Entered in the book") : status === "form" ? "New entry" : "Check the pencilled line"}</h2>
        <button type="button" onClick={done} aria-label="Close" className="ml-auto flex size-9 items-center justify-center hover:bg-t-surface-2"><X aria-hidden className="size-4" /></button>
      </div>
      <div ref={ref} className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {status === "form" && (
          <form onSubmit={(e) => e.preventDefault()} className="grid gap-5">
            <fieldset>
              <legend className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-t-ink-2">Kind of entry</legend>
              <div role="radiogroup" aria-label="Kind of entry" className="flex flex-wrap gap-x-4 gap-y-1"
                onKeyDown={(e) => { const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0; if (!d) return; e.preventDefault(); const n = RECORD_KINDS[(RECORD_KINDS.indexOf(kind) + d + 6) % 6]; flow.switchKind(n); const group = e.currentTarget; requestAnimationFrame(() => (group.querySelector(`[data-kind="${n}"]`) as HTMLElement | null)?.focus()); }}>
                {RECORD_KINDS.map((k) => { const Icon = KIND_ICON[k]; return (
                  <button key={k} type="button" role="radio" aria-checked={k === kind} tabIndex={k === kind ? 0 : -1} data-kind={k} onClick={() => flow.switchKind(k)}
                    className="relative inline-flex min-h-11 items-center gap-1.5 text-sm text-t-ink-2 aria-checked:font-semibold aria-checked:text-t-ink">
                    <Icon aria-hidden className={`size-4 ${k === kind ? KIND_COLOR[k] : ""}`} />{KIND_COPY[k].label}
                    <span aria-hidden className={`absolute inset-x-0 bottom-1.5 h-[2px] origin-left bg-t-accent transition-transform duration-[var(--t-dur-2)] ${k === kind ? "scale-x-100" : "scale-x-0"}`} />
                  </button>
                ); })}
              </div>
              <p className="mt-1 text-sm italic text-t-ink-2">{KIND_COPY[kind].from} → {KIND_COPY[kind].to}. {KIND_COPY[kind].effect}</p>
            </fieldset>
            <RecordFields flow={flow} />
          </form>
        )}
        {(status === "review" || status === "saving" || status === "error" || status === "saved") && <LedgerLine flow={flow} />}
      </div>
      <div className="flex items-center gap-2 border-t border-t-line px-5 py-3">
        {status === "form" && <><button type="button" className={T_BTN_GHOST} onClick={done}>Put away</button><button type="button" data-step="review" className={`${T_BTN_PRIMARY} ml-auto`} onClick={() => focusField(ref.current, flow.review())}>Pencil it in</button></>}
        {(status === "review" || status === "saving" || status === "error") && <><button type="button" className={T_BTN_GHOST} onClick={flow.back} disabled={status === "saving"}>Rub out and edit</button><button type="button" className={`${T_BTN_PRIMARY} ml-auto`} disabled={status === "saving" || flow.preview.status !== "ok" || (flow.preview.status === "ok" && !flow.preview.data.valid)} onClick={flow.confirm} data-step="confirm">{status === "saving" ? "Inking…" : flow.planned ? "Leave in pencil (plan)" : "Ink the entry"}</button></>}
        {status === "saved" && <><button type="button" className={T_BTN_GHOST} onClick={flow.again}>Another entry</button><button type="button" className={`${T_BTN_PRIMARY} ml-auto`} onClick={done}>Close the book</button></>}
      </div>
    </Sheet>
  );
}

/** The entry drawn as a ledger line: pencil (grey italic) while in review, ink once saved. */
function LedgerLine({ flow }: { flow: RecordFlow }) {
  const { preview, status, form, kind, planned } = flow;
  const inked = status === "saved" && !planned;
  const pencil = inked ? "t-anim-ink text-t-ink not-italic" : "italic text-t-plan";
  return (
    <div className="grid gap-4">
      <p data-focus tabIndex={-1} className="text-sm text-t-ink-2 outline-none">{inked ? "Inked. The line below is now part of the record." : planned ? "Dated after today, so it stays in pencil as a plan and is not saved as stock." : "Pencilled. Nothing is inked until you confirm."}</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] border-y-2 border-double border-t-line-strong text-left text-sm">
          <thead className="text-[11px] uppercase tracking-[0.1em] text-t-ink-2"><tr className="border-b border-t-line"><th className="py-1.5 pr-2">Date</th><th className="py-1.5 pr-2">Particulars</th><th className="py-1.5 pr-2 text-right">In</th><th className="py-1.5 pr-2 text-right">Out</th><th className="py-1.5 text-right">Facility</th></tr></thead>
          <tbody>
            <tr className={`border-b border-t-line ${pencil}`}>
              <td className="t-num py-2 pr-2">{fmtDay(form.occurredAt || flow.today)}</td>
              <td className="py-2 pr-2">{KIND_COPY[kind].past} · {flow.productName} · {flow.locName(form.locationId)}{(kind === "ISSUE" || kind === "RETURN") && ` → ${flow.locName(form.destinationId)}`}</td>
              <td className="t-num py-2 pr-2 text-right">{kind === "RECEIPT" || (kind === "ADJUSTMENT" && form.adjustmentDirection === "IN") ? form.quantity : ""}</td>
              <td className="t-num py-2 pr-2 text-right">{kind === "CONSUMPTION" || kind === "WASTE" || (kind === "ADJUSTMENT" && form.adjustmentDirection === "OUT") ? form.quantity : kind === "ISSUE" || kind === "RETURN" ? "moved" : ""}</td>
              <td className="t-num py-2 text-right">{preview.status === "ok" ? `${preview.data.facilityUsableBefore} → ${preview.data.facilityUsableAfter}` : "…"}</td>
            </tr>
          </tbody>
        </table>
      </div>
      {preview.status === "ok" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <div><h3 className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-t-ink-2">Balances by location</h3>
            <ul className="divide-y divide-t-line border-y border-t-line text-sm">{preview.data.locations.map((l) => <li key={l.locationId} className="flex items-baseline gap-2 py-1.5"><span>{l.locationName}</span><span aria-hidden className="flex-1 border-b border-dotted border-t-line-strong" /><span className="t-num text-t-ink-2 line-through">{l.usableBefore}</span><span className={`t-num font-semibold ${inked ? "t-anim-ink" : "italic text-t-plan"}`}>{l.usableAfter}</span></li>)}</ul>
          </div>
          <div><h3 className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-t-ink-2">Margin note: what changes</h3>
            <ul className="grid gap-1 text-sm">{preview.data.impacts.map((m) => <li key={m.label}>{m.label}: <span className="t-num text-t-ink-2">{m.before}</span> → <strong className={`t-num ${m.better ? "text-t-ok-ink" : ""}`}>{m.after}</strong></li>)}</ul>
            {preview.data.problems.length > 0 && <ul role="alert" className="mt-2 text-sm text-t-crit-ink">{preview.data.problems.map((p) => <li key={p.message}>✗ {p.message}</li>)}</ul>}
          </div>
        </div>
      ) : <p className="text-sm italic text-t-ink-2">{preview.status === "error" ? preview.message : "Working out the balances…"}</p>}
      {flow.saveError && <p role="alert" className="text-sm text-t-crit-ink">{flow.saveError}</p>}
      {status === "saved" && <p className="t-anim-pop inline-flex w-fit rotate-[-3deg] border-2 border-t-ok px-3 py-1 text-sm font-bold uppercase tracking-[0.2em] text-t-ok-ink">{planned ? "Pencilled · plan" : "Entered"}</p>}
    </div>
  );
}

export function LedgerHead({ title, kicker, children }: { title: string; kicker?: string; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end gap-x-4 gap-y-2 border-b border-t-line-strong pb-2">
      <div><p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-t-ink-2">{kicker}</p><h1 className="t-display text-[clamp(1.8rem,4vw,2.6rem)] font-semibold leading-tight tracking-tight">{title}</h1></div>
      {children && <div className="ml-auto flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export { StateMark };
