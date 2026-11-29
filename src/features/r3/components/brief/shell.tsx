"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { CircleCheck, Menu, PenLine, Search, X } from "lucide-react";
import { useRecord } from "@/components/record/record-context";
import { fmtDay, ok, useSearch, useStudy } from "../shared/hooks";
import { KIND_ICON, KIND_COLOR, Sheet, StateMark, T_BTN_GHOST, T_BTN_PRIMARY } from "../shared/primitives";
import { KIND_COPY, RECORD_KINDS, recordKey, useRecordFlow, useRecordParams, type RecordFlow } from "../shared/record-flow";
import { RecordFields, focusField } from "../shared/forms";
import { NAV_PAGES, type PageKey } from "../shared/theme-meta";

const SECTION: Partial<Record<PageKey, string>> = { overview: "Today", inventory: "Stock table", movements: "The record", equipment: "Equipment", analytics: "The numbers", recommendations: "What to do", network: "Sharing surplus", settings: "This edition" };

export function BriefShell({ children }: { children: ReactNode }) {
  const { href, pathname, today, facility } = useStudy();
  const { openRecord } = useRecord();
  const [contents, setContents] = useState(false);
  const active = (k: PageKey) => pathname.startsWith(href(k));
  return (
    <div className="min-h-dvh bg-t-bg">
      <a href="#b-main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[90] focus:bg-t-surface focus:p-2">Skip to content</a>
      <header className="border-b border-t-ink bg-t-bg">
        <div className="mx-auto flex max-w-6xl items-center gap-3 border-b border-t-line px-4 py-2 text-[12px] text-t-ink-2 sm:px-6">
          <span className="t-num">{today ? fmtDay(today, { weekday: true, year: true }) : ""}</span><span aria-hidden>·</span><span className="truncate">{facility?.name}</span><span aria-hidden className="hidden sm:inline">·</span><span className="hidden font-semibold uppercase tracking-[0.12em] text-t-accent sm:inline">Synthetic edition</span>
          <button type="button" onClick={() => setContents(true)} className="ml-auto inline-flex min-h-10 items-center gap-1.5 font-semibold text-t-ink"><Menu aria-hidden className="size-4" />Contents</button>
        </div>
        <div className="mx-auto flex max-w-6xl flex-wrap items-end gap-4 px-4 pb-3 pt-4 sm:px-6">
          <Link href={href("landing")} className="t-display text-[clamp(2rem,6vw,3.4rem)] leading-none tracking-tight">The Northgate Brief</Link>
          <button type="button" onClick={() => openRecord({ kind: "RECEIPT" })} className={`${T_BTN_PRIMARY} ml-auto min-h-11`}><PenLine aria-hidden className="size-4" />Write it down</button>
        </div>
        <nav aria-label="Sections" className="mx-auto hidden max-w-6xl gap-5 overflow-x-auto px-4 pb-2 text-[13px] font-semibold uppercase tracking-[0.1em] sm:flex sm:px-6">
          {NAV_PAGES.map((p) => <Link key={p.key} href={href(p.key)} aria-current={active(p.key) ? "page" : undefined} className="relative shrink-0 py-1.5 text-t-ink-2 hover:text-t-ink aria-[current=page]:text-t-ink">{SECTION[p.key]}<span aria-hidden className={`absolute inset-x-0 -bottom-[9px] h-[3px] bg-t-accent transition-transform duration-[var(--t-dur-2)] ${active(p.key) ? "scale-x-100" : "scale-x-0"}`} /></Link>)}
        </nav>
      </header>
      <main id="b-main" className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-6">{children}</main>
      <footer className="mx-auto max-w-6xl border-t border-t-line px-4 py-6 text-[12px] text-t-ink-2 sm:px-6">Every figure in this edition is synthetic demo data. Forecasts are planning estimates, not clinical guidance. No sign-in, no backend.</footer>
      {contents && <Contents onClose={() => setContents(false)} />}
      <BriefRecordController />
    </div>
  );
}

