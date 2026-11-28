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
import { useServiceAction } from "@/components/service-gateway/use-service";
import type { NewProductInput, ProductType } from "@/components/service-gateway/contract";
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
  const [showCreate, setShowCreate] = useState(false);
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
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setShowCreate((value) => !value)}>{showCreate ? "Close" : "Add product"}</Button>
            <Button variant="primary" onClick={() => openRecord({ kind: "RECEIPT", locationId: locationId || undefined })}>
              <PackagePlus aria-hidden className="size-4" />
              Receive stock
            </Button>
          </div>
        }
      />

      {showCreate && facilityId && <CreateProductPanel facilityId={facilityId} onClose={() => setShowCreate(false)} />}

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


function CreateProductPanel({ facilityId, onClose }: { facilityId: string; onClose: () => void }) {
  const create = useServiceAction("inventory.createProduct");
  const [form, setForm] = useState<NewProductInput>({
    name: "", localCode: "", category: "", productType: "CONSUMABLE", unitOfMeasure: "",
    reorderPoint: 0, requiresBatch: false, requiresExpiry: false,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const update = (key: keyof NewProductInput, value: string | number | boolean) => setForm((current) => ({ ...current, [key]: value }));

  return (
    <form
      className="mb-6 rounded-md border border-line bg-surface p-4 sm:p-5"
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setError(null);
        try {
          if (!create.run) throw new Error("Product creation is not available in this demo.");
          await create.run(facilityId, form);
          setSaved(true);
          onClose();
        } catch (reason) {
          setError(reason instanceof Error ? reason.message : String(reason));
          setBusy(false);
        }
      }}
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
        <div><h2 className="font-semibold text-ink">Add a catalogue product</h2><p className="mt-1 text-sm text-ink-2">Create the product first, then use Receive stock to enter an opening receipt. Equipment belongs in its separate register.</p></div>
        <span className="text-xs font-semibold text-ink-2">LOCAL DEMO RECORD</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <label className="grid gap-1 text-sm font-medium text-ink">Product name
          <input required className={INPUT} value={form.name} onChange={(e) => update("name", e.target.value)} placeholder="e.g. Rapid malaria test kit" />
        </label>
        <label className="grid gap-1 text-sm font-medium text-ink">Local product code
          <input required className={INPUT} value={form.localCode} onChange={(e) => update("localCode", e.target.value)} placeholder="e.g. LAB-0021" />
        </label>
        <label className="grid gap-1 text-sm font-medium text-ink">Category
          <input required className={INPUT} value={form.category} onChange={(e) => update("category", e.target.value)} placeholder="e.g. Diagnostics" />
        </label>
        <label className="grid gap-1 text-sm font-medium text-ink">Product type
          <select className={INPUT} value={form.productType} onChange={(e) => update("productType", e.target.value as ProductType)}>
            <option value="CONSUMABLE">Consumable</option><option value="MEDICINE">Medicine</option><option value="LAB_SUPPLY">Laboratory supply</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium text-ink">Unit of measure
          <input required className={INPUT} value={form.unitOfMeasure} onChange={(e) => update("unitOfMeasure", e.target.value)} placeholder="e.g. kits, boxes, bottles" />
        </label>
        <label className="grid gap-1 text-sm font-medium text-ink">Reorder point
          <input required min="0" type="number" inputMode="decimal" className={INPUT} value={form.reorderPoint} onChange={(e) => update("reorderPoint", Number(e.target.value))} />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap gap-4">
        <label className="inline-flex min-h-11 items-center gap-2 text-sm text-ink"><input type="checkbox" checked={form.requiresBatch} onChange={(e) => { update("requiresBatch", e.target.checked); if (!e.target.checked) update("requiresExpiry", false); }} /> Batch / lot tracked</label>
        <label className="inline-flex min-h-11 items-center gap-2 text-sm text-ink"><input type="checkbox" checked={form.requiresExpiry} onChange={(e) => update("requiresExpiry", e.target.checked)} disabled={!form.requiresBatch} /> Expiry date required</label>
      </div>
      {error && <p role="alert" className="mt-2 text-sm font-medium text-critical-text">{error}</p>}
      {saved && <p role="status" className="mt-2 text-sm font-medium text-success-text">Product added to this facility.</p>}
      <div className="mt-4 flex flex-wrap gap-2"><Button type="submit" variant="primary" disabled={busy}>{busy ? "Saving…" : "Save product"}</Button><Button type="button" onClick={onClose}>Cancel</Button></div>
    </form>
  );
}
