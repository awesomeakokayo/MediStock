"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Boxes, CalendarClock, CircleAlert, Download, FlaskConical, PackageCheck, Plus, RotateCcw, ShieldCheck, Stethoscope, TrendingUp, Upload, UserRound, Wrench, type LucideIcon } from "lucide-react";
import { useFacility } from "@/components/layout/facility-context";
import type { EquipmentAssetInput, EquipmentCondition, EquipmentStatus, FacilityType, LocationType, ProductStockRow, RunwayForecast, SimulatedMatchStatus, StockMovementType, WorkspaceSetup } from "@/components/service-gateway/contract";
import { UnavailablePanel } from "@/components/service-gateway/unavailable";
import { useServiceAction, useServiceQuery } from "@/components/service-gateway/use-service";
import { Button } from "@/components/ui/button";
import { PageHeader, Section } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDay } from "@/components/ui/format";
import { INPUT } from "@/components/ui/field";
import { MovementList } from "@/components/data-display/movement-list";
import { MOVEMENT_KINDS } from "@/components/data-display/movement-kinds";

function Metric({ label, value, detail, icon: Icon, tone = "neutral" }: { label: string; value: string | number; detail: string; icon: LucideIcon; tone?: "neutral" | "warning" | "critical" }) {
  const toneClass = tone === "critical" ? "border-l-4 border-l-critical" : tone === "warning" ? "border-l-4 border-l-warning" : "border-l-4 border-l-primary";
  return (
    <div className={`min-w-0 rounded-md border border-line bg-surface p-4 ${toneClass}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-ink-2">{label}</p>
        <Icon aria-hidden className="size-4 shrink-0 text-ink-2" />
      </div>
      <p className="mt-3 text-3xl font-semibold tracking-tight text-ink tabular">{value}</p>
      <p className="mt-1 text-xs text-ink-2">{detail}</p>
    </div>
  );
}

function UsageTrendCard({ facilityId, product }: { facilityId: string; product: ProductStockRow }) {
  const trend = useServiceQuery("inventory.getUsageTrend", [facilityId, product.productId, 4]);
  return (
    <article className="rounded-md border border-line bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold text-ink">{product.name}</h3>
          <p className="mt-0.5 text-xs text-ink-2">{product.category} · {product.unitOfMeasure}</p>
        </div>
        <StatusBadge state={product.state} />
      </div>
      {trend.status === "ok" ? (
        <>
          <div className="mt-5 grid h-28 grid-cols-4 items-end gap-3" role="img" aria-label={`Four-week recorded consumption for ${product.name}`}>
            {trend.data.weeks.map((week, index) => {
              const peak = Math.max(1, ...trend.data.weeks.map((item) => item.used));
              const height = Math.max(8, (week.used / peak) * 100);
              return (
                <div key={week.label} className="flex h-full flex-col items-center justify-end gap-2">
                  <span className="text-xs font-semibold text-ink tabular">{week.used}</span>
                  <div className="flex h-16 w-full items-end rounded-t-sm bg-canvas">
                    <div className={`w-full rounded-t-sm ${index === trend.data.weeks.length - 1 ? "bg-primary" : "bg-chart-1"}`} style={{ height: `${height}%` }} />
                  </div>
                  <span className="text-[11px] text-ink-2">{week.label}</span>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3 text-xs text-ink-2">
            {Object.entries(trend.data.weeks[trend.data.weeks.length - 1]?.byLocation ?? {}).slice(0, 3).map(([location, used]) => (
              <span key={location}>{location}: <strong className="text-ink tabular">{used}</strong></span>
            ))}
          </div>
        </>
      ) : trend.status === "unavailable" ? (
        <p className="mt-4 text-sm text-ink-2">Usage history is not connected yet.</p>
      ) : (
        <p className="mt-4 text-sm text-ink-2">{trend.status === "error" ? trend.message : "Loading recorded usage…"}</p>
      )}
      <Link href={`/inventory/${encodeURIComponent(product.productId)}`} className="mt-3 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-primary hover:underline">
        View product history <ArrowRight aria-hidden className="size-4" />
      </Link>
    </article>
  );
}

function ResearchEvidence() {
  const findings = [
    { value: "−9.4 pts", label: "Emergency department performance", detail: "Median gap below the pre-pandemic baseline in 2024 across all 32 countries.", icon: ArrowDownRight },
    { value: "+31%", label: "Elective waiting times", detail: "Median wait-time level remained above the pre-pandemic baseline in 2024.", icon: ArrowUpRight },
    { value: "−4.8%", label: "Hospital beds per 1,000 people", detail: "Change between 2019 and 2024, while health spending per person increased.", icon: ArrowDownRight },
    { value: "+19%", label: "Health expenditure per person", detail: "Nominal USD change between 2019 and 2024.", icon: TrendingUp },
  ];
  return (
    <Section
      title="Why resource visibility matters"
      description="Evidence from the 10Alytics challenge dataset. The dataset is synthetic and does not contain facility inventory or wastage records."
      actions={<StatusBadge state="SIMULATED" label="Synthetic research data" />}
    >
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {findings.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="rounded-md bg-canvas p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-2xl font-semibold tracking-tight text-ink tabular">{item.value}</span>
                <Icon aria-hidden className="size-4 text-ink-2" />
              </div>
              <h3 className="mt-2 text-sm font-semibold text-ink">{item.label}</h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-2">{item.detail}</p>
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex flex-col gap-2 border-t border-line pt-3 text-sm text-ink-2 sm:flex-row sm:items-center sm:justify-between">
        <p>32 countries · 212 regions · 2018–2024</p>
        <Link href="https://github.com/awesomeakokayo/MediStock/tree/main/analysis" target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-1 font-semibold text-primary hover:underline">
          View reproducible analysis <ArrowRight aria-hidden className="size-4" />
        </Link>
      </div>
    </Section>
  );
}


const MOVEMENT_FILTERS: { label: string; types?: StockMovementType[] }[] = [
  { label: "All" },
  { label: MOVEMENT_KINDS.RECEIPT.pastTense, types: ["RECEIPT"] },
  { label: MOVEMENT_KINDS.ISSUE.pastTense, types: ["INTERNAL_TRANSFER_OUT", "INTERNAL_TRANSFER_IN"] },
  { label: MOVEMENT_KINDS.CONSUMPTION.pastTense, types: ["CONSUMPTION"] },
  { label: MOVEMENT_KINDS.RETURN.pastTense, types: ["RETURN_FROM_DEPARTMENT", "RETURN_TO_STORE"] },
  { label: MOVEMENT_KINDS.WASTE.pastTense, types: ["WASTAGE", "EXPIRY"] },
  { label: MOVEMENT_KINDS.ADJUSTMENT.pastTense, types: ["ADJUSTMENT_IN", "ADJUSTMENT_OUT"] },
];

export function MovementsView() {
  const { facility, facilityId } = useFacility();
  const [filter, setFilter] = useState(0);
  const rows = useServiceQuery("inventory.listMovements", facilityId ? [facilityId, { types: MOVEMENT_FILTERS[filter].types, limit: 100 }] : null);

  return (
    <>
      <PageHeader
        title="Stock movements"
        description={`A traceable ledger of receipts, internal issues, recorded use, returns, wastage and count adjustments${facility ? ` at ${facility.name}` : ""}.`}
        meta={<StatusBadge state="SIMULATED" label="Synthetic demo data" />}
      />
      <div role="group" aria-label="Filter movements by type" className="mb-4 flex flex-wrap gap-2">
        {MOVEMENT_FILTERS.map((item, index) => (
          <button
            key={item.label}
            type="button"
            aria-pressed={filter === index}
            onClick={() => setFilter(index)}
            className="inline-flex min-h-10 items-center rounded-sm border border-line-strong bg-surface px-3 text-sm font-semibold text-ink aria-pressed:border-primary aria-pressed:bg-primary-tint aria-pressed:text-primary"
          >
            {item.label}
          </button>
        ))}
      </div>
      <Section title="Movement ledger" description="Newest first. The sign indicates the effect on the selected location, not necessarily the whole facility.">
        {rows.status === "ok" ? (
          rows.data.length ? <MovementList rows={rows.data} /> : <p className="py-5 text-sm text-ink-2">No movements match this filter yet. Record a receipt or another stock event to populate the ledger.</p>
        ) : rows.status === "unavailable" ? (
          <UnavailablePanel serviceKey="inventory.listMovements" />
        ) : (
          <p className="py-5 text-sm text-ink-2">{rows.status === "error" ? rows.message : rows.status === "waiting" ? rows.reason : "Loading movement history…"}</p>
        )}
      </Section>
    </>
  );
}

export function AnalyticsView() {
  const { facilityId, facility } = useFacility();
  const stock = useServiceQuery("inventory.listStock", facilityId ? [facilityId] : null);
  const movements = useServiceQuery("inventory.listMovements", facilityId ? [facilityId, { limit: 100 }] : null);
  const rows = stock.status === "ok" ? stock.data : [];
  const low = rows.filter((row) => row.state === "LOW" || row.state === "STOCKOUT").length;
  const expiring = rows.filter((row) => row.state === "EXPIRING" || row.state === "EXPIRED").length;
  const consumedEvents = movements.status === "ok" ? movements.data.filter((row) => row.type === "CONSUMPTION").length : null;
  const usageProducts = rows.slice(0, 4);

  return (
    <>
      <PageHeader
        eyebrow="OPERATIONS INTELLIGENCE"
        title="Analytics"
        description={`Understand what is moving, what is being used and where supply risk is building${facility ? ` at ${facility.name}` : ""}.`}
        meta={<StatusBadge state="SIMULATED" label="Synthetic demo data" />}
      />
      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Tracked products" value={stock.status === "ok" ? rows.length : "—"} detail="Products in this facility catalogue" icon={Boxes} />
        <Metric label="Low / out of stock" value={stock.status === "ok" ? low : "—"} detail="Products requiring a stock review" icon={CircleAlert} tone={low ? "critical" : "neutral"} />
        <Metric label="Expiry attention" value={stock.status === "ok" ? expiring : "—"} detail="Products with an expiry-related state" icon={CalendarClock} tone={expiring ? "warning" : "neutral"} />
        <Metric label="Recorded use events" value={consumedEvents ?? "—"} detail="Consumption events in the available demo ledger" icon={PackageCheck} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.8fr)]">
        <Section title="Consumption by product" description="Weekly recorded consumption from the facility's synthetic demo history. Quantities retain each product's own unit.">
          {stock.status === "ok" ? (
            usageProducts.length ? (
              <div className="grid gap-3 md:grid-cols-2">
                {usageProducts.map((product) => <UsageTrendCard key={product.productId} facilityId={facilityId!} product={product} />)}
              </div>
            ) : <p className="text-sm text-ink-2">No product records are available for this facility.</p>
          ) : stock.status === "unavailable" ? <UnavailablePanel serviceKey="inventory.listStock" /> : <p className="text-sm text-ink-2">{stock.status === "error" ? stock.message : "Loading product data…"}</p>}
        </Section>

        <div className="space-y-6">
          <Section title="How to read these numbers" description="Keep the resource lifecycle measures separate.">
            <ol className="space-y-3">
              {[
                ["Received", "Confirmed stock entering a facility."],
                ["Issued", "Stock moved from one location to another. Facility total does not change."],
                ["Consumed", "Stock explicitly recorded as used."],
                ["Wasted / expired", "Stock removed from usable inventory, with a reason."],
              ].map(([title, body], index) => (
                <li key={title} className="flex gap-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-tint text-xs font-semibold text-primary">{index + 1}</span>
                  <div><p className="text-sm font-semibold text-ink">{title}</p><p className="text-xs leading-relaxed text-ink-2">{body}</p></div>
                </li>
              ))}
            </ol>
          </Section>
          <Section title="Data integrity" description="The dashboard distinguishes recorded facts from estimates.">
            <div className="flex items-start gap-3">
              <ShieldCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-success-text" />
              <div><p className="text-sm font-semibold text-ink">Ledger-based reporting</p><p className="mt-1 text-xs leading-relaxed text-ink-2">Consumption is counted only from explicit consumption events. A transfer to a ward is not treated as proof that an item was used.</p></div>
            </div>
            <div className="mt-3 flex items-start gap-3">
              <FlaskConical aria-hidden className="mt-0.5 size-5 shrink-0 text-demo-text" />
              <div><p className="text-sm font-semibold text-ink">Demo data is synthetic</p><p className="mt-1 text-xs leading-relaxed text-ink-2">The challenge dataset motivates the problem. These facility-level records are separate simulated examples, not observations from those 32 countries.</p></div>
            </div>
          </Section>
        </div>
      </div>

      <div className="mt-6">
        <ResearchEvidence />
      </div>
    </>
  );
}

function RunwayCard({ forecast }: { forecast: RunwayForecast }) {
  const days = forecast.daysOfCover;
  return (
    <article className="rounded-md border border-line bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h3 className="font-semibold text-ink">{forecast.productName}</h3><p className="mt-0.5 text-xs text-ink-2">{forecast.usableQuantity} {forecast.unitOfMeasure} usable now</p></div>
        <StatusBadge state={forecast.state} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-sm bg-canvas p-3"><p className="text-xs text-ink-2">Estimated cover</p><p className="mt-1 text-xl font-semibold text-ink tabular">{days === null ? "Not enough data" : `${Math.round(days * 10) / 10} days`}</p></div>
        <div className="rounded-sm bg-canvas p-3"><p className="text-xs text-ink-2">Average daily use</p><p className="mt-1 text-xl font-semibold text-ink tabular">{forecast.averageDailyConsumption === null ? "—" : `${forecast.averageDailyConsumption} ${forecast.unitOfMeasure}`}</p></div>
      </div>
      <div className="mt-3 space-y-1 text-sm text-ink-2">
        {forecast.runsOutOn && <p className="font-medium text-critical-text">Projected stockout: {formatDay(forecast.runsOutOn, true)}</p>}
        {forecast.expiring && <p className="font-medium text-warning-text">{forecast.expiring.quantityAtRisk} {forecast.unitOfMeasure} at expiry risk · {formatDay(forecast.expiring.date, true)}</p>}
        {forecast.nextDelivery && <p>Next expected delivery: {forecast.nextDelivery.quantity} {forecast.unitOfMeasure} · {formatDay(forecast.nextDelivery.date, true)}</p>}
        <p className="text-xs">Estimate based on {forecast.basisDays} days of recorded history. Not a purchase order.</p>
      </div>
      <Link href={`/inventory/${encodeURIComponent(forecast.productId)}`} className="mt-3 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-primary hover:underline">Inspect stock and batches <ArrowRight aria-hidden className="size-4" /></Link>
    </article>
  );
}

export function RecommendationsView() {
  const { facilityId, facility } = useFacility();
  const runways = useServiceQuery("overview.listRunways", facilityId ? [facilityId, 21] : null);
  const attention = useServiceQuery("overview.listAttention", facilityId ? [facilityId] : null);
  const risky = runways.status === "ok" ? runways.data.filter((item) => item.state !== "OK" || item.expiring || item.runsOutOn) : [];

  return (
    <>
      <PageHeader
        eyebrow="PLAN AHEAD"
        title="Recommendations"
        description={`Review stock-cover and expiry signals before they become operational problems${facility ? ` at ${facility.name}` : ""}.`}
        meta={<><StatusBadge state="ESTIMATE" label="Planning estimates" /><span className="text-xs text-ink-2">Rule-based demo forecasts · human review required</span></>}
      />
      {attention.status === "ok" && attention.data.length > 0 && (
        <Section title="Needs attention" description="Signals raised from the current demo scenario." className="mb-6">
          <div className="divide-y divide-line">
            {attention.data.map((item) => (
              <div key={item.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2"><StatusBadge state={item.state} /><p className="font-semibold text-ink">{item.title}</p></div>
                  <p className="mt-1 max-w-[72ch] text-sm text-ink-2">{item.detail}</p>
                </div>
                <Link href={`/inventory/${encodeURIComponent(item.productId)}`} className="inline-flex min-h-10 shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:underline">Review item <ArrowRight aria-hidden className="size-4" /></Link>
              </div>
            ))}
          </div>
        </Section>
      )}
      <Section title="Stock runway" description="How long current usable stock is expected to last at the recorded rate of use.">
        {runways.status === "ok" ? (
          <div className="grid gap-3 lg:grid-cols-2">
            {(risky.length ? risky : runways.data).map((forecast) => <RunwayCard key={forecast.productId} forecast={forecast} />)}
          </div>
        ) : runways.status === "unavailable" ? <UnavailablePanel serviceKey="overview.listRunways" /> : <p className="text-sm text-ink-2">{runways.status === "error" ? runways.message : "Loading stock forecasts…"}</p>}
      </Section>
      <div className="mt-6">
        <Section title="AI integration roadmap" description="A staged plan. The current demo uses deterministic local calculations; no external AI model is connected.">
          <ol className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {[
              ["NOW", "Reliable data layer", "Capture receipts, transfers, consumption, expiry and equipment events. Every insight depends on clean operational records.", "success"],
              ["PHASE 2", "Demand forecasting", "Evaluate moving averages and seasonal baselines against recorded history. Show forecast horizon, data sufficiency and error.", "info"],
              ["PHASE 3", "AI operations assistant", "Add a server-side model adapter to explain authorised inventory metrics, answer operational questions and cite the records behind each answer.", "info"],
              ["PHASE 4", "Network intelligence", "Use verified facility signals to recommend eligible surplus matches, with batch, shelf-life, handling and human-approval checks.", "warning"],
            ].map(([tag, title, detail, tone]) => (
              <li key={tag} className="rounded-md border border-line bg-surface p-4">
                <span className={`inline-flex rounded-sm px-2 py-1 text-[11px] font-bold tracking-wide ${tone === "success" ? "bg-success-tint text-success-text" : tone === "warning" ? "bg-warning-tint text-warning-text" : "bg-info-tint text-info-text"}`}>{tag}</span>
                <h3 className="mt-3 font-semibold text-ink">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-ink-2">{detail}</p>
              </li>
            ))}
          </ol>
          <p className="mt-4 flex items-start gap-2 border-t border-line pt-3 text-xs leading-relaxed text-ink-2"><ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-success-text" />AI will explain and prioritise operational information, not diagnose patients, prescribe treatment, execute purchases or transfer stock. Model credentials stay on the future backend, never in the browser.</p>
        </Section>
      </div>
      <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-ink-2"><FlaskConical aria-hidden className="mt-0.5 size-4 shrink-0" />All forecasts use synthetic demo records. They are operational planning estimates, not clinical guidance and not automatically executed procurement actions.</p>
    </>
  );
}

export function EquipmentView() {
  const { facilityId } = useFacility();
  const assets = useServiceQuery("equipment.listAssets", facilityId ? [facilityId] : null);
  const events = useServiceQuery("equipment.listEvents", facilityId ? [facilityId] : null);
  const locations = useServiceQuery("inventory.listLocations", facilityId ? [facilityId] : null);
  const createAsset = useServiceAction("equipment.createAsset");
  const updateAsset = useServiceAction("equipment.updateAsset");
  const recordMaintenance = useServiceAction("equipment.recordMaintenance");
  const [showForm, setShowForm] = useState(false);
  const [maintenanceFor, setMaintenanceFor] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [locationName, setLocationName] = useState("");
  const [locationType, setLocationType] = useState<LocationType>("DEPARTMENT");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState<EquipmentAssetInput>({
    facilityId: facilityId ?? "", assetTag: "", name: "", category: "", serialNumber: "",
    manufacturer: "", model: "", locationId: "", condition: "GOOD", status: "AVAILABLE",
    acquiredAt: new Date().toISOString().slice(0, 10), maintenanceDueAt: "", notes: "",
  });
  const [maintenance, setMaintenance] = useState({ occurredAt: new Date().toISOString().slice(0, 10), summary: "", nextDueAt: "" });

  const change = async (assetId: string, patch: Partial<Pick<import("@/components/service-gateway/contract").EquipmentAsset, "locationId" | "condition" | "status">>) => {
    setError(null);
    try {
      if (!updateAsset.run) throw new Error("Asset updates are unavailable.");
      await updateAsset.run(assetId, patch, "Updated by the local demo user.");
      setMessage("Equipment record updated.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  };

  return (
    <>
      <PageHeader eyebrow="ASSET REGISTER" title="Equipment" description="Register, locate and maintain reusable assets. Equipment is tracked separately from consumable stock." meta={<StatusBadge state="SIMULATED" label="Saved in this browser" />} actions={<Button variant="primary" onClick={() => setShowForm((value) => !value)}><Plus aria-hidden className="size-4" />{showForm ? "Close form" : "Register equipment"}</Button>} />
      {showForm && (
        <Section title="Register an asset" description="Create an identifiable equipment record. This does not add to medicine or consumable stock." className="mb-6">
          <form className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" onSubmit={async (event) => {
            event.preventDefault(); setBusy(true); setError(null); setMessage(null);
            try {
              if (!facilityId || !createAsset.run) throw new Error("Select a facility before registering equipment.");
              await createAsset.run({ ...form, facilityId, maintenanceDueAt: form.maintenanceDueAt || undefined, notes: form.notes || undefined });
              setMessage("Equipment asset registered and saved locally.");
              setForm((current) => ({ ...current, assetTag: "", name: "", category: "", serialNumber: "", manufacturer: "", model: "", notes: "" }));
              setShowForm(false);
            } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
            finally { setBusy(false); }
          }}>
            <label className="grid gap-1 text-sm font-medium text-ink">Asset tag<input required className={INPUT} value={form.assetTag} onChange={(e) => setForm((v) => ({ ...v, assetTag: e.target.value }))} placeholder="e.g. EQ-ICU-004" /></label>
            <label className="grid gap-1 text-sm font-medium text-ink">Equipment name<input required className={INPUT} value={form.name} onChange={(e) => setForm((v) => ({ ...v, name: e.target.value }))} placeholder="e.g. Patient monitor" /></label>
            <label className="grid gap-1 text-sm font-medium text-ink">Category<input required className={INPUT} value={form.category} onChange={(e) => setForm((v) => ({ ...v, category: e.target.value }))} placeholder="e.g. Monitoring" /></label>
            <label className="grid gap-1 text-sm font-medium text-ink">Serial number<input className={INPUT} value={form.serialNumber} onChange={(e) => setForm((v) => ({ ...v, serialNumber: e.target.value }))} /></label>
            <label className="grid gap-1 text-sm font-medium text-ink">Manufacturer<input className={INPUT} value={form.manufacturer} onChange={(e) => setForm((v) => ({ ...v, manufacturer: e.target.value }))} /></label>
            <label className="grid gap-1 text-sm font-medium text-ink">Model<input className={INPUT} value={form.model} onChange={(e) => setForm((v) => ({ ...v, model: e.target.value }))} /></label>
            <label className="grid gap-1 text-sm font-medium text-ink">Current location<select required className={INPUT} value={form.locationId} onChange={(e) => setForm((v) => ({ ...v, locationId: e.target.value }))}><option value="">Choose location</option>{locations.status === "ok" && locations.data.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}</select></label>
            <label className="grid gap-1 text-sm font-medium text-ink">Condition<select className={INPUT} value={form.condition} onChange={(e) => setForm((v) => ({ ...v, condition: e.target.value as EquipmentCondition }))}><option value="GOOD">Good</option><option value="NEEDS_REPAIR">Needs repair</option><option value="DAMAGED">Damaged</option><option value="OUT_OF_SERVICE">Out of service</option></select></label>
            <label className="grid gap-1 text-sm font-medium text-ink">Status<select className={INPUT} value={form.status} onChange={(e) => setForm((v) => ({ ...v, status: e.target.value as EquipmentStatus }))}><option value="AVAILABLE">Available</option><option value="IN_USE">In use</option><option value="MAINTENANCE">In maintenance</option><option value="RETIRED">Retired</option></select></label>
            <label className="grid gap-1 text-sm font-medium text-ink">Acquired on<input required type="date" className={INPUT} value={form.acquiredAt} onChange={(e) => setForm((v) => ({ ...v, acquiredAt: e.target.value }))} /></label>
            <label className="grid gap-1 text-sm font-medium text-ink">Next maintenance date<input type="date" className={INPUT} value={form.maintenanceDueAt} onChange={(e) => setForm((v) => ({ ...v, maintenanceDueAt: e.target.value }))} /></label>
            <label className="grid gap-1 text-sm font-medium text-ink sm:col-span-2 xl:col-span-3">Notes<textarea className={INPUT} rows={2} value={form.notes} onChange={(e) => setForm((v) => ({ ...v, notes: e.target.value }))} /></label>
            {error && <p role="alert" className="text-sm font-medium text-critical-text sm:col-span-2 xl:col-span-3">{error}</p>}
            <div className="flex gap-2 sm:col-span-2 xl:col-span-3"><Button type="submit" variant="primary" disabled={busy}>{busy ? "Saving…" : "Save asset"}</Button><Button type="button" onClick={() => setShowForm(false)}>Cancel</Button></div>
          </form>
        </Section>
      )}

      {message && <p role="status" className="mb-4 text-sm font-medium text-success-text">{message}</p>}
      {error && !showForm && <p role="alert" className="mb-4 text-sm font-medium text-critical-text">{error}</p>}

      <Section title="Equipment register" description="Asset count, location, condition and status are independent from consumable stock.">
        {assets.status === "ok" ? (
          assets.data.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-canvas text-left text-ink-2"><tr><th className="px-3 py-2">Asset</th><th className="px-3 py-2">Location</th><th className="px-3 py-2">Condition</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Maintenance due</th><th className="px-3 py-2">Activity</th></tr></thead>
              <tbody>
                {assets.data.map((asset) => (
                  <tr key={asset.id} className="border-t border-line align-top">
                    <td className="px-3 py-3"><p className="font-semibold text-ink">{asset.name}</p><p className="text-xs text-ink-2">{asset.assetTag}{asset.serialNumber ? ` · SN ${asset.serialNumber}` : ""}</p></td>
                    <td className="px-3 py-3"><select className={INPUT} value={asset.locationId} aria-label={`Location for ${asset.assetTag}`} onChange={(e) => void change(asset.id, { locationId: e.target.value })}>{locations.status === "ok" && locations.data.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}</select></td>
                    <td className="px-3 py-3"><select className={INPUT} value={asset.condition} aria-label={`Condition for ${asset.assetTag}`} onChange={(e) => void change(asset.id, { condition: e.target.value as EquipmentCondition })}><option value="GOOD">Good</option><option value="NEEDS_REPAIR">Needs repair</option><option value="DAMAGED">Damaged</option><option value="OUT_OF_SERVICE">Out of service</option></select></td>
                    <td className="px-3 py-3"><select className={INPUT} value={asset.status} aria-label={`Status for ${asset.assetTag}`} onChange={(e) => void change(asset.id, { status: e.target.value as EquipmentStatus })}><option value="AVAILABLE">Available</option><option value="IN_USE">In use</option><option value="MAINTENANCE">Maintenance</option><option value="RETIRED">Retired</option></select></td>
                    <td className="px-3 py-3 tabular">{asset.maintenanceDueAt ?? "Not set"}</td>
                    <td className="px-3 py-3"><Button onClick={() => setMaintenanceFor(maintenanceFor === asset.id ? null : asset.id)}><Wrench aria-hidden className="size-4" />Log maintenance</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="py-8 text-center"><Stethoscope aria-hidden className="mx-auto size-7 text-ink-2" /><p className="mt-2 font-semibold text-ink">No equipment registered yet</p><p className="mt-1 text-sm text-ink-2">Register an asset to start tracking its location, condition and maintenance.</p></div>
        ) : <p className="text-sm text-ink-2">{assets.status === "error" ? assets.message : "Loading asset register…"}</p>}
      </Section>

      {maintenanceFor && (
        <Section title="Record maintenance" description="This adds a dated event to the asset history." className="mt-6">
          <form className="grid gap-3 sm:grid-cols-3" onSubmit={async (event) => {
            event.preventDefault(); setError(null);
            try {
              if (!recordMaintenance.run) throw new Error("Maintenance logging is unavailable.");
              await recordMaintenance.run(maintenanceFor, { ...maintenance, nextDueAt: maintenance.nextDueAt || undefined });
              setMessage("Maintenance event saved.");
              setMaintenanceFor(null);
              setMaintenance({ occurredAt: new Date().toISOString().slice(0, 10), summary: "", nextDueAt: "" });
            } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)); }
          }}>
            <label className="grid gap-1 text-sm font-medium text-ink">Date<input required type="date" className={INPUT} value={maintenance.occurredAt} onChange={(e) => setMaintenance((v) => ({ ...v, occurredAt: e.target.value }))} /></label>
            <label className="grid gap-1 text-sm font-medium text-ink">Work performed<input required className={INPUT} value={maintenance.summary} onChange={(e) => setMaintenance((v) => ({ ...v, summary: e.target.value }))} placeholder="e.g. Calibration and safety check" /></label>
            <label className="grid gap-1 text-sm font-medium text-ink">Next due<input type="date" className={INPUT} value={maintenance.nextDueAt} onChange={(e) => setMaintenance((v) => ({ ...v, nextDueAt: e.target.value }))} /></label>
            <div className="flex gap-2 sm:col-span-3"><Button type="submit" variant="primary">Save maintenance</Button><Button type="button" onClick={() => setMaintenanceFor(null)}>Cancel</Button></div>
          </form>
        </Section>
      )}

      <Section title="Recent equipment events" description="Registration, changes and maintenance history." className="mt-6">
        {events.status === "ok" && events.data.length ? <ul className="divide-y divide-line">{events.data.slice(0, 12).map((event) => <li key={event.id} className="py-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-medium text-ink">{event.summary}</p><span className="text-xs text-ink-2">{event.occurredAt.slice(0, 10)}</span></div>{event.reason && <p className="mt-1 text-xs text-ink-2">{event.reason}</p>}</li>)}</ul> : events.status === "ok" ? <p className="text-sm text-ink-2">No asset events yet.</p> : <p className="text-sm text-ink-2">Loading equipment history…</p>}
      </Section>
      <p className="mt-4 flex items-start gap-2 text-xs text-ink-2"><FlaskConical aria-hidden className="mt-0.5 size-4 shrink-0" />Equipment changes are stored in this browser only. They are not connected to a hospital backend or shared with other devices.</p>
    </>
  );
}

export function NetworkView() {
  const { facilityId } = useFacility();
  const matches = useServiceQuery("network.listMatches", facilityId ? [facilityId] : null);
  const updateMatch = useServiceAction("network.updateMatch");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const advance = async (status: SimulatedMatchStatus) => {
    const match = matches.status === "ok" ? matches.data[0] : null;
    if (!match || !updateMatch.run) return;
    setBusy(true); setError(null); setMessage(null);
    try {
      await updateMatch.run(match.id, status);
      setMessage(status === "COMPLETED_SIMULATION" ? "Demo flow completed. No stock was transferred." : "The simulated review status was saved in this browser.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  };

  const current = matches.status === "ok" ? matches.data[0] : null;
  const completed = current?.status === "COMPLETED_SIMULATION";
  const declined = current?.status === "DECLINED";
  const steps = [
    ["PROPOSED", "Match proposed"],
    ["UNDER_REVIEW", "Both sides review"],
    ["APPROVED", "Approvals recorded"],
    ["COMPLETED_SIMULATION", "Receipt simulated"],
  ] as const;
  const stepIndex = current ? steps.findIndex(([status]) => status === current.status) : -1;

  return (
    <>
      <PageHeader eyebrow="FACILITY COORDINATION" title="Resource network" description="Review a simulated surplus-to-shortage match and walk through the approvals a real inter-facility transfer would require." meta={<StatusBadge state="SIMULATED" label="Synthetic network scenario" />} />
      <Section title="Example resource match" description="A fictional scenario using compatible catalogue identity and units. This is not a live match between connected hospitals.">
        {matches.status === "ok" && current ? (
          <div className="space-y-5">
            <div className="grid gap-3 lg:grid-cols-[1fr_auto_1fr] lg:items-stretch">
              <div className="rounded-md border border-line bg-canvas p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-2">Surplus facility</p>
                <h3 className="mt-2 font-display text-2xl text-ink">{current.senderFacility}</h3>
                <p className="mt-1 text-sm text-ink-2">Usable stock: <strong className="text-ink tabular">{current.senderUsableQuantity} {current.unitOfMeasure}</strong></p>
                <p className="mt-1 text-sm text-ink-2">Modelled surplus: <strong className="text-success-text tabular">{current.senderSurplusQuantity} {current.unitOfMeasure}</strong></p>
              </div>
              <div className="flex items-center justify-center py-1 text-primary"><ArrowRight aria-hidden className="size-6 rotate-90 lg:rotate-0" /><span className="sr-only">proposed supply match to</span></div>
              <div className="rounded-md border border-line bg-canvas p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-2">Receiving facility</p>
                <h3 className="mt-2 font-display text-2xl text-ink">{current.receiverFacility}</h3>
                <p className="mt-1 text-sm text-ink-2">Requested quantity: <strong className="text-ink tabular">{current.receiverRequestedQuantity} {current.unitOfMeasure}</strong></p>
                <p className="mt-1 text-sm text-ink-2">Proposed match: <strong className="text-primary tabular">{current.quantity} {current.unitOfMeasure}</strong></p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-md border border-line p-3"><p className="text-xs text-ink-2">Catalogue identity</p><p className="mt-1 font-semibold text-ink">{current.productName}</p><p className="text-sm text-ink-2">Code {current.productCode} · {current.unitOfMeasure}</p></div>
              <div className="rounded-md border border-line p-3"><p className="text-xs text-ink-2">Batch / expiry check</p><p className="mt-1 font-semibold text-ink">{current.batchNumber ?? "No batch in scenario"}</p><p className="text-sm text-ink-2">{current.expiryDate ? `Expires ${formatDay(current.expiryDate, true)}` : "Expiry data not represented in this synthetic example"}</p></div>
            </div>
            <div className="rounded-md bg-primary-tint p-4">
              <p className="text-sm font-semibold text-ink">Why this match is suggested</p>
              <p className="mt-1 text-sm leading-relaxed text-ink-2">{current.rationale}</p>
            </div>
            <div>
              <h3 className="mb-3 text-sm font-semibold text-ink">Approval path</h3>
              <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                {steps.map(([status, label], index) => {
                  const active = !declined && stepIndex >= index;
                  const done = completed || (!declined && stepIndex > index);
                  return (
                    <li key={status} className={`rounded-md border p-3 ${active ? "border-primary bg-primary-tint" : "border-line bg-surface"}`}>
                      <p className="text-xs font-semibold text-ink-2">0{index + 1}</p>
                      <p className="mt-1 text-sm font-semibold text-ink">{label}</p>
                      <p className="mt-1 text-xs text-ink-2">{done ? "Recorded in local demo" : active ? "Current step" : "Not yet reached"}</p>
                    </li>
                  );
                })}
              </ol>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {declined ? <span className="text-sm font-semibold text-critical-text">Declined in demo</span> : <StatusBadge state={completed || current.status === "APPROVED" ? "SIMULATED" : "ESTIMATE"} label={completed ? "Completed (simulation)" : current.status === "APPROVED" ? "Approved (simulation)" : current.status === "UNDER_REVIEW" ? "Under review" : "Proposed match"} />}
              {current.status === "PROPOSED" && <Button variant="primary" disabled={busy} onClick={() => void advance("UNDER_REVIEW")}>Start review</Button>}
              {current.status === "UNDER_REVIEW" && <><Button variant="primary" disabled={busy} onClick={() => void advance("APPROVED")}>Record both approvals</Button><Button disabled={busy} onClick={() => void advance("DECLINED")}>Decline match</Button></>}
              {current.status === "APPROVED" && <Button variant="primary" disabled={busy} onClick={() => void advance("COMPLETED_SIMULATION")}>Simulate receiving stock</Button>}
              
            </div>
            {message && <p role="status" className="text-sm font-medium text-success-text">{message}</p>}
            {error && <p role="alert" className="text-sm font-medium text-critical-text">{error}</p>}
            <ul className="grid gap-2 border-t border-line pt-3 text-xs leading-relaxed text-ink-2 sm:grid-cols-2">
              {current.limitations.map((limitation) => <li key={limitation} className="flex items-start gap-2"><ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-success-text" />{limitation}</li>)}
            </ul>
          </div>
        ) : matches.status === "ok" ? (
          <p className="text-sm text-ink-2">No simulated match is configured for this workspace. Create or select the Northgate starter scenario to explore the network demonstration.</p>
        ) : matches.status === "unavailable" ? <UnavailablePanel serviceKey="network.listMatches" /> : <p className="text-sm text-ink-2">{matches.status === "error" ? matches.message : "Loading the simulated match…"}</p>}
      </Section>
      <Section title="How a safe resource match works" description="The demo workflow is local only. A real exchange requires verified organisations, explicit eligibility checks and bilateral approval." className="mt-6">
        <ol className="grid gap-3 md:grid-cols-5">
          {[
            ["01", "Declare need", "A facility records a shortage, required quantity and date."],
            ["02", "Offer surplus", "Another facility opts in to share eligible excess stock."],
            ["03", "Check eligibility", "Verify product, batch, expiry, quality, units and handling."],
            ["04", "Approve both sides", "Sender and receiver review the proposed transfer."],
            ["05", "Track receipt", "Dispatch and receiving quantities are reconciled and audited."],
          ].map(([n, title, body]) => (
            <li key={n} className="rounded-md border border-line bg-surface p-3">
              <span className="text-xs font-semibold text-primary">{n}</span>
              <h2 className="mt-2 text-sm font-semibold text-ink">{title}</h2>
              <p className="mt-1 text-xs leading-relaxed text-ink-2">{body}</p>
            </li>
          ))}
        </ol>
      </Section>
      <Section title="Eligibility is a safety rule, not a suggestion" className="mt-6">
        <ul className="grid gap-2 text-sm text-ink-2 sm:grid-cols-2">
          {["Exact verified product identity and compatible units", "Usable, non-recalled and non-quarantined batch", "Enough remaining shelf life for transport and use", "Storage and handling requirements can be met", "Sender retains its own minimum safety stock", "Both facilities approve before dispatch"].map((rule) => <li key={rule} className="flex items-start gap-2"><ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-success-text" />{rule}</li>)}
        </ul>
      </Section>
      <p className="mt-4 text-xs leading-relaxed text-ink-2">medistock frames this as surplus-supply redistribution and expiry mitigation, not as an emergency ICU-capacity matching tool. The synthetic challenge dataset did not show overloaded regions next to spare-capacity regions during the acute surge.</p>
    </>
  );
}

export function SettingsView() {
  const { clock, facility, select } = useFacility();
  const profile = useServiceQuery("workspace.getProfile", []);
  const createWorkspace = useServiceAction("workspace.create");
  const exportData = useServiceAction("dataManagement.exportJson");
  const importData = useServiceAction("dataManagement.importJson");
  const resetData = useServiceAction("dataManagement.resetDemo");
  const createLocation = useServiceAction("inventory.createLocation");
  const locations = useServiceQuery("inventory.listLocations", facility?.id ? [facility.id] : null);
  const [form, setForm] = useState<WorkspaceSetup>({ displayName: "", role: "Facility administrator", facilityName: "", facilityType: "HOSPITAL" });
  const [locationName, setLocationName] = useState("");
  const [locationType, setLocationType] = useState<LocationType>("WARD");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reportError = (reason: unknown) => setError(reason instanceof Error ? reason.message : String(reason));
  const download = async () => {
    setError(null); setMessage(null);
    try {
      if (!exportData.run) throw new Error("Export is unavailable.");
      const data = await exportData.run();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `medistock-local-data-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      setMessage("JSON backup downloaded.");
    } catch (reason) { reportError(reason); }
  };
  const importFile = async (file?: File) => {
    if (!file) return;
    setError(null); setMessage(null);
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!importData.run) throw new Error("Import is unavailable.");
      await importData.run(parsed);
      setMessage("Backup imported. Local workspace and records have been refreshed.");
    } catch (reason) { reportError(reason); }
  };
  const reset = async () => {
    if (!window.confirm("Reset medistock's local demo data? This removes locally created products, movements, equipment and workspace details in this browser. The built-in synthetic starter scenario will remain available.")) return;
    setError(null); setMessage(null);
    try {
      if (!resetData.run) throw new Error("Reset is unavailable.");
      await resetData.run();
      setForm({ displayName: "", role: "Facility administrator", facilityName: "", facilityType: "HOSPITAL" });
      setMessage("Local data reset. The built-in synthetic starter scenario is ready.");
    } catch (reason) { reportError(reason); }
  };

  return (
    <>
      <PageHeader title="Settings / Data" description="Set up a local demo workspace, manage browser data and prepare a clean judging scenario." />
      <div className="max-w-[820px] space-y-6">
        <Section title="Local workspace profile" description="Create a demo workspace identity without signing in. No password, email verification or authentication is involved.">
          {profile.status === "ok" && profile.data ? (
            <div className="flex flex-col gap-3 rounded-md bg-canvas p-4 sm:flex-row sm:items-center">
              <div className="flex size-10 items-center justify-center rounded-full bg-primary-tint text-primary"><UserRound aria-hidden className="size-5" /></div>
              <div className="min-w-0 flex-1"><p className="font-semibold text-ink">{profile.data.displayName}</p><p className="text-sm text-ink-2">{profile.data.role} · Local profile only</p></div>
              <span className="text-xs font-semibold text-success-text">Saved in this browser</span>
            </div>
          ) : (
            <form className="grid gap-3 sm:grid-cols-2" onSubmit={async (event) => {
              event.preventDefault(); setBusy(true); setError(null); setMessage(null);
              try {
                if (!createWorkspace.run) throw new Error("Workspace setup is unavailable.");
                const created = await createWorkspace.run(form);
                select(created.facility.id);
                setMessage(`Workspace “${created.facility.name}” is ready. It has its own empty catalogue and Central Store.`);
              } catch (reason) { reportError(reason); }
              finally { setBusy(false); }
            }}>
              <label className="grid gap-1 text-sm font-medium text-ink">Your display name<input required className={INPUT} value={form.displayName} onChange={(e) => setForm((v) => ({ ...v, displayName: e.target.value }))} placeholder="e.g. Ada Okafor" /></label>
              <label className="grid gap-1 text-sm font-medium text-ink">Your role<input required className={INPUT} value={form.role} onChange={(e) => setForm((v) => ({ ...v, role: e.target.value }))} placeholder="e.g. Pharmacy manager" /></label>
              <label className="grid gap-1 text-sm font-medium text-ink">Facility name<input required className={INPUT} value={form.facilityName} onChange={(e) => setForm((v) => ({ ...v, facilityName: e.target.value }))} placeholder="e.g. Unity Specialist Hospital" /></label>
              <label className="grid gap-1 text-sm font-medium text-ink">Facility type<select className={INPUT} value={form.facilityType} onChange={(e) => setForm((v) => ({ ...v, facilityType: e.target.value as FacilityType }))}><option value="HOSPITAL">Hospital</option><option value="CLINIC">Clinic</option><option value="PHARMACY">Pharmacy</option><option value="LABORATORY">Laboratory</option><option value="PRIMARY_HEALTH_CENTRE">Primary health centre</option></select></label>
              <div className="sm:col-span-2"><Button variant="primary" type="submit" disabled={busy}>{busy ? "Creating workspace…" : "Create local workspace"}</Button></div>
            </form>
          )}
          <p className="mt-3 text-xs leading-relaxed text-ink-2">This is an on-device demo profile, not an account. Anyone using this browser profile can access its local demo data. It must not be used for real patient or confidential facility information.</p>
        </Section>

        <Section title="Current facility">
          <p className="text-sm font-semibold text-ink">{facility?.name ?? "Loading facility…"}</p>
          <p className="mt-1 text-sm text-ink-2">Use the facility selector in the top bar to switch between the seeded example and workspaces you create here.</p>
        </Section>

        <Section title="Facility locations" description="Create the places where stock is stored or used. Add at least one ward, pharmacy or lab to demonstrate internal issues and consumption.">
          <form className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem_auto]" onSubmit={async (event) => {
            event.preventDefault(); setError(null); setMessage(null);
            try {
              if (!facility?.id || !createLocation.run) throw new Error("Select a facility before adding a location.");
              await createLocation.run(facility.id, locationName, locationType);
              setLocationName("");
              setMessage("Facility location created.");
            } catch (reason) { reportError(reason); }
          }}>
            <label className="grid gap-1 text-sm font-medium text-ink">Location name
              <input required className={INPUT} value={locationName} onChange={(e) => setLocationName(e.target.value)} placeholder="e.g. Emergency Department" />
            </label>
            <label className="grid gap-1 text-sm font-medium text-ink">Location type
              <select className={INPUT} value={locationType} onChange={(e) => setLocationType(e.target.value as LocationType)}>
                <option value="WARD">Ward</option><option value="DEPARTMENT">Department</option><option value="PHARMACY">Pharmacy</option><option value="LAB">Laboratory</option><option value="OTHER">Other</option>
              </select>
            </label>
            <div className="flex items-end"><Button variant="primary" type="submit">Add location</Button></div>
          </form>
          {locations.status === "ok" ? (
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {locations.data.map((location) => (
                <li key={location.id} className="flex items-center justify-between gap-2 rounded-sm border border-line bg-canvas px-3 py-2">
                  <span className="text-sm font-medium text-ink">{location.name}</span>
                  <span className="text-xs text-ink-2">{location.type.replaceAll("_", " ").toLowerCase()}</span>
                </li>
              ))}
            </ul>
          ) : <p className="mt-3 text-sm text-ink-2">{locations.status === "error" ? locations.message : "Loading facility locations…"}</p>}
        </Section>

        <Section title="About this data">
          <p className="inline-flex items-start gap-2 text-sm text-ink-2"><FlaskConical aria-hidden className="mt-0.5 size-4 shrink-0 text-demo-text" /><span>The Northgate scenario and the challenge research dataset are synthetic. New records you create are saved in this browser&apos;s IndexedDB and are not sent to a server, shared with other devices or backed up automatically.</span></p>
          <p className="mt-3 text-sm text-ink-2">The challenge analysis motivates the problem; it is not a source of facility-level stock figures.</p>
        </Section>

        <Section title="Demo date">
          {clock.status === "ok" ? <p className="text-sm text-ink">{formatDay(clock.data.demoToday, true)} {clock.data.pinned ? "(pinned for the demo scenario)" : "(today)"}</p> : clock.status === "unavailable" ? <UnavailablePanel serviceKey="facilities.getDemoClock" compact /> : <p className="text-sm text-ink-2">Loading…</p>}
        </Section>

        <Section title="Backup and restore" description="Take a portable copy before the presentation. Imports replace the locally created records in this browser.">
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => void download()}><Download aria-hidden className="size-4" />Export JSON</Button>
            <label className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-sm border border-line-strong bg-surface px-4 text-sm font-semibold text-ink hover:bg-hover">
              <Upload aria-hidden className="size-4" />Import JSON
              <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { void importFile(e.target.files?.[0]); e.currentTarget.value = ""; }} />
            </label>
            <Button onClick={() => void reset()}><RotateCcw aria-hidden className="size-4" />Reset local demo</Button>
          </div>
          {message && <p role="status" className="mt-3 text-sm font-medium text-success-text">{message}</p>}
          {error && <p role="alert" className="mt-3 text-sm font-medium text-critical-text">{error}</p>}
        </Section>
        <Section title="What this demo is not">
          <p className="text-sm leading-relaxed text-ink-2">There is no real account system, backend API, authentication, multi-user access control or cloud synchronisation in this build. The future FastAPI service will replace the local adapter behind the existing service contract. The local workspace only helps demonstrate the product&apos;s operational flows with judges.</p>
        </Section>
      </div>
    </>
  );
}
