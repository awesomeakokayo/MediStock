"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { ChevronLeft, Layers, MapPin, Minus, Plus, X } from "lucide-react";
import { useMemo, useState } from "react";
import { BatchList } from "@/components/data-display/batch-list";
import { FloorPlan, type FloorPlanGhost } from "@/components/data-display/floor-plan";
import { FlowTotalsStrip } from "@/components/data-display/flow-totals";
import { MOVEMENT_KINDS } from "@/components/data-display/movement-kinds";
import { MovementList } from "@/components/data-display/movement-list";
import { useFacility } from "@/components/layout/facility-context";
import { useMediaQuery } from "@/components/layout/use-local-pref";
import { useRecord } from "@/components/record/record-context";
import type { RecordCommand, RecordKind } from "@/components/service-gateway/contract";
import { UnavailablePanel } from "@/components/service-gateway/unavailable";
import { useServiceQuery } from "@/components/service-gateway/use-service";
import { Button } from "@/components/ui/button";
import { INPUT } from "@/components/ui/field";
import { formatDay } from "@/components/ui/format";
import { Section } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";

/**
 * Product detail = Study 2, Floor. Where the product is, room by room, what came in and what went
 * out. Pick a room for its numbers; plan a move or an early receipt and see it drawn on the plan;
 * continue in the shared Record drawer with everything pre-filled.
 */

interface Plan {
  kind: "ISSUE" | "RECEIPT";
  from: string;
  to: string;
  qty: number;
  date?: string;
  batchId?: string;
}

const SWITCHER = ["gloves", "gauze", "masks", "saline"];

