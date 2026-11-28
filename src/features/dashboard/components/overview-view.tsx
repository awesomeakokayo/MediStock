"use client";

import Link from "next/link";
import { ArrowRight, Map, MousePointerClick } from "lucide-react";
import { useMemo, useState } from "react";
import { BatchList } from "@/components/data-display/batch-list";
import { FlowTotalsStrip } from "@/components/data-display/flow-totals";
import { MOVEMENT_KINDS } from "@/components/data-display/movement-kinds";
import { MovementList } from "@/components/data-display/movement-list";
import { RunwayBar, RunwayScale, StockHistoryChart, offsetDays, stateAt, type RunwayRowModel } from "@/components/data-display/runway-board";
import { useFacility } from "@/components/layout/facility-context";
import { useMediaQuery } from "@/components/layout/use-local-pref";
import { useRecord } from "@/components/record/record-context";
import type { AttentionItem, RecordCommand, RunwayForecast, SuggestedAction } from "@/components/service-gateway/contract";
import { UnavailablePanel } from "@/components/service-gateway/unavailable";
import { useServiceQuery } from "@/components/service-gateway/use-service";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { formatDay } from "@/components/ui/format";
import { StatusBadge } from "@/components/ui/status-badge";

/**
 * Overview = Study 1, Runway. A look-ahead board: every item is a runway, a white line looks
 * ahead, the headline says what is gone by that day, and the evidence panel explains why and
 * previews actions that close the gap. Actions continue in the shared Record drawer.
 */

const HORIZON = 21;
const STEPS = [
  { day: 0, label: "Today" },
  { day: 3, label: "3 days" },
  { day: 7, label: "1 week" },
  { day: 14, label: "2 weeks" },
  { day: 21, label: "3 weeks" },
];
const RISK_DOT: Record<string, string> = { STOCKOUT_RISK: "bg-critical", CONSUMPTION_CHANGE: "bg-warning", EXPIRY_RISK: "bg-warning", PENDING_REVIEW: "bg-info" };
const RISK_SHORT: Record<string, string> = { "gloves-stockout": "Gloves run out", "gloves-usage": "Glove use rising", "gauze-expiry": "Gauze batch expiring" };

function commandFrom(a: SuggestedAction, facilityId: string, unit: string, today: string): RecordCommand {
  const base = { transactionId: `preview-${a.id}`, facilityId, productId: a.prefill.productId, quantity: a.prefill.quantity, unitOfMeasure: unit, occurredAt: a.prefill.occurredAt ?? today };
  if (a.kind === "RECEIPT") return { ...base, kind: "RECEIPT", locationId: a.prefill.locationId ?? "" };
  if (a.kind === "ISSUE") return { ...base, kind: "ISSUE", batchId: a.prefill.batchId, sourceLocationId: a.prefill.locationId ?? "", destinationLocationId: a.prefill.destinationId ?? "" };
  return { ...base, kind: "CONSUMPTION", batchId: a.prefill.batchId, locationId: a.prefill.locationId ?? "" };
}