function Contents({ onClose }: { onClose: () => void }) {
  const { href, facilities, facility, select } = useStudy();
  const [q, setQ] = useState("");
  const { products, term } = useSearch(q);
  return (
    <Sheet side="right" label="Contents" onClose={onClose} initialFocus="input" className="overflow-y-auto bg-t-bg p-6 shadow-t">
      <div className="flex items-center"><h2 className="t-display text-3xl">Contents</h2><button type="button" onClick={onClose} aria-label="Close contents" className="ml-auto flex size-11 items-center justify-center hover:bg-t-surface-2"><X aria-hidden className="size-5" /></button></div>
      <label className="mt-4 flex items-center gap-2 border-b border-t-ink pb-1"><Search aria-hidden className="size-4" /><span className="sr-only">Find in the brief</span><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find an item in the brief" className="min-h-11 flex-1 bg-transparent text-[16px] outline-none" /></label>
      {term ? (
        <ul className="mt-3 grid gap-1">{products.map((p) => <li key={p.productId}><Link href={href("product", p.productId)} onClick={onClose} className="flex min-h-11 items-center gap-2 border-b border-t-line"><span className="flex-1">{p.name}</span><StateMark state={p.state} variant="text" /></Link></li>)}{products.length === 0 && <li className="py-2 text-t-ink-2">No item matches.</li>}</ul>
      ) : (
        <ol className="mt-4 grid gap-0">{NAV_PAGES.map((p, i) => <li key={p.key}><Link href={href(p.key)} onClick={onClose} className="flex min-h-12 items-baseline gap-3 border-b border-t-line"><span className="t-num w-6 text-t-ink-3">{i + 1}</span><span className="t-display text-xl">{SECTION[p.key]}</span></Link></li>)}</ol>
      )}
      <label className="mt-6 grid gap-1 text-[12px] font-semibold uppercase tracking-[0.1em] text-t-ink-2">Edition for<select value={facility?.id ?? ""} onChange={(e) => select(e.target.value)} className="min-h-11 border border-t-line-strong bg-t-surface px-2 text-[15px] normal-case tracking-normal text-t-ink">{(ok(facilities) ?? []).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
    </Sheet>
  );
}

/* ---------- Record: the movement written as a sentence ---------- */

function BriefRecordController() {
  const params = useRecordParams();
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(null), 4500); return () => window.clearTimeout(t); }, [toast]);
  return (
    <>
      {params && <BriefRecord key={recordKey(params)} params={params} onToast={setToast} />}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-5 z-[90] flex justify-center px-4">
        {toast && <p className="t-anim-pop pointer-events-auto flex max-w-xl items-start gap-2 border-l-4 border-t-ok bg-t-surface px-4 py-3 shadow-t"><CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-t-ok" />{toast}</p>}
      </div>
    </>
  );
}

export function sentenceOf(flow: RecordFlow) {
  const { kind, form } = flow;
  const q = form.quantity || "…";
  const what = flow.productName || "an item";
  const where = form.locationId ? flow.locName(form.locationId) : "…";
  const to = form.destinationId ? flow.locName(form.destinationId) : "…";
  const day = form.occurredAt || flow.today;
  const on = day ? fmtDay(day, { weekday: true }) : "…";
  switch (kind) {
    case "RECEIPT": return `On ${on}, ${q} ${flow.unit} of ${what} ${flow.planned ? "are due to arrive" : "arrived"} at ${where}.`;
    case "ISSUE": return `On ${on}, ${q} ${flow.unit} of ${what} went from ${where} to ${to}.`;
    case "RETURN": return `On ${on}, ${q} ${flow.unit} of ${what} came back from ${where} to ${to}.`;
    case "WASTE": return `On ${on}, ${q} ${flow.unit} of ${what} at ${where} were written off.`;
    case "ADJUSTMENT": return `On ${on}, a count at ${where} ${form.adjustmentDirection === "IN" ? "added" : "removed"} ${q} ${flow.unit} of ${what}.`;
    default: return `On ${on}, ${where} used ${q} ${flow.unit} of ${what}.`;
  }
}

