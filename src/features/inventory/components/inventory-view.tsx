"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PackagePlus, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { StockTable } from "@/components/data-display/stock-table";
import { useFacility } from "@/components/layout/facility-context";
import { useRecord } from "@/components/record/record-context";
import type { StockState } from "@/components/service-gateway/contract";
import { UnavailableInline, UnavailablePanel } from "@/components/service-gateway/unavailable";
import { useServiceQuery } from "@/components/service-gateway/use-service";
import { Button } from "@/components/ui/button";
import { INPUT } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { STATE_BADGE } from "@/components/ui/status-badge";

const FILTERS: { key: string; label: string; states?: StockState[] }[] = [
  { key: "all", label: "All" },
  { key: "low", label: "Low stock", states: ["LOW", "STOCKOUT"] },
  { key: "expiring", label: "Expiring soon", states: ["EXPIRING", "EXPIRED"] },
];

export function InventoryView() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const { facility, facilityId } = useFacility();
  const { openRecord } = useRecord();
  const q = sp.get("q") ?? "";
  const filter = FILTERS.find((f) => f.key === sp.get("show")) ?? FILTERS[0];
  const locationId = sp.get("at") ?? "";
  const [draft, setDraft] = useState(q);
  const searchRef = useRef<HTMLInputElement>(null);

  // Arriving from the search icon in the top bar puts the cursor in the field.
  useEffect(() => {
    if (sp.get("focus") === "search") searchRef.current?.focus();
  }, [sp]);

  const setParam = (k: string, v: string) => {
    const next = new URLSearchParams(sp.toString());
    next.delete("focus");
    if (v) next.set(k, v);
    else next.delete(k);
    router.replace(`${pathname}${next.toString() ? `?${next}` : ""}`, { scroll: false });
  };

  const stock = useServiceQuery("inventory.listStock", facilityId ? [facilityId, { search: q || undefined, states: filter.states, locationId: locationId || undefined }] : null);
  const locations = useServiceQuery("inventory.listLocations", facilityId ? [facilityId] : null);

  return (
    <>
      <PageHeader
        title="Inventory"
        description={`Usable stock by product, batch and location${facility ? ` at ${facility.name}` : ""}. Usable means on hand minus expired, recalled or quarantined stock.`}
        actions={
          <Button variant="primary" onClick={() => openRecord({ kind: "RECEIPT", locationId: locationId || undefined })}>
            <PackagePlus aria-hidden className="size-4" />
            Receive stock
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end">
        <form
          role="search"
          className="relative min-w-0 flex-1 lg:max-w-md"
          onSubmit={(e) => {
            e.preventDefault();
            setParam("q", draft.trim());
          }}
        >
          <label htmlFor="inventory-search" className="mb-1 block text-sm font-medium text-ink">
            Search
          </label>
          <Search aria-hidden className="pointer-events-none absolute bottom-3 left-3 size-4 text-ink-2 sm:bottom-3" />
          <input ref={searchRef} id="inventory-search" type="search" value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={() => draft.trim() !== q && setParam("q", draft.trim())} placeholder="Name, code, category or manufacturer" className={`${INPUT} pl-9`} />
        </form>
        <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button key={f.key} type="button" aria-pressed={filter.key === f.key} onClick={() => setParam("show", f.key === "all" ? "" : f.key)} className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line-strong bg-surface px-3 text-sm font-semibold text-ink aria-pressed:border-primary aria-pressed:bg-tint sm:min-h-10">
              {f.states && (() => { const I = STATE_BADGE[f.states[0]].icon; return <I aria-hidden className="size-4" />; })()}
              {f.label}
            </button>
          ))}
        </div>
        <div className="min-w-0 lg:ml-auto lg:w-56">
          <label htmlFor="inventory-location" className="mb-1 block text-sm font-medium text-ink">
            Location
          </label>
          <select id="inventory-location" className={INPUT} value={locationId} onChange={(e) => setParam("at", e.target.value)} disabled={locations.status !== "ok"} aria-describedby={locations.status === "unavailable" ? "inventory-location-na" : undefined}>
            <option value="">All locations</option>
            {locations.status === "ok" && locations.data.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          {locations.status === "unavailable" && (
            <div id="inventory-location-na" className="mt-1">
              <UnavailableInline serviceKey="inventory.listLocations" what="Locations" />
            </div>
          )}
        </div>
      </div>

      {stock.status === "ok" ? (
        <StockTable
          rows={stock.data}
          hrefFor={(r) => `/inventory/${encodeURIComponent(r.productId)}${locationId ? `?location=${encodeURIComponent(locationId)}` : ""}`}
          empty={<p className="text-ink-2">{q ? `No products match “${q}”.` : "No products in this view."}</p>}
        />
      ) : (
        <StockTable
          rows={[]}
          hrefFor={() => "#"}
          empty={stock.status === "unavailable" ? <UnavailablePanel serviceKey="inventory.listStock" title="The stock list isn't connected yet" /> : <p className="text-ink-2">{stock.status === "waiting" ? stock.reason : stock.status === "error" ? stock.message : "Loading stock…"}</p>}
        />
      )}
    </>
  );
}