export function OverviewView() {
  const { facility, facilityId, clock } = useFacility();
  const desktop = useMediaQuery("(min-width: 1280px)", true);
  const [cursor, setCursor] = useState(7);
  const [sel, setSel] = useState<string | null>(null);
  const [risk, setRisk] = useState<string | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const today = clock.status === "ok" ? clock.data.demoToday : null;
  const runways = useServiceQuery("overview.listRunways", facilityId ? [facilityId, HORIZON] : null);
  const attention = useServiceQuery("overview.listAttention", facilityId ? [facilityId] : null);
  const localProfile = useServiceQuery("workspace.getProfile", []);
  const actions = useServiceQuery("overview.listSuggestedActions", facilityId && sel ? [facilityId, sel] : null, "Pick an item.");
  const action = actions.status === "ok" ? actions.data.find((a) => a.id === actionId) ?? null : null;
  const selForecast = runways.status === "ok" ? runways.data.find((r) => r.productId === sel) ?? null : null;
  const preview = useServiceQuery("movements.previewMovement", action && facilityId && today ? [commandFrom(action, facilityId, selForecast?.unitOfMeasure ?? "", today)] : null, "Pick an action.");

  const models: RunwayRowModel[] = useMemo(() => {
    if (runways.status !== "ok") return [];
    return runways.data.map((f) => {
      const applied = preview.status === "ok" && action && f.productId === action.prefill.productId;
      return {
        forecast: f,
        projection: applied && preview.data.projectionAfter ? preview.data.projectionAfter : f.projection,
        ghost: !!(applied && preview.data.projectionAfter),
        ghostDeliveryDay: applied && action.kind === "RECEIPT" && action.prefill.occurredAt && today ? offsetDays(today, action.prefill.occurredAt) : null,
        expiringQty: applied && preview.data.expiringAfter !== undefined ? preview.data.expiringAfter : undefined,
      };
    });
  }, [runways, preview, action, today]);

  function select(productId: string, riskId: string | null = null) {
    setSel(productId);
    setRisk(riskId);
    if (sel !== productId) setActionId(null);
    if (!desktop) setSheetOpen(true);
  }
  function chooseRisk(a: AttentionItem) {
    if (a.kind === "STOCKOUT_RISK") setCursor(7);
    if (a.kind === "EXPIRY_RISK") setCursor(14);
    select(a.productId, a.id);
  }
  function chooseAction(id: string | null) {
    setActionId(id);
    const a = actions.status === "ok" ? actions.data.find((x) => x.id === id) : null;
    if (a?.kind === "RECEIPT") setCursor((c) => Math.max(c, 7));
    if (a && a.prefill.batchId) setCursor(14);
  }

  const cursorDate = today ? formatDay(new Date(Date.parse(`${today}T00:00:00Z`) + cursor * 86_400_000).toISOString().slice(0, 10), true) : `+${cursor} days`;
  const cursorShort = today ? new Date(Date.parse(`${today}T00:00:00Z`) + cursor * 86_400_000).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "short" }) : `+${cursor}`;

  const headline = (() => {
    if (!today || runways.status !== "ok") return null;
    const outs = models.filter((m) => stateAt(m, cursor, today).out);
    const exps = models.filter((m) => stateAt(m, cursor, today).expiredQty > 0);
    const when = cursor === 0 ? "Today" : `By ${cursorDate.replace(/ \d{4}$/, "")}`;
    if (!outs.length && !exps.length) return <>{when}, everything is still on the shelf.</>;
    return (
      <>
        {when},{" "}
        {outs.length > 0 && <span className="text-critical-tint underline decoration-critical decoration-4 underline-offset-[6px]">{outs.map((m) => m.forecast.productName.toLowerCase()).join(", ")} will have run out</span>}
        {outs.length > 0 && exps.length > 0 && " and "}
        {exps.length > 0 && (
          <span className="text-warning-tint underline decoration-warning decoration-4 underline-offset-[6px]">
            {exps.map((m) => `${stateAt(m, cursor, today).expiredQty} ${m.forecast.unitOfMeasure} of ${m.forecast.productName.toLowerCase()}`).join(", ")} will have expired
          </span>
        )}
        .
      </>
    );
  })();

  const evidence = sel ? (
    <Evidence productId={sel} risk={risk} forecast={selForecast} actions={actions} actionId={actionId} onAction={chooseAction} preview={preview} today={today} />
  ) : (
    <IdleEvidence />
  );

  return (
    <>
      {localProfile.status === "ok" && !localProfile.data && (
        <div className="mb-5 flex flex-col gap-2 rounded-md border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold text-ink">Make this demo your own</p>
            <p className="text-sm text-ink-2">Create a local workspace profile and facility, then enter your own products and stock movements. No sign-in or password required.</p>
          </div>
          <Link href="/settings" className="inline-flex min-h-11 shrink-0 items-center gap-2 font-semibold text-primary hover:underline">Create local workspace <ArrowRight aria-hidden className="size-4" /></Link>
        </div>
      )}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_21rem] 2xl:grid-cols-[minmax(0,1fr)_26rem]">
      <section className="on-dark min-w-0 rounded-lg bg-sidebar p-4 text-sidebar-text sm:p-6" aria-label="Look ahead">
        <p className="text-sm text-sidebar-muted">Overview{facility ? `, ${facility.name}` : ""}{today ? `, ${formatDay(today, true)}` : ""}</p>
        <h1 className="mt-2 max-w-[24ch] text-[28px] font-semibold leading-[1.1] tracking-tight text-sidebar-text sm:text-[34px]" tabIndex={-1} data-page-title>
          {headline ?? "Looking ahead"}
        </h1>
        <p className="mt-2 max-w-[62ch] text-sidebar-muted">Each bar shows how long stock lasts at the rate it is being used. Slide the white line forward to see what is on the shelf on that day.</p>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <span id="ahead-label" className="text-sm font-semibold text-sidebar-muted">Look ahead</span>
          <div role="group" aria-labelledby="ahead-label" className="flex max-w-full gap-1 overflow-x-auto rounded-md bg-sidebar-hover p-1">
            {STEPS.map((s) => (
              <button key={s.day} type="button" aria-pressed={cursor === s.day} onClick={() => setCursor(s.day)} className="min-h-10 whitespace-nowrap rounded-sm px-3 text-sm font-semibold text-sidebar-muted aria-pressed:bg-sidebar-text aria-pressed:text-sidebar sm:min-h-9">
                {s.label}
              </button>
            ))}
          </div>
          <span className="text-lg font-semibold tabular">{cursorDate.replace(/ \d{4}$/, "")}</span>
        </div>

        {attention.status === "ok" && (
          <div className="mt-4 flex flex-wrap gap-2" aria-label="Risks found">
            {attention.data.map((a) => (
              <button key={a.id} type="button" onClick={() => chooseRisk(a)} aria-pressed={risk === a.id} data-qa={`risk-${a.id}`} className="inline-flex min-h-10 items-center gap-2 rounded-md border border-sidebar-hover bg-sidebar-hover px-3 text-left text-sm font-semibold text-sidebar-text hover:border-sidebar-muted aria-pressed:border-sidebar-text">
                <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${RISK_DOT[a.kind]}`} />
                {RISK_SHORT[a.id] ?? a.title}
              </button>
            ))}
          </div>
        )}

        <div className="mt-5 rounded-md border border-sidebar-hover">
          {runways.status === "ok" && today ? (
            <>
              <div className="hidden grid-cols-[9rem_minmax(0,1fr)_6.5rem] gap-4 border-b border-sidebar-hover px-4 pb-1 pt-3 text-xs font-semibold text-sidebar-muted md:grid">
                <span className="self-end pb-1">Item</span>
                <RunwayScale horizon={HORIZON} cursor={cursor} cursorLabel={cursorShort} />
                <span className="self-end pb-1 text-right">On {cursorShort}</span>
              </div>
              <ul>
                {models.map((m) => (
                  <li key={m.forecast.productId} className="border-b border-sidebar-hover last:border-b-0">
                    <RunwayRowButton m={m} cursor={cursor} today={today} selected={sel === m.forecast.productId} onSelect={() => select(m.forecast.productId)} />
                  </li>
                ))}
              </ul>
              <div className="grid gap-2 border-t border-sidebar-hover px-4 py-3 md:grid-cols-[9rem_minmax(0,1fr)_6.5rem] md:items-center md:gap-4">
                <label htmlFor="ahead-slider" className="text-sm text-sidebar-muted">Move the line</label>
                <input id="ahead-slider" type="range" min={0} max={HORIZON} value={cursor} onChange={(e) => setCursor(Number(e.target.value))} aria-valuetext={cursorDate} className="w-full accent-[var(--cg-sidebar-text)]" />
              </div>
            </>
          ) : runways.status === "unavailable" ? (
            <div className="p-4 text-ink">
              <UnavailablePanel serviceKey="overview.listRunways" title="Cover forecasts are not connected yet" />
            </div>
          ) : (
            <p className="p-4 text-sidebar-muted">{runways.status === "waiting" ? runways.reason : runways.status === "error" ? runways.message : "Loading the runway…"}</p>
          )}
        </div>

        <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-sidebar-muted" aria-label="Legend">
          <li className="inline-flex items-center gap-2"><span aria-hidden className="h-2.5 w-5 rounded-sm bg-success" />Stock lasts</li>
          <li className="inline-flex items-center gap-2"><span aria-hidden className="h-2.5 w-5 rounded-sm" style={{ backgroundImage: "repeating-linear-gradient(135deg, var(--cg-critical) 0 3px, transparent 3px 6px)" }} />Out of stock</li>
          <li className="inline-flex items-center gap-2"><span aria-hidden className="h-2.5 w-5 rounded-sm" style={{ backgroundImage: "repeating-linear-gradient(135deg, var(--cg-warning) 0 3px, transparent 3px 6px)" }} />Will expire unused</li>
          <li className="inline-flex items-center gap-2"><span aria-hidden className="size-0 border-x-[6px] border-b-[9px] border-x-transparent border-b-marker" />Delivery due</li>
          <li className="inline-flex items-center gap-2"><StatusBadge state="SIMULATED" label="Preview data" /></li>
        </ul>
      </section>

      {desktop ? (
        <aside className="sticky top-[calc(var(--cg-topbar-h)+1.5rem)] max-h-[calc(100dvh-var(--cg-topbar-h)-3rem)] min-w-0 self-start overflow-y-auto rounded-lg border border-line bg-surface p-5" aria-label="Evidence">
          {evidence}
        </aside>
      ) : (
        <Drawer open={sheetOpen && !!sel} onClose={() => setSheetOpen(false)} title={selForecast?.productName ?? "Details"} description="Why the runway looks like this, and what would change it.">
          {evidence}
        </Drawer>
      )}
      </div>
    </>
  );
}

function RunwayRowButton({ m, cursor, today, selected, onSelect }: { m: RunwayRowModel; cursor: number; today: string; selected: boolean; onSelect: () => void }) {
  const f = m.forecast;
  const s = stateAt(m, cursor, today);
  const summary = s.out ? "out of stock" : s.expiredQty ? `${s.expiredQty} ${f.unitOfMeasure} expired` : `${Math.round(s.usable)} ${f.unitOfMeasure} on the shelf`;
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      data-qa={`row-${f.productId}`}
      aria-label={`${f.productName}: ${summary} on the look-ahead day. Show details.`}
      className={`grid w-full grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-2 px-4 py-3 text-left hover:bg-sidebar-hover md:grid-cols-[9rem_minmax(0,1fr)_6.5rem] md:items-center md:gap-4 ${selected ? "bg-sidebar-hover shadow-[inset_3px_0_0_var(--cg-sidebar-marker)]" : ""}`}
    >
      <span className="min-w-0">
        <span className="block truncate font-semibold text-sidebar-text">{f.productName}</span>
        <span className="block text-[13px] text-sidebar-muted tabular">{f.usableQuantity} {f.unitOfMeasure} now</span>
      </span>
      <span className="col-span-2 row-start-2 md:col-span-1 md:row-start-auto">
        <RunwayBar m={m} horizon={HORIZON} cursor={cursor} today={today} />
      </span>
      <span className="justify-self-end text-right text-sm font-bold tabular">
        {s.out ? (
          <span className="text-critical-tint">Out of stock</span>
        ) : s.expiredQty ? (
          <span className="text-warning-tint">{s.expiredQty} expired</span>
        ) : (
          <span className="text-sidebar-text">{Math.round(s.usable)} {f.unitOfMeasure}</span>
        )}
        <span className="block text-xs font-medium text-sidebar-muted">{s.out ? "0 left" : s.expiredQty ? `${Math.round(s.usable)} usable` : "on the shelf"}</span>
      </span>
    </button>
  );
}

function IdleEvidence() {
  return (
    <div>
      <h2 className="text-xl font-semibold text-ink">Pick a bar to see why</h2>
      <p className="mt-1 text-ink-2">Each row is one item. Choose a row, or one of the risks, to see the movements behind it and what would change it.</p>
      <p className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-ink-2">
        <MousePointerClick aria-hidden className="size-4" />
        Three kinds of movement
      </p>
      <ul className="mt-2 space-y-3">
        {Object.values(MOVEMENT_KINDS).map((m) => (
          <li key={m.kind} className="flex gap-3">
            <span className={`mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-sm ${m.tint} ${m.text}`}>
              <m.icon aria-hidden className="size-4" />
            </span>
            <span className="text-sm text-ink-2">
              <b className="text-ink">{m.pastTense}.</b> {m.plain} {m.effect}
            </span>
          </li>
        ))}
      </ul>
      <h3 className="mt-5 text-sm font-semibold text-ink">How a runway is worked out</h3>
      <p className="mt-1 text-sm text-ink-2">Usable stock today, minus the average used per day over the last week, plus confirmed deliveries on the day they arrive. Moves inside the hospital never lengthen a runway.</p>
    </div>
  );
}

function Evidence({ productId, risk, forecast, actions, actionId, onAction, preview, today }: { productId: string; risk: string | null; forecast: RunwayForecast | null; actions: ReturnType<typeof useServiceQuery<"overview.listSuggestedActions">>; actionId: string | null; onAction: (id: string | null) => void; preview: ReturnType<typeof useServiceQuery<"movements.previewMovement">>; today: string | null }) {
  const { facilityId } = useFacility();
  const { openRecord } = useRecord();
  const [mode, setMode] = useState<"where" | "total">("where");
  const detail = useServiceQuery("inventory.getProductDetail", facilityId ? [facilityId, productId] : null);
  const history = useServiceQuery("inventory.getStockHistory", facilityId ? [facilityId, productId, 28] : null);
  const trend = useServiceQuery("inventory.getUsageTrend", facilityId ? [facilityId, productId, 4] : null);
  const moves = useServiceQuery("inventory.listMovements", facilityId ? [facilityId, { productId, limit: 6 }] : null);
  const d = detail.status === "ok" ? detail.data : null;
  const unit = d?.product.unitOfMeasure ?? forecast?.unitOfMeasure ?? "";
  const action = actions.status === "ok" ? actions.data.find((a) => a.id === actionId) ?? null : null;
  const applied = preview.status === "ok" ? preview.data : null;

  const verdict = (() => {
    if (!forecast) return null;
    if (applied && action) {
      const better = applied.impacts.some((i) => i.better);
      return { tone: better ? "success" : "info", title: better ? `With this, ${action.kind === "RECEIPT" ? "the gap closes" : "the risk drops"}.` : "This doesn't change the forecast.", body: action.caveat };
    }
    if (forecast.runsOutOn) {
      const days = forecast.nextDelivery && today ? offsetDays(forecast.runsOutOn, forecast.nextDelivery.date) : null;
      return { tone: "critical", title: `Runs out ${formatDay(forecast.runsOutOn, true).replace(/ \d{4}$/, "")}${days && days > 0 ? `, ${days} days before ${forecast.nextDelivery!.reference} arrives` : ""}.`, body: `${forecast.usableQuantity} ${unit} in the hospital, used at ${forecast.averageDailyConsumption} a day over the last ${forecast.basisDays} days.` };
    }
    if (forecast.expiring) return { tone: "warning", title: `Plenty in stock, but ${forecast.expiring.quantityAtRisk} ${unit} of batch ${forecast.expiring.batchNumber} are on track to expire unused.`, body: `The batch expires ${formatDay(forecast.expiring.date, true)}.` };
    return { tone: "success", title: "Lasts beyond the next three weeks.", body: `${forecast.usableQuantity} ${unit} on hand, used at about ${forecast.averageDailyConsumption} a day.` };
  })();
  const TONE: Record<string, string> = { critical: "bg-critical-tint text-critical-text", warning: "bg-warning-tint text-warning-text", success: "bg-success-tint text-success-text", info: "bg-info-tint text-info-text" };

  const usageFirst = risk === "gloves-usage";
  const usage =
    trend.status === "ok" ? (
      <section className="mt-6">
        <h3 className="font-semibold text-ink">Use is rising, mostly in the Emergency Dept</h3>
        <WeeklyUse weeks={trend.data.weeks} highlight="ED" />
      </section>
    ) : null;

  return (
    <div>
      <h2 className="text-2xl font-semibold tracking-tight text-ink">{forecast?.productName ?? d?.product.name ?? "Item"}</h2>
      {d && <p className="text-sm text-ink-2">{d.product.name}. Reorder point {d.product.reorderPoint}.</p>}
      {verdict && (
        <div className={`mt-4 rounded-md p-3 ${TONE[verdict.tone]}`}>
          <p className="font-semibold">{verdict.title}</p>
          <p className="mt-0.5 text-sm">{verdict.body}</p>
        </div>
      )}

      {usageFirst && usage}

      {history.status === "ok" && history.data.days.length > 0 && forecast && (
        <section className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold text-ink">Stock since 1 November</h3>
            <div role="group" aria-label="Chart view" className="flex rounded-sm border border-line-strong p-0.5 text-sm">
              {(["where", "total"] as const).map((m) => (
                <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className="min-h-9 rounded-sm px-2.5 font-semibold text-ink-2 aria-pressed:bg-primary aria-pressed:text-on-primary">
                  {m === "where" ? "Where it is" : "Hospital total"}
                </button>
              ))}
            </div>
          </div>
          <StockHistoryChart days={history.data.days} receipts={history.data.receipts} reorderPoint={history.data.reorderPoint} forecastDays={forecast.projection.slice(0, 12)} forecastAfter={applied?.projectionAfter?.slice(0, 12)} mode={mode} />
          <p className="text-[13px] text-ink-2">{mode === "where" ? "When stock moves from the store to a ward, the blue band turns rose but the top line stays level. The line only falls when stock is used." : "The hospital total only goes up with a delivery and only goes down when stock is used."}</p>
        </section>
      )}

      {d && (
        <section className="mt-6">
          <h3 className="mb-2 font-semibold text-ink">Last 4 weeks</h3>
          <FlowTotalsStrip flow={d.flow} unit={unit} />
        </section>
      )}

      {!usageFirst && usage}

      {d && d.batches.length > 0 && (
        <section className="mt-6">
          <h3 className="mb-2 font-semibold text-ink">Batches on hand</h3>
          <BatchList batches={d.batches} unit={unit} />
        </section>
      )}

      <section className="mt-6" aria-label="Close the gap">
        <h3 className="font-semibold text-ink">{forecast?.expiring ? "Use it before it expires" : "Close the gap"}</h3>
        {actions.status === "ok" ? (
          actions.data.length ? (
            <div className="mt-2 space-y-2">
              {actions.data.map((a) => {
                const m = MOVEMENT_KINDS[a.kind];
                return (
                  <button key={a.id} type="button" onClick={() => onAction(actionId === a.id ? null : a.id)} aria-pressed={actionId === a.id} data-qa={`act-${a.id}`} className="block w-full rounded-md border-2 border-line bg-surface p-3 text-left hover:border-line-strong aria-pressed:border-primary">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${m.tint} ${m.text} ${m.border}`}>
                        <m.icon aria-hidden className="size-3.5" />
                        {a.planned ? `${m.pastTense}, planned` : m.pastTense}
                      </span>
                      <span className="font-semibold text-ink">{a.title}</span>
                    </span>
                    <span className="mt-1 block text-sm text-ink-2">{a.summary}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="mt-1 text-sm text-ink-2">Nothing to do: this item lasts beyond the look-ahead window.</p>
          )
        ) : actions.status === "unavailable" ? (
          <div className="mt-2"><UnavailablePanel serviceKey="overview.listSuggestedActions" compact /></div>
        ) : null}

        {action && (
          <div className="mt-3 rounded-md border-2 border-dashed border-primary bg-primary-tint/40 p-3" data-qa="impact">
            <p className="text-sm font-semibold text-ink-2">Preview: {action.title}</p>
            {preview.status === "ok" ? (
              <table className="mt-2 w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-ink-2">
                    <th className="pb-1 font-medium"><span className="sr-only">Measure</span></th>
                    <th className="pb-1 text-right font-medium">Now</th>
                    <th className="pb-1 text-right font-medium">With this</th>
                  </tr>
                </thead>
                <tbody className="tabular">
                  {preview.data.impacts.map((i) => (
                    <tr key={i.label} className="border-t border-line">
                      <td className="py-1.5 pr-2">{i.label}</td>
                      <td className="py-1.5 text-right">{i.before}</td>
                      <td className={`py-1.5 text-right font-semibold ${i.better ? "text-success-text" : "text-ink"}`}>{i.after}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : preview.status === "unavailable" ? (
              <div className="mt-2"><UnavailablePanel serviceKey="movements.previewMovement" compact /></div>
            ) : (
              <p className="mt-2 text-sm text-ink-2">Working out the effect…</p>
            )}
            <p className="mt-2 text-[13px] text-ink-2">{action.caveat}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => openRecord({ kind: action.kind, productId: action.prefill.productId, batchId: action.prefill.batchId, locationId: action.prefill.locationId, destinationId: action.prefill.destinationId, quantity: action.prefill.quantity, occurredAt: action.prefill.occurredAt })}>
                Continue in Record
              </Button>
              <Button onClick={() => onAction(null)}>Cancel preview</Button>
            </div>
          </div>
        )}
      </section>

      <Link href={`/inventory/${encodeURIComponent(productId)}`} className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary sm:min-h-9">
        <Map aria-hidden className="size-4" />
        See where it is on the floor plan
        <ArrowRight aria-hidden className="size-4" />
      </Link>

      {moves.status === "ok" && moves.data.length > 0 && (
        <section className="mt-5">
          <h3 className="font-semibold text-ink">Latest movements</h3>
          <MovementList rows={moves.data} showProduct={false} />
        </section>
      )}
    </div>
  );
}

function WeeklyUse({ weeks, highlight }: { weeks: { label: string; used: number; byLocation: Record<string, number> }[]; highlight: string }) {
  const max = Math.max(1, ...weeks.map((w) => w.used));
  const first = weeks[0], last = weeks[weeks.length - 1];
  return (
    <div>
      <div className="mt-3 grid h-32 grid-cols-4 items-end gap-2" aria-hidden>
        {weeks.map((w) => {
          const hi = w.byLocation[highlight] ?? 0;
          return (
            <div key={w.label} className="flex h-full flex-col justify-end text-center">
              <span className="text-sm font-semibold text-ink tabular">{w.used}</span>
              <span className="rounded-t-sm bg-chart-2" style={{ height: `${(hi / max) * 90}px` }} />
              <span className="bg-chart-4/60" style={{ height: `${((w.used - hi) / max) * 90}px` }} />
              <span className="mt-1 text-xs text-ink-2">{w.label}</span>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-[13px] text-ink-2">
        <span className="mr-1 inline-block h-2.5 w-3 rounded-sm bg-chart-2 align-middle" /> Emergency Dept <span className="ml-3 mr-1 inline-block h-2.5 w-3 rounded-sm bg-chart-4/60 align-middle" /> other departments. ED went from {first.byLocation[highlight]} to {last.byLocation[highlight]} a week; the whole hospital from {first.used} to {last.used}.
      </p>
    </div>
  );
}