function BriefRecord({ params, onToast }: { params: NonNullable<ReturnType<typeof useRecordParams>>; onToast: (m: string) => void }) {
  const flow = useRecordFlow(params);
  const ref = useRef<HTMLDivElement>(null);
  const { kind, status, preview } = flow;
  const done = () => { if (status === "saved") onToast(flow.savedMessage); flow.close(); };
  const pv = ok(preview);
  const filed = status === "saved";
  return (
    <Sheet side="center" label={`Write it down: ${KIND_COPY[kind].label}`} onClose={done} focusKey={status} initialFocus={status === "form" ? "[aria-checked=true]" : "[data-focus]"} className="!top-[5vh] max-h-[90dvh] !w-[min(760px,calc(100vw-24px))] overflow-hidden border-t-4 border-t-ink bg-t-surface shadow-t">
      <div className="flex items-center gap-3 border-b border-t-line px-6 py-3">
        <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-t-accent">{status === "form" ? "Draft" : filed ? (flow.planned ? "Noted as a plan" : "Filed") : "Proof"}</p>
        <button type="button" onClick={done} aria-label="Close" className="ml-auto flex size-10 items-center justify-center hover:bg-t-surface-2"><X aria-hidden className="size-4" /></button>
      </div>
      <div ref={ref} className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
        <h2 data-focus={status !== "form" || undefined} tabIndex={-1} key={status} className={`t-display text-[clamp(1.5rem,3.5vw,2.2rem)] leading-tight outline-none ${filed && !flow.planned ? "t-anim-ink" : status === "form" ? "text-t-ink-2" : ""}`}>{sentenceOf(flow)}</h2>
        {status === "form" && (
          <form onSubmit={(e) => e.preventDefault()} className="mt-5 grid gap-5">
            <fieldset>
              <legend className="mb-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-t-ink-2">What happened</legend>
              <div role="radiogroup" aria-label="What happened" className="flex flex-wrap gap-2"
                onKeyDown={(e) => { const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0; if (!d) return; e.preventDefault(); const n = RECORD_KINDS[(RECORD_KINDS.indexOf(kind) + d + 6) % 6]; flow.switchKind(n); const group = e.currentTarget; requestAnimationFrame(() => (group.querySelector(`[data-kind="${n}"]`) as HTMLElement | null)?.focus()); }}>
                {RECORD_KINDS.map((k) => { const Icon = KIND_ICON[k]; return <button key={k} type="button" role="radio" aria-checked={k === kind} tabIndex={k === kind ? 0 : -1} data-kind={k} onClick={() => flow.switchKind(k)} className="inline-flex min-h-11 items-center gap-1.5 border border-t-line px-3 text-[14px] aria-checked:border-t-ink aria-checked:bg-t-ink aria-checked:text-t-surface"><Icon aria-hidden className={`size-4 ${k === kind ? "" : KIND_COLOR[k]}`} />{KIND_COPY[k].short}</button>; })}
              </div>
            </fieldset>
            <RecordFields flow={flow} />
          </form>
        )}
        {status !== "form" && (
          <div className="mt-5 grid gap-4">
            {flow.planned && <p className="border-l-4 border-t-info bg-t-info-tint p-3 text-t-info-ink"><StateMark state="PLANNED" variant="text" /> A future delivery is reported as a plan. It becomes a receipt only when it arrives and is counted.</p>}
            {pv ? (
              <>
                <p className="text-[17px] leading-relaxed">{pv.facilityUsableBefore === pv.facilityUsableAfter ? <>The hospital still holds <strong className="t-num">{pv.facilityUsableAfter}</strong> {flow.unit}; only where they sit changes.</> : <>The hospital total goes from <strong className="t-num">{pv.facilityUsableBefore}</strong> to <strong className="t-num">{pv.facilityUsableAfter}</strong> {flow.unit}.</>} {pv.runsOutOnBefore !== pv.runsOutOnAfter ? <>The run-out moves from {pv.runsOutOnBefore ? fmtDay(pv.runsOutOnBefore, { weekday: true }) : "none"} to <strong>{pv.runsOutOnAfter ? fmtDay(pv.runsOutOnAfter, { weekday: true }) : "beyond three weeks"}</strong>.</> : pv.runsOutOnBefore ? <>The run-out date ({fmtDay(pv.runsOutOnBefore, { weekday: true })}) does not move.</> : null}</p>
                <table className="w-full border-y-2 border-t-ink text-left text-[14px]"><thead><tr className="border-b border-t-line text-[12px] uppercase tracking-[0.08em] text-t-ink-2"><th className="py-1.5">Measure</th><th className="py-1.5 text-right">Before</th><th className="py-1.5 text-right">After</th></tr></thead>
                  <tbody>{[...pv.locations.map((l) => ({ label: l.locationName, before: String(l.usableBefore), after: String(l.usableAfter), better: undefined as boolean | undefined })), ...pv.impacts].map((m) => <tr key={m.label} className="border-b border-t-line"><td className="py-1.5">{m.label}</td><td className="t-num py-1.5 text-right text-t-ink-2">{m.before}</td><td className={`t-num py-1.5 text-right font-semibold ${m.better ? "text-t-ok-ink" : ""}`}>{m.after}</td></tr>)}</tbody></table>
                {pv.problems.map((p) => <p key={p.message} role="alert" className="text-t-crit-ink">{p.message}</p>)}
              </>
            ) : <p className="text-t-ink-2">{preview.status === "error" ? preview.message : "Checking the facts…"}</p>}
            {flow.saveError && <p role="alert" className="text-t-crit-ink">{flow.saveError}</p>}
            {filed && <p className="t-anim-pop inline-flex w-fit items-center gap-2 border-2 border-t-ok px-3 py-1 font-semibold text-t-ok-ink"><CircleCheck aria-hidden className="size-4" />{flow.savedMessage}</p>}
          </div>
        )}
      </div>
      <div className="flex items-center gap-2 border-t border-t-line px-6 py-3">
        {status === "form" && <><button type="button" className={T_BTN_GHOST} onClick={done}>Discard</button><button type="button" data-step="review" className={`${T_BTN_PRIMARY} ml-auto`} onClick={() => focusField(ref.current, flow.review())}>Proof it</button></>}
        {(status === "review" || status === "saving" || status === "error") && <><button type="button" className={T_BTN_GHOST} onClick={flow.back} disabled={status === "saving"}>Edit the draft</button><button type="button" data-step="confirm" className={`${T_BTN_PRIMARY} ml-auto`} disabled={status === "saving" || preview.status !== "ok" || (preview.status === "ok" && !preview.data.valid)} onClick={flow.confirm}>{status === "saving" ? "Filing…" : flow.planned ? "Note as a plan" : "File it"}</button></>}
        {filed && <><button type="button" className={T_BTN_GHOST} onClick={flow.again}>Write another</button><button type="button" className={`${T_BTN_PRIMARY} ml-auto`} onClick={done}>Back to the brief</button></>}
      </div>
    </Sheet>
  );
}

export function Kicker({ children }: { children: ReactNode }) {
  return <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-t-accent">{children}</p>;
}

export function BriefHead({ kicker, title, dek, children }: { kicker: string; title: ReactNode; dek?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-8 border-b border-t-line pb-5">
      <Kicker>{kicker}</Kicker>
      <h1 className="t-display mt-2 max-w-[22ch] text-[clamp(2.2rem,5.5vw,4rem)] leading-[1.02] tracking-tight">{title}</h1>
      {dek && <p className="mt-3 max-w-[62ch] text-[18px] leading-relaxed text-t-ink-2">{dek}</p>}
      {children && <div className="mt-4 flex flex-wrap items-center gap-3">{children}</div>}
    </div>
  );
}
