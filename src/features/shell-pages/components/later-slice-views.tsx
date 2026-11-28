"use client";

import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Boxes, CalendarClock, ChartNoAxesCombined, CircleAlert, FlaskConical, PackageCheck, ShieldCheck, Stethoscope, TrendingUp } from "lucide-react";
import { useFacility } from "@/components/layout/facility-context";
import type { ProductStockRow, RunwayForecast } from "@/components/service-gateway/contract";
import { UnavailablePanel } from "@/components/service-gateway/unavailable";
import { useServiceQuery } from "@/components/service-gateway/use-service";
import { Button } from "@/components/ui/button";
import { PageHeader, Section } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDay } from "@/components/ui/format";

function Metric({ label, value, detail, icon: Icon, tone = "neutral" }: { label: string; value: string | number; detail: string; icon: typeof Boxes; tone?: "neutral" | "warning" | "critical" }) {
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
      <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-ink-2"><FlaskConical aria-hidden className="mt-0.5 size-4 shrink-0" />All forecasts use synthetic demo records. They are operational planning estimates, not clinical guidance and not automatically executed procurement actions.</p>
    </>
  );
}

export function EquipmentView() {
  return (
    <>
      <PageHeader eyebrow="ASSET REGISTER" title="Equipment" description="Track reusable equipment separately from medicines and consumables." meta={<StatusBadge state="SIMULATED" label="Demo scope" />} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Section title="Equipment lifecycle" description="The asset workflow planned for the next implementation slice.">
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              ["Register", "Capture an asset tag, serial number, category, purchase date and current condition."],
              ["Assign", "Record which department or location holds the equipment and when it was checked out."],
              ["Maintain", "Keep service history, maintenance costs, warranty and next-due dates."],
              ["Review", "Identify idle, unavailable or overdue equipment before buying replacements."],
            ].map(([title, body], i) => (
              <div key={title} className="rounded-md border border-line bg-surface p-4">
                <span className="text-xs font-semibold text-ink-2">0{i + 1}</span>
                <h2 className="mt-2 font-semibold text-ink">{title}</h2>
                <p className="mt-1 text-sm leading-relaxed text-ink-2">{body}</p>
              </div>
            ))}
          </div>
        </Section>
        <Section title="Why equipment is separate">
          <div className="flex items-start gap-3"><Stethoscope aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" /><p className="text-sm leading-relaxed text-ink-2">A reusable monitor or centrifuge is an asset, not a consumable. Its assignment, condition and maintenance history must never be mixed into drug or reagent consumption totals.</p></div>
          <div className="mt-4 rounded-md bg-demo-bg p-3 text-sm text-demo-text"><strong>Honest demo boundary</strong><p className="mt-1">Equipment records are not connected to the current local demo service. This screen explains the planned workflow; it does not claim to store or update assets.</p></div>
        </Section>
      </div>
    </>
  );
}

export function NetworkView() {
  return (
    <>
      <PageHeader eyebrow="FACILITY COORDINATION" title="Resource network" description="A controlled way for participating facilities to identify eligible surplus supplies and request stock they need." meta={<StatusBadge state="SIMULATED" label="Workflow concept" />} />
      <Section title="How a safe resource match works" description="The hackathon demo illustrates the proposed workflow; it does not connect real facilities or execute transfers.">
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
      <p className="mt-4 text-xs leading-relaxed text-ink-2">MediStock frames this as surplus-supply redistribution and expiry mitigation, not as an emergency ICU-capacity matching tool. The synthetic challenge dataset did not show overloaded regions next to spare-capacity regions during the acute surge.</p>
    </>
  );
}

export function SettingsView() {
  const { clock } = useFacility();
  const { facility } = useFacility();
  return (
    <>
      <PageHeader title="Settings / Data" description="Demo configuration and local data management." />
      <div className="max-w-[760px] space-y-6">
        <Section title="Current facility">
          <p className="text-sm font-semibold text-ink">{facility?.name ?? "Loading facility…"}</p>
          <p className="mt-1 text-sm text-ink-2">The facility selector changes which synthetic scenario is shown in this browser.</p>
        </Section>
        <Section title="About this data">
          <p className="inline-flex items-start gap-2 text-sm text-ink-2"><FlaskConical aria-hidden className="mt-0.5 size-4 shrink-0 text-demo-text" /><span>Everything in MediStock is synthetic demo data for fictional facilities. Changes are stored in this browser only: they are not sent to a server, are not shared between devices, and are lost if you clear this site's data.</span></p>
          <p className="mt-3 text-sm text-ink-2">The challenge analysis in the repository's analysis package is synthetic too. It motivates the problem; it is not a source of facility stock figures.</p>
        </Section>
        <Section title="Demo date">
          {clock.status === "ok" ? <p className="text-sm text-ink">{formatDay(clock.data.demoToday, true)} {clock.data.pinned ? "(pinned for the demo)" : "(today)"}</p> : clock.status === "unavailable" ? <UnavailablePanel serviceKey="facilities.getDemoClock" compact /> : <p className="text-sm text-ink-2">Loading…</p>}
        </Section>
        <Section title="Local persistence">
          <p className="text-sm text-ink-2">The current frontend stores supported changes in this browser only. Server sync, multi-user permissions and cross-facility exchange are planned for the FastAPI backend phase.</p>
        </Section>
      </div>
    </>
  );
}