export function ProductDetailView() {
  const { productId: raw } = useParams<{ productId: string }>();
  const productId = decodeURIComponent(raw);
  const sp = useSearchParams();
  const ctxBatch = sp.get("batch") ?? undefined;
  const ctxLocation = sp.get("location") ?? undefined;
  const { facilityId } = useFacility();
  const { openRecord } = useRecord();
  const tall = !useMediaQuery("(min-width: 700px)", true);
  const [period, setPeriod] = useState<28 | 7>(28);
  const [room, setRoom] = useState<string | undefined>(ctxLocation);
  const [plan, setPlan] = useState<Plan | null>(null);

  const detail = useServiceQuery("inventory.getProductDetail", facilityId ? [facilityId, productId] : null);
  const flows = useServiceQuery("inventory.getLocationFlows", facilityId ? [facilityId, productId, period] : null);
  const stock = useServiceQuery("inventory.listStock", facilityId ? [facilityId] : null);
  const actions = useServiceQuery("overview.listSuggestedActions", facilityId ? [facilityId, productId] : null);
  const history = useServiceQuery("inventory.listMovements", facilityId ? [facilityId, { productId, batchId: ctxBatch, limit: 12 }] : null);
  const d = detail.status === "ok" ? detail.data : null;
  const f = flows.status === "ok" ? flows.data : null;
  const unit = d?.product.unitOfMeasure ?? f?.unitOfMeasure ?? "";
  const storeId = f?.locations.find((l) => l.locationType === "CENTRAL_STORE")?.locationId ?? "CS";

  const command = useMemo<RecordCommand | null>(() => {
    if (!plan || !facilityId) return null;
    const base = { transactionId: "floor-plan-preview", facilityId, productId, quantity: plan.qty, unitOfMeasure: unit, occurredAt: plan.date ?? "" };
    return plan.kind === "RECEIPT" ? { ...base, kind: "RECEIPT", locationId: plan.to } : { ...base, kind: "ISSUE", batchId: plan.batchId, sourceLocationId: plan.from, destinationLocationId: plan.to };
  }, [plan, facilityId, productId, unit]);
  const preview = useServiceQuery("movements.previewMovement", command && (plan?.kind === "ISSUE" || plan?.date) ? [command] : null, "Plan a movement.");

  const ghost: FloorPlanGhost | null = plan
    ? {
        kind: plan.kind,
        fromId: plan.from,
        toId: plan.to,
        quantity: plan.qty,
        label: plan.kind === "RECEIPT" && plan.date ? `+${plan.qty} planned, ${formatDay(plan.date).replace(/ \d{4}$/, "")}` : undefined,
        after: preview.status === "ok" ? Object.fromEntries(preview.data.locations.map((l) => [l.locationId, l.usableAfter])) : undefined,
      }
    : null;

  const suggestedReceipt = actions.status === "ok" ? actions.data.find((a) => a.kind === "RECEIPT") : undefined;
  const suggestedMove = actions.status === "ok" ? actions.data.find((a) => a.kind === "ISSUE") : undefined;
  const planMove = (to?: string, from?: string) => {
    const s = suggestedMove?.prefill;
    setPlan({ kind: "ISSUE", from: from ?? s?.locationId ?? storeId, to: to ?? s?.destinationId ?? f?.locations.find((l) => l.locationId !== storeId)?.locationId ?? "", qty: s?.quantity ?? 5, batchId: s?.batchId ?? ctxBatch });
  };
  const planReceipt = () => {
    const s = suggestedReceipt?.prefill;
    setPlan({ kind: "RECEIPT", from: "SUPPLIER", to: s?.locationId ?? storeId, qty: s?.quantity ?? 10, date: s?.occurredAt });
  };
  const continueInRecord = () => {
    if (!plan) return;
    openRecord(plan.kind === "RECEIPT" ? { kind: "RECEIPT", productId, locationId: plan.to, quantity: plan.qty, occurredAt: plan.date } : { kind: "ISSUE", productId, batchId: plan.batchId, locationId: plan.from, destinationId: plan.to, quantity: plan.qty });
  };
  const record = (kind: RecordKind, locationId?: string) => openRecord({ kind, productId, batchId: ctxBatch, locationId });

  const selected = f?.locations.find((l) => l.locationId === room);
  const products = stock.status === "ok" ? stock.data.filter((r) => SWITCHER.includes(r.productId) || r.productId === productId) : [];

  return (
    <>
      <Link href="/inventory" className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary sm:min-h-0">
        <ChevronLeft aria-hidden className="size-4" />
        Inventory
      </Link>
      <header className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-[26px] font-bold leading-tight tracking-tight text-ink [font-stretch:110%] sm:text-[30px]" tabIndex={-1} data-page-title>
            Where the {d ? d.product.name.split(",")[0].toLowerCase() : `product ${productId}`} {d && /s$/.test(d.product.name.split(",")[0]) ? "are" : "is"}
          </h1>
          <p className="mt-1 max-w-[70ch] text-ink-2">Stock arrives at the store, gets moved to departments, and is used there. Choose a room to see what came in and what went out.</p>
          {d && (
            <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink-2">
              <StatusBadge state={d.state} />
              <span className="font-semibold text-ink tabular">{d.usableQuantity} {unit} usable</span>
              <span>{d.product.localCode}, {d.product.category}</span>
              <StatusBadge state="SIMULATED" label="Preview data" />
            </p>
          )}
        </div>
        <div role="group" aria-label="Period for flows" className="flex shrink-0 self-start rounded-sm border border-line-strong bg-surface p-0.5 lg:self-auto">
          {([28, 7] as const).map((p) => (
            <button key={p} type="button" aria-pressed={period === p} onClick={() => setPeriod(p)} className="min-h-10 rounded-sm px-3 text-sm font-semibold text-ink-2 aria-pressed:bg-primary aria-pressed:text-on-primary">
              {p === 28 ? "Last 4 weeks" : "Last 7 days"}
            </button>
          ))}
        </div>
      </header>

      {products.length > 0 && (
        <nav aria-label="Show on the plan" className="mb-4 flex gap-2 overflow-x-auto pb-1">
          {products.map((r) => (
            <Link key={r.productId} href={`/inventory/${encodeURIComponent(r.productId)}`} aria-current={r.productId === productId ? "page" : undefined} className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-md border border-line-strong bg-surface px-3 text-sm font-semibold text-ink hover:bg-hover aria-[current=page]:border-ink aria-[current=page]:ring-1 aria-[current=page]:ring-ink">
              {r.name.split(",")[0]}
              {r.state !== "OK" && <StatusBadge state={r.state} />}
            </Link>
          ))}
        </nav>
      )}

      {(ctxBatch || ctxLocation) && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-md border border-primary bg-primary-tint px-3 py-2 text-sm text-ink">
          <span className="font-semibold">Working on</span>
          {ctxBatch && <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5"><Layers aria-hidden className="size-3.5 text-ink-2" />Batch {ctxBatch}</span>}
          {ctxLocation && <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5"><MapPin aria-hidden className="size-3.5 text-ink-2" />{f?.locations.find((l) => l.locationId === ctxLocation)?.locationName ?? ctxLocation}</span>}
          <Link href={`/inventory/${encodeURIComponent(productId)}`} className="ml-auto inline-flex min-h-11 items-center gap-1 font-semibold text-primary sm:min-h-0"><X aria-hidden className="size-4" />Clear</Link>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0">
          <div className="overflow-hidden rounded-lg border border-line bg-canvas">
            {f ? <FloorPlan flows={f} tall={tall} selectedId={room} onSelect={(id) => setRoom((r) => (r === id ? undefined : id))} ghost={ghost} /> : flows.status === "unavailable" ? <div className="p-4"><UnavailablePanel serviceKey="inventory.getLocationFlows" title="The floor plan isn't connected yet" /></div> : <p className="p-6 text-ink-2">Loading the floor plan…</p>}
          </div>
          {f && (
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border border-line bg-surface px-4 py-3">
              <span className="text-ink-2">Hospital total</span>
              <b className="text-xl text-ink tabular">{preview.status === "ok" ? preview.data.facilityUsableAfter : f.facilityUsable} {unit}</b>
              <span className="text-sm text-ink-2">
                {plan?.kind === "ISSUE" ? "Unchanged by a move. Only the rooms change." : plan?.kind === "RECEIPT" ? `+${plan.qty} when the delivery is counted in.` : d?.runway?.runsOutOn ? `About ${d.runway.daysOfCover} days at ${d.runway.averageDailyConsumption} used a day. Runs out ${formatDay(d.runway.runsOutOn, true).replace(/ \d{4}$/, "")}.` : d?.runway?.expiring ? `Enough for ${Math.round(d.runway.daysOfCover ?? 0)} days, but ${d.runway.expiring.quantityAtRisk} of batch ${d.runway.expiring.batchNumber} expire ${formatDay(d.runway.expiring.date).replace(/ \d{4}$/, "")}.` : ""}
              </span>
            </div>
          )}
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-ink-2" aria-label="Legend">
            {Object.values(MOVEMENT_KINDS).map((m) => (
              <li key={m.kind} className="inline-flex items-center gap-2">
                <span aria-hidden className={`h-1 w-6 rounded-full ${m.solid}`} />
                {m.kind === "RECEIPT" ? "Received from supplier" : m.kind === "ISSUE" ? "Moved inside the hospital" : "Used in patient care (drain size shows quantity)"}
              </li>
            ))}
            <li>Line thickness shows quantity</li>
          </ul>
        </div>

        <aside className="min-w-0 space-y-5 rounded-lg border border-line bg-surface p-5 xl:sticky xl:top-[calc(var(--cg-topbar-h)+1.5rem)] xl:max-h-[calc(100dvh-var(--cg-topbar-h)-3rem)] xl:self-start xl:overflow-y-auto" aria-label="Room and actions">
          {selected ? (
            <div>
              <p className="text-sm text-ink-2">{d?.product.name}</p>
              <h2 className="text-xl font-semibold text-ink">{selected.locationName}: {selected.usable} {unit}{selected.dailyUse ? `, about ${Math.round((selected.usable / selected.dailyUse) * 10) / 10} days` : ""}</h2>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                {(selected.locationType === "CENTRAL_STORE"
                  ? [["Received", `+${f!.receivedIntoStore}`, MOVEMENT_KINDS.RECEIPT], ["Moved out", `−${f!.locations.reduce((a, l) => a + l.movedIn, 0)}`, MOVEMENT_KINDS.ISSUE], ["Left", String(selected.usable), null]]
                  : [["Moved in", `+${selected.movedIn}`, MOVEMENT_KINDS.ISSUE], ["Used", `−${selected.used}`, MOVEMENT_KINDS.CONSUMPTION], ["Left", String(selected.usable), null]]
                ).map(([label, value, m]) => (
                  <div key={label as string} className={`rounded-md bg-canvas p-2 ${m ? `border-t-4 ${(m as typeof MOVEMENT_KINDS.RECEIPT).border}` : ""}`}>
                    <dt className="text-xs text-ink-2">{label as string}</dt>
                    <dd className="text-xl font-semibold text-ink tabular">{value as string}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-2 text-[13px] text-ink-2">Last {f!.windowDays} days.{selected.note ? ` ${selected.note}.` : ""}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {selected.locationType === "CENTRAL_STORE" ? (
                  <Button onClick={() => planMove(undefined, selected.locationId)}>Plan a move from here</Button>
                ) : (
                  <>
                    <Button onClick={() => planMove(selected.locationId)}>Plan a move here</Button>
                    <Button onClick={() => record("CONSUMPTION", selected.locationId)}>Record use here</Button>
                  </>
                )}
                <Button variant="ghost" onClick={() => setRoom(undefined)}>Whole hospital</Button>
              </div>
            </div>
          ) : (
            <div>
              <p className="text-sm text-ink-2">{d?.product.name ?? "Product"}, whole hospital</p>
              <h2 className="text-xl font-semibold text-ink">
                {d?.runway?.runsOutOn ? `Runs out on ${formatDay(d.runway.runsOutOn, true).replace(/ \d{4}$/, "")}` : d?.runway?.expiring ? `Batch ${d.runway.expiring.batchNumber} is stuck in the store` : d ? "No risk in the next three weeks" : "Loading…"}
              </h2>
              {d && <div className="mt-3"><FlowTotalsStrip flow={d.flow} unit={unit} /></div>}
              {detail.status === "unavailable" && <UnavailablePanel serviceKey="inventory.getProductDetail" compact />}
            </div>
          )}

          <div>
            <h3 className="font-semibold text-ink">Act on this</h3>
            <div className="mt-2 grid gap-2">
              {(suggestedReceipt || d?.product) && (
                <button type="button" onClick={planReceipt} aria-pressed={plan?.kind === "RECEIPT"} data-qa="plan-receipt" className="rounded-md bg-ink px-4 py-3 text-left text-on-primary aria-pressed:ring-2 aria-pressed:ring-primary aria-pressed:ring-offset-2">
                  <span className="block font-semibold">Plan {suggestedReceipt ? "an early receipt" : "a receipt"}</span>
                  <span className="block text-sm opacity-80">{suggestedReceipt ? suggestedReceipt.title : "Stock arriving from a supplier into the store"}</span>
                </button>
              )}
              <button type="button" onClick={() => planMove()} aria-pressed={plan?.kind === "ISSUE"} data-qa="plan-move" className="rounded-md border border-line-strong bg-surface px-4 py-3 text-left text-ink hover:bg-hover aria-pressed:ring-2 aria-pressed:ring-primary">
                <span className="block font-semibold">{suggestedMove ? suggestedMove.title : "Plan a move"}</span>
                <span className="block text-sm text-ink-2">Rebalances rooms. Does not change the hospital total.</span>
              </button>
            </div>
            {plan && f && <Planner plan={plan} setPlan={setPlan} locations={f.locations} unit={unit} preview={preview} onContinue={continueInRecord} batches={d?.batches.map((b) => b.batchId) ?? []} />}
          </div>
          <div className="flex flex-wrap gap-2 border-t border-line pt-4">
            <Button onClick={() => record("RECEIPT", storeId)}>Receive</Button>
            <Button onClick={() => record("ISSUE", room ?? storeId)}>Issue to department</Button>
            <Button onClick={() => record("CONSUMPTION", room && room !== storeId ? room : undefined)}>Record use</Button>
          </div>
        </aside>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Section title="Batches" description="First expiry first. Expired and quarantined stock is not usable.">
          {d ? d.batches.length ? <BatchList batches={d.batches} unit={unit} selectedBatchId={ctxBatch} renderActions={(b) => [<Button key="i" onClick={() => openRecord({ kind: "ISSUE", productId, batchId: b.batchId, locationId: b.byLocation[0]?.locationId })}>Issue</Button>, <Button key="u" onClick={() => openRecord({ kind: "CONSUMPTION", productId, batchId: b.batchId })}>Use</Button>]} /> : <p className="text-ink-2">Not batch tracked: counted by quantity only.</p> : <p className="text-ink-2">Loading…</p>}
        </Section>
        <Section title="History" description={ctxBatch ? `Movements for batch ${ctxBatch}, newest first.` : "Every movement for this product, newest first."}>
          {history.status === "ok" ? history.data.length ? <MovementList rows={history.data} showProduct={false} /> : <p className="text-ink-2">No movements yet.</p> : history.status === "unavailable" ? <UnavailablePanel serviceKey="inventory.listMovements" compact /> : <p className="text-ink-2">Loading…</p>}
        </Section>
      </div>
    </>
  );
}

function Planner({ plan, setPlan, locations, unit, preview, onContinue, batches }: { plan: Plan; setPlan: (p: Plan | null) => void; locations: { locationId: string; locationName: string }[]; unit: string; preview: ReturnType<typeof useServiceQuery<"movements.previewMovement">>; onContinue: () => void; batches: string[] }) {
  const m = MOVEMENT_KINDS[plan.kind];
  const opts = locations.map((l) => <option key={l.locationId} value={l.locationId}>{l.locationName}</option>);
  const step = (n: number) => setPlan({ ...plan, qty: Math.max(1, plan.qty + n) });
  return (
    <div className={`mt-3 rounded-md border-2 border-dashed p-3 ${m.border} ${m.tint}`} data-qa="impact">
      <p className={`inline-flex items-center gap-1.5 text-sm font-semibold ${m.text}`}>
        <m.icon aria-hidden className="size-4" />
        Preview: {plan.kind === "RECEIPT" ? "planned receipt" : "move"}
      </p>
      <div className="mt-2 grid gap-2">
        {plan.kind === "ISSUE" ? (
          <>
            <label className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-2 text-sm">
              <span className="text-ink-2">From</span>
              <select className={INPUT} value={plan.from} onChange={(e) => setPlan({ ...plan, from: e.target.value })}>{opts}</select>
            </label>
            <label className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-2 text-sm">
              <span className="text-ink-2">To</span>
              <select className={INPUT} value={plan.to} onChange={(e) => setPlan({ ...plan, to: e.target.value })}>{opts}</select>
            </label>
            {batches.length > 0 && (
              <label className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-2 text-sm">
                <span className="text-ink-2">Batch</span>
                <select className={INPUT} value={plan.batchId ?? ""} onChange={(e) => setPlan({ ...plan, batchId: e.target.value || undefined })}>
                  <option value="">Any batch</option>
                  {batches.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </label>
            )}
          </>
        ) : (
          <label className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-2 text-sm">
            <span className="text-ink-2">Arrives</span>
            <input type="date" className={INPUT} value={plan.date ?? ""} onChange={(e) => setPlan({ ...plan, date: e.target.value })} />
          </label>
        )}
        <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-2 text-sm">
          <span className="text-ink-2">Quantity</span>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => step(-1)} aria-label="Less" className="inline-flex size-10 items-center justify-center rounded-sm border border-line-strong bg-surface"><Minus aria-hidden className="size-4" /></button>
            <span className="min-w-12 text-center text-lg font-semibold tabular" aria-live="polite">{plan.qty}</span>
            <button type="button" onClick={() => step(1)} aria-label="More" className="inline-flex size-10 items-center justify-center rounded-sm border border-line-strong bg-surface"><Plus aria-hidden className="size-4" /></button>
            <span className="text-ink-2">{unit}</span>
          </div>
        </div>
      </div>
      {preview.status === "ok" ? (
        <>
          <table className="mt-3 w-full text-sm">
            <thead>
              <tr className="text-xs text-ink-2">
                <th className="pb-1 text-left font-medium"><span className="sr-only">Where</span></th>
                <th className="pb-1 text-right font-medium">Now</th>
                <th className="pb-1 text-right font-medium">After</th>
              </tr>
            </thead>
            <tbody className="tabular">
              {preview.data.locations.map((l) => (
                <tr key={l.locationId} className="border-t border-line">
                  <td className="py-1">{l.locationName}</td>
                  <td className="py-1 text-right">{l.usableBefore}</td>
                  <td className="py-1 text-right font-semibold">{l.usableAfter}</td>
                </tr>
              ))}
              {preview.data.impacts.map((i) => (
                <tr key={i.label} className="border-t border-line">
                  <td className="py-1">{i.label}</td>
                  <td className="py-1 text-right">{i.before}</td>
                  <td className={`py-1 text-right font-semibold ${i.better ? "text-success-text" : ""}`}>{i.after}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {preview.data.problems.map((p) => <p key={p.message} className="mt-2 text-sm font-medium text-critical-text">{p.message}</p>)}
        </>
      ) : preview.status === "unavailable" ? (
        <div className="mt-2"><UnavailablePanel serviceKey="movements.previewMovement" compact /></div>
      ) : plan.kind === "RECEIPT" && !plan.date ? (
        <p className="mt-2 text-sm text-ink-2">Choose the arrival date to see the effect.</p>
      ) : (
        <p className="mt-2 text-sm text-ink-2">Working out the change…</p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="primary" onClick={onContinue} disabled={plan.kind === "ISSUE" && plan.from === plan.to}>Continue in Record</Button>
        <Button onClick={() => setPlan(null)}>Cancel</Button>
      </div>
    </div>
  );
}
