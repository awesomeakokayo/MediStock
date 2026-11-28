"use client";

import { FlaskConical, Unplug } from "lucide-react";
import { useState } from "react";
import { MOVEMENT_KINDS } from "@/components/data-display/movement-kinds";
import { MovementList } from "@/components/data-display/movement-list";
import { useFacility } from "@/components/layout/facility-context";
import type { StockMovementType } from "@/components/service-gateway/contract";
import { UnavailablePanel } from "@/components/service-gateway/unavailable";
import { useServiceQuery } from "@/components/service-gateway/use-service";
import { usingPreviewData } from "@/components/service-gateway/registry";
import { formatDay } from "@/components/ui/format";
import { PageHeader, Section } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";

/** Screens outside the first slice: real navigation targets with honest scope, never mock numbers. */
function LaterSlice({ what, needs }: { what: string; needs: string[] }) {
  return (
    <Section title="Arrives in a later slice" description="The route, navigation and layout slot are in place. Content lands once the service layer provides it.">
      <p className="text-ink">{what}</p>
      <p className="mt-3 text-sm font-semibold text-ink">Will need from Track A</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-ink-2">
        {needs.map((n) => (
          <li key={n}>
            <code className="text-[13px] text-ink">{n}</code>
          </li>
        ))}
      </ul>
    </Section>
  );
}

const TYPE_FILTERS: { label: string; types?: StockMovementType[] }[] = [
  { label: "All" },
  { label: MOVEMENT_KINDS.RECEIPT.pastTense, types: ["RECEIPT"] },
  { label: MOVEMENT_KINDS.ISSUE.pastTense, types: ["INTERNAL_TRANSFER_OUT", "INTERNAL_TRANSFER_IN"] },
  { label: MOVEMENT_KINDS.CONSUMPTION.pastTense, types: ["CONSUMPTION"] },
];

export function MovementsView() {
  const { facilityId } = useFacility();
  const [f, setF] = useState(0);
  const rows = useServiceQuery("inventory.listMovements", facilityId ? [facilityId, { types: TYPE_FILTERS[f].types, limit: 100 }] : null);
  return (
    <>
      <PageHeader title="Stock movements" description="The full ledger: receipts, issues between locations, recorded use and write-offs. Balances are always worked out from these events." />
      <div role="group" aria-label="Movement type" className="mb-4 flex flex-wrap gap-2">
        {TYPE_FILTERS.map((t, i) => (
          <button key={t.label} type="button" aria-pressed={f === i} onClick={() => setF(i)} className="inline-flex min-h-11 items-center rounded-full border border-line-strong bg-surface px-3 text-sm font-semibold text-ink aria-pressed:border-primary aria-pressed:bg-tint sm:min-h-10">
            {t.label}
          </button>
        ))}
      </div>
      <Section title="Ledger" description="Newest first.">
        {rows.status === "ok" ? rows.data.length ? <MovementList rows={rows.data} /> : <p className="text-ink-2">No movements match.</p> : rows.status === "unavailable" ? <UnavailablePanel serviceKey="inventory.listMovements" /> : <p className="text-ink-2">{rows.status === "waiting" ? rows.reason : "Loading…"}</p>}
      </Section>
    </>
  );
}

export function EquipmentView() {
  return (
    <>
      <PageHeader title="Equipment" description="Reusable assets tracked by asset code, location, condition and maintenance. Equipment never counts as consumption." />
      <LaterSlice what="An asset register with condition and status badges, check-out and return, and maintenance due dates." needs={["equipment.listAssets(facilityId) → EquipmentAsset[]", "equipment.recordEvent(command)"]} />
    </>
  );
}

export function AnalyticsView() {
  return (
    <>
      <PageHeader title="Analytics" description="Purchases, receipts, issues, consumption, waste and expiry as separate, labelled measures." meta={<StatusBadge state="SIMULATED" label="Synthetic demo data" />} />
      <LaterSlice what="Top consumed products (ranked by recorded use, not purchases), consumption trend and service-category trends from explicit category records only." needs={["analytics.topConsumed(facilityId, range)", "analytics.consumptionTrend(facilityId, range)", "analytics.serviceCategoryTrend(facilityId, range)"]} />
    </>
  );
}

export function RecommendationsView() {
  return (
    <>
      <PageHeader title="Recommendations" description="Low-stock, reorder and expiry suggestions, each with the formula inputs shown. Planning estimates, not orders." />
      <LaterSlice what="Recommendation cards with the reorder formula expanded by default: average daily use, lead time, review period, safety stock, usable stock and confirmed incoming stock." needs={["recommendations.list(facilityId) → Recommendation[] with inputs and data sufficiency"]} />
    </>
  );
}

export function NetworkView() {
  return (
    <>
      <PageHeader
        title="Resource network"
        description="Simulated coordination of eligible surplus supplies between facilities: for example usable stock nearing expiry at one site that another site is short of."
        meta={<StatusBadge state="SIMULATED" />}
      />
      <Section title="What this is, and what it isn't" className="mb-6">
        <ul className="list-disc space-y-1 pl-5 text-ink">
          <li>A suggested match between a facility with eligible surplus and one with a shortage of the same product and unit.</li>
          <li>Shown with its rationale, limitations and the approvals a real transfer would need.</li>
          <li>Never executed here, and never presented as accepted by another organisation.</li>
          <li>Not a surge-capacity or ICU tool. The challenge dataset (synthetic) showed no overloaded region beside a spare one, so matching is about surplus supplies only.</li>
        </ul>
      </Section>
      <LaterSlice what="Sender → receiver match cards with a horizontal approval stepper, shelf-life and quantity checks, and the Simulated label." needs={["network.listMatches(facilityId) → SimulatedMatch[]"]} />
    </>
  );
}

export function SettingsView() {
  const { clock } = useFacility();
  return (
    <>
      <PageHeader title="Settings / Data" description="Demo configuration and local data management." />
      <div className="max-w-[720px] space-y-6">
        {usingPreviewData && (
          <Section title="Preview data is on">
            <p className="text-ink">
              Track A&apos;s services aren&apos;t connected yet, so the app shows the Round 2 design-study scenario (Northgate Community Hospital: exam gloves running out on 4 Dec, a gauze batch expiring on 12 Dec) through the same service contract. It is synthetic, read-only and switches off by itself as soon as Track A registers its services.
            </p>
          </Section>
        )}
        <Section title="About this data">
          <p className="inline-flex items-start gap-2 text-ink">
            <FlaskConical aria-hidden className="mt-0.5 size-4 shrink-0 text-demo-text" />
            <span>
              Everything in MediStock is synthetic demo data for fictional facilities. Changes are stored in this browser only: they are not sent to a server, are not shared between devices, and are lost if you clear this site&apos;s data.
            </span>
          </p>
          <p className="mt-3 text-sm text-ink-2">The challenge analysis in the repository&apos;s analysis package is synthetic too. It motivates the problem; it is not a source of facility stock figures.</p>
        </Section>
        <Section title="Demo date">
          {clock.status === "ok" ? (
            <p className="text-ink">
              {formatDay(clock.data.demoToday, true)} {clock.data.pinned ? "(pinned for the demo)" : "(today)"}
            </p>
          ) : clock.status === "unavailable" ? (
            <UnavailablePanel serviceKey="facilities.getDemoClock" compact />
          ) : (
            <p className="text-ink-2">Loading…</p>
          )}
        </Section>
        <Section title="Reset, export and import">
          <p className="inline-flex items-start gap-2 text-ink-2">
            <Unplug aria-hidden className="mt-0.5 size-4 shrink-0 text-info" />
            <span>
              Not connected yet. Needs <code className="text-[13px] text-ink">dataManagement.resetDemo()</code>, <code className="text-[13px] text-ink">exportJson()</code> and <code className="text-[13px] text-ink">importJson(file)</code> from Track A. Reset will ask for confirmation first.
            </span>
          </p>
        </Section>
      </div>
    </>
  );
}
