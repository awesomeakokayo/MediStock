"use client";

/**
 * Shared form bodies. They take their shape from the theme tokens (radius, fonts, colours), while
 * each theme decides where they sit: a drawer, a sheet, a ledger line or a chapter.
 */
import { useState } from "react";
import { Download, RotateCcw, Upload } from "lucide-react";
import { useFacility } from "@/components/layout/facility-context";
import type { EquipmentAssetInput, EquipmentCondition, EquipmentStatus, FacilityType, LocationType, NewProductInput, ProductType, WorkspaceSetup } from "@/components/service-gateway/contract";
import { useServiceAction } from "@/components/service-gateway/use-service";
import { locationFilter, type RecordFlow, type RecordForm } from "./record-flow";
import { Notice, T_BTN_GHOST, T_BTN_PRIMARY, T_INPUT, TField } from "./primitives";
import { useSettingsData } from "./hooks";

/* ---------- Record entry fields ---------- */

export function RecordFields({ flow, columns = 2 }: { flow: RecordFlow; columns?: 1 | 2 }) {
  const { kind, form, set, setField, errors, stock, locations, product, categories, unit, usable } = flow;
  const locs = locations.status === "ok" ? locations.data : [];
  const grid = columns === 2 ? "grid gap-4 sm:grid-cols-2" : "grid gap-4";
  const locSelect = (field: keyof RecordForm, label: string, role: "source" | "destination") => (
    <TField key={field} label={label} required error={errors[field]} name={field}>
      {(p) => (
        <select {...p} className={T_INPUT} value={form[field] as string} onChange={set(field)}>
          <option value="">Choose…</option>
          {locs.filter((l) => locationFilter(kind, role)(l.type)).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
      )}
    </TField>
  );
  const batches = product?.batches.filter((b) => b.status === "ACTIVE" && b.usableQuantity > 0) ?? [];
  const showBatch = kind !== "RECEIPT" && (product?.product.requiresBatch || batches.length > 1);
  const out = kind !== "RECEIPT" && !(kind === "ADJUSTMENT" && form.adjustmentDirection === "IN");
  const dateLabel = { RECEIPT: "Received on", ISSUE: "Issued on", CONSUMPTION: "Used on", RETURN: "Returned on", WASTE: "Written off on", ADJUSTMENT: "Counted on" }[kind];

  return (
    <div className="grid gap-4">
      <TField label="Product" required error={errors.productId} name="productId">
        {(p) => (
          <select {...p} className={T_INPUT} value={form.productId} onChange={(e) => { setField("productId", e.target.value); setField("batchId", ""); }}>
            <option value="">Choose a product…</option>
            {stock.status === "ok" && stock.data.map((r) => <option key={r.productId} value={r.productId}>{r.name} · {r.localCode}</option>)}
          </select>
        )}
      </TField>
      <div className={grid}>
        {kind === "RECEIPT" && locSelect("locationId", "Receiving store", "source")}
        {(kind === "ISSUE" || kind === "RETURN") && <>{locSelect("locationId", kind === "RETURN" ? "Return from" : "Issue from", "source")}{locSelect("destinationId", kind === "RETURN" ? "Return to store" : "To department", "destination")}</>}
        {(kind === "CONSUMPTION" || kind === "WASTE" || kind === "ADJUSTMENT") && locSelect("locationId", kind === "CONSUMPTION" ? "Department that used it" : "Location", "source")}
        {kind === "ADJUSTMENT" && (
          <TField label="Direction" required name="adjustmentDirection">
            {(p) => <select {...p} className={T_INPUT} value={form.adjustmentDirection} onChange={(e) => setField("adjustmentDirection", e.target.value as "IN" | "OUT")}><option value="OUT">Decrease recorded stock</option><option value="IN">Increase recorded stock</option></select>}
          </TField>
        )}
      </div>
      {showBatch && (
        <TField label="Batch or lot" required={!!product?.product.requiresBatch} error={errors.batchId} name="batchId" hint="Earliest expiry first (FEFO).">
          {(p) => (
            <select {...p} className={T_INPUT} value={form.batchId} onChange={set("batchId")}>
              <option value="">{product?.product.requiresBatch ? "Choose a batch…" : "Any batch"}</option>
              {batches.map((b) => <option key={b.batchId} value={b.batchId}>{b.batchNumber ?? b.batchId}{b.expiryDate ? ` · expires ${b.expiryDate}` : ""} · {b.usableQuantity} {unit}</option>)}
            </select>
          )}
        </TField>
      )}
      <div className={grid}>
        <TField label={`Quantity${unit ? ` (${unit})` : ""}`} required error={errors.quantity} name="quantity" hint={out && usable !== null ? `${usable} ${unit} usable at this location` : undefined}>
          {(p) => <input {...p} inputMode="decimal" className={`${T_INPUT} t-num`} value={form.quantity} onChange={set("quantity")} autoComplete="off" />}
        </TField>
        <TField label={dateLabel} required error={errors.occurredAt} name="occurredAt">
          {(p) => <input {...p} type="date" className={`${T_INPUT} t-num`} value={form.occurredAt} onChange={set("occurredAt")} />}
        </TField>
      </div>
      {kind === "RECEIPT" && (
        <div className={grid}>
          <TField label="Batch or lot number" required={!!product?.product.requiresBatch} error={errors.batchNumber} name="batchNumber">{(p) => <input {...p} className={T_INPUT} value={form.batchNumber} onChange={set("batchNumber")} autoComplete="off" />}</TField>
          <TField label="Expiry date" required={!!product?.product.requiresExpiry} error={errors.expiryDate} name="expiryDate">{(p) => <input {...p} type="date" className={T_INPUT} value={form.expiryDate} onChange={set("expiryDate")} />}</TField>
          <TField label="Supplier" name="supplierName">{(p) => <input {...p} className={T_INPUT} value={form.supplierName} onChange={set("supplierName")} />}</TField>
          <TField label="Purchase reference" name="purchaseReference">{(p) => <input {...p} className={T_INPUT} value={form.purchaseReference} onChange={set("purchaseReference")} />}</TField>
        </div>
      )}
      {(kind === "RETURN" || kind === "WASTE" || kind === "ADJUSTMENT") && (
        <TField label="Reason" required error={errors.reason} name="reason">{(p) => <textarea {...p} rows={2} className={`${T_INPUT} py-2`} value={form.reason} onChange={(e) => setField("reason", e.target.value)} />}</TField>
      )}
      {kind === "CONSUMPTION" && (
        <TField label="Service category" name="serviceCategoryId" hint="An aggregate category only. Never patient details.">
          {(p) => <select {...p} className={T_INPUT} value={form.serviceCategoryId} onChange={set("serviceCategoryId")}><option value="">No category</option>{categories.status === "ok" && categories.data.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select>}
        </TField>
      )}
    </div>
  );
}

/** Focus the first invalid field after a failed review (keyboard users land on the problem). */
export function focusField(root: HTMLElement | null, name: string | null) {
  if (!root || !name) return;
  requestAnimationFrame(() => root.querySelector<HTMLElement>(`[name="${name}"]`)?.focus());
}

/* ---------- Equipment ---------- */

const CONDITIONS: [EquipmentCondition, string][] = [["GOOD", "Good"], ["NEEDS_REPAIR", "Needs repair"], ["DAMAGED", "Damaged"], ["OUT_OF_SERVICE", "Out of service"]];
const STATUSES: [EquipmentStatus, string][] = [["AVAILABLE", "Available"], ["IN_USE", "In use"], ["MAINTENANCE", "Maintenance"], ["RETIRED", "Retired"]];
export const conditionLabel = (c: EquipmentCondition) => CONDITIONS.find(([k]) => k === c)?.[1] ?? c;
export const statusLabel = (s: EquipmentStatus) => STATUSES.find(([k]) => k === s)?.[1] ?? s;
export { CONDITIONS, STATUSES };

export function EquipmentForm({ onDone, today }: { onDone: () => void; today: string }) {
  const { facilityId } = useFacility();
  const create = useServiceAction("equipment.createAsset");
  const locs = useLocations();
  const [form, setForm] = useState<EquipmentAssetInput>({ facilityId: facilityId ?? "", assetTag: "", name: "", category: "", locationId: "", condition: "GOOD", status: "AVAILABLE", acquiredAt: today, maintenanceDueAt: "" });
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const f = (k: keyof EquipmentAssetInput) => (e: { target: { value: string } }) => setForm((v) => ({ ...v, [k]: e.target.value }));
  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={async (e) => {
      e.preventDefault();
      try {
        if (!facilityId || !create.run) throw new Error("Choose a facility first.");
        await create.run({ ...form, facilityId, maintenanceDueAt: form.maintenanceDueAt || undefined });
        onDone();
      } catch (err) { setMsg({ tone: "error", text: err instanceof Error ? err.message : String(err) }); }
    }}>
      <TField label="Asset tag" required>{(p) => <input {...p} className={T_INPUT} value={form.assetTag} onChange={f("assetTag")} placeholder="EQ-ICU-004" />}</TField>
      <TField label="Name" required>{(p) => <input {...p} className={T_INPUT} value={form.name} onChange={f("name")} placeholder="Patient monitor" />}</TField>
      <TField label="Category" required>{(p) => <input {...p} className={T_INPUT} value={form.category} onChange={f("category")} placeholder="Monitoring" />}</TField>
      <TField label="Location" required>{(p) => <select {...p} className={T_INPUT} value={form.locationId} onChange={f("locationId")}><option value="">Choose…</option>{locs.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>}</TField>
      <TField label="Condition">{(p) => <select {...p} className={T_INPUT} value={form.condition} onChange={f("condition")}>{CONDITIONS.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}</TField>
      <TField label="Status">{(p) => <select {...p} className={T_INPUT} value={form.status} onChange={f("status")}>{STATUSES.map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}</TField>
      <TField label="Acquired on" required>{(p) => <input {...p} type="date" className={T_INPUT} value={form.acquiredAt} onChange={f("acquiredAt")} />}</TField>
      <TField label="Next maintenance">{(p) => <input {...p} type="date" className={T_INPUT} value={form.maintenanceDueAt} onChange={f("maintenanceDueAt")} />}</TField>
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2"><button type="submit" className={T_BTN_PRIMARY}>Save asset</button><button type="button" className={T_BTN_GHOST} onClick={onDone}>Cancel</button><Notice message={msg} /></div>
    </form>
  );
}

function useLocations() {
  const { locations } = useSettingsData();
  return locations.status === "ok" ? locations.data : [];
}

export function MaintenanceForm({ assetId, today, onDone }: { assetId: string; today: string; onDone: (ok: boolean) => void }) {
  const maintain = useServiceAction("equipment.recordMaintenance");
  const [v, setV] = useState({ occurredAt: today, summary: "", nextDueAt: "" });
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  return (
    <form className="grid gap-3 sm:grid-cols-3" onSubmit={async (e) => {
      e.preventDefault();
      try { if (!maintain.run) throw new Error("Unavailable"); await maintain.run(assetId, { ...v, nextDueAt: v.nextDueAt || undefined }); onDone(true); }
      catch (err) { setMsg({ tone: "error", text: err instanceof Error ? err.message : String(err) }); }
    }}>
      <TField label="Date" required>{(p) => <input {...p} type="date" className={T_INPUT} value={v.occurredAt} onChange={(e) => setV({ ...v, occurredAt: e.target.value })} />}</TField>
      <TField label="Work done" required>{(p) => <input {...p} required className={T_INPUT} value={v.summary} onChange={(e) => setV({ ...v, summary: e.target.value })} placeholder="Calibration and safety check" />}</TField>
      <TField label="Next due">{(p) => <input {...p} type="date" className={T_INPUT} value={v.nextDueAt} onChange={(e) => setV({ ...v, nextDueAt: e.target.value })} />}</TField>
      <div className="flex flex-wrap items-center gap-2 sm:col-span-3"><button type="submit" className={T_BTN_PRIMARY}>Save maintenance</button><button type="button" className={T_BTN_GHOST} onClick={() => onDone(false)}>Cancel</button><Notice message={msg} /></div>
    </form>
  );
}

/* ---------- Inventory: add product ---------- */

export function CreateProductForm({ onDone }: { onDone: () => void }) {
  const { facilityId } = useFacility();
  const create = useServiceAction("inventory.createProduct");
  const [v, setV] = useState<NewProductInput>({ name: "", localCode: "", category: "", productType: "CONSUMABLE", unitOfMeasure: "", reorderPoint: 0, requiresBatch: false, requiresExpiry: false });
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={async (e) => {
      e.preventDefault();
      try { if (!facilityId || !create.run) throw new Error("Unavailable"); await create.run(facilityId, v); onDone(); }
      catch (err) { setMsg({ tone: "error", text: err instanceof Error ? err.message : String(err) }); }
    }}>
      <TField label="Product name" required>{(p) => <input {...p} className={T_INPUT} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />}</TField>
      <TField label="Local code" required>{(p) => <input {...p} className={T_INPUT} value={v.localCode} onChange={(e) => setV({ ...v, localCode: e.target.value })} />}</TField>
      <TField label="Category" required>{(p) => <input {...p} className={T_INPUT} value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })} />}</TField>
      <TField label="Type">{(p) => <select {...p} className={T_INPUT} value={v.productType} onChange={(e) => setV({ ...v, productType: e.target.value as ProductType })}><option value="CONSUMABLE">Consumable</option><option value="MEDICINE">Medicine</option><option value="LAB_SUPPLY">Lab supply</option></select>}</TField>
      <TField label="Unit of measure" required>{(p) => <input {...p} className={T_INPUT} value={v.unitOfMeasure} onChange={(e) => setV({ ...v, unitOfMeasure: e.target.value })} placeholder="boxes" />}</TField>
      <TField label="Reorder point">{(p) => <input {...p} inputMode="numeric" className={T_INPUT} value={String(v.reorderPoint)} onChange={(e) => setV({ ...v, reorderPoint: Number(e.target.value) || 0 })} />}</TField>
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-4" checked={v.requiresBatch} onChange={(e) => setV({ ...v, requiresBatch: e.target.checked })} /> Batch tracked</label>
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-4" checked={v.requiresExpiry} onChange={(e) => setV({ ...v, requiresExpiry: e.target.checked })} /> Needs expiry date</label>
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2"><button type="submit" className={T_BTN_PRIMARY}>Add product</button><button type="button" className={T_BTN_GHOST} onClick={onDone}>Cancel</button><Notice message={msg} /></div>
    </form>
  );
}

/* ---------- Settings / Data ---------- */

export function WorkspaceForm({ onCreated }: { onCreated: (name: string) => void }) {
  const { select } = useFacility();
  const { createWorkspace } = useSettingsData();
  const [v, setV] = useState<WorkspaceSetup>({ displayName: "", role: "Facility administrator", facilityName: "", facilityType: "HOSPITAL" });
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={async (e) => {
      e.preventDefault();
      try { if (!createWorkspace.run) throw new Error("Unavailable"); const c = await createWorkspace.run(v); select(c.facility.id); onCreated(c.facility.name); }
      catch (err) { setMsg({ tone: "error", text: err instanceof Error ? err.message : String(err) }); }
    }}>
      <TField label="Display name" required>{(p) => <input {...p} className={T_INPUT} value={v.displayName} onChange={(e) => setV({ ...v, displayName: e.target.value })} />}</TField>
      <TField label="Role" required>{(p) => <input {...p} className={T_INPUT} value={v.role} onChange={(e) => setV({ ...v, role: e.target.value })} />}</TField>
      <TField label="Facility name" required>{(p) => <input {...p} className={T_INPUT} value={v.facilityName} onChange={(e) => setV({ ...v, facilityName: e.target.value })} />}</TField>
      <TField label="Facility type">{(p) => <select {...p} className={T_INPUT} value={v.facilityType} onChange={(e) => setV({ ...v, facilityType: e.target.value as FacilityType })}><option value="HOSPITAL">Hospital</option><option value="CLINIC">Clinic</option><option value="PHARMACY">Pharmacy</option><option value="LABORATORY">Laboratory</option><option value="PRIMARY_HEALTH_CENTRE">Primary health centre</option></select>}</TField>
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2"><button type="submit" className={T_BTN_PRIMARY}>Create local workspace</button><Notice message={msg} /></div>
    </form>
  );
}

export function LocationForm() {
  const { facility } = useFacility();
  const { createLocation } = useSettingsData();
  const [name, setName] = useState("");
  const [type, setType] = useState<LocationType>("WARD");
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  return (
    <form className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_11rem_auto] sm:items-end" onSubmit={async (e) => {
      e.preventDefault();
      try { if (!facility || !createLocation.run) throw new Error("Unavailable"); await createLocation.run(facility.id, name, type); setName(""); setMsg({ tone: "ok", text: "Location added." }); }
      catch (err) { setMsg({ tone: "error", text: err instanceof Error ? err.message : String(err) }); }
    }}>
      <TField label="Location name" required>{(p) => <input {...p} className={T_INPUT} value={name} onChange={(e) => setName(e.target.value)} placeholder="Emergency Department" />}</TField>
      <TField label="Type">{(p) => <select {...p} className={T_INPUT} value={type} onChange={(e) => setType(e.target.value as LocationType)}><option value="WARD">Ward</option><option value="DEPARTMENT">Department</option><option value="PHARMACY">Pharmacy</option><option value="LAB">Laboratory</option><option value="OTHER">Other</option></select>}</TField>
      <button type="submit" className={T_BTN_PRIMARY}>Add location</button>
      <div className="sm:col-span-3"><Notice message={msg} /></div>
    </form>
  );
}

export function BackupControls() {
  const { exportData, importData, resetData } = useSettingsData();
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const fail = (e: unknown) => setMsg({ tone: "error", text: e instanceof Error ? e.message : String(e) });
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" className={T_BTN_PRIMARY} onClick={async () => {
          try {
            if (!exportData.run) throw new Error("Unavailable");
            const data = await exportData.run();
            const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
            const a = document.createElement("a"); a.href = url; a.download = `medistock-study-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(url);
            setMsg({ tone: "ok", text: "JSON backup downloaded." });
          } catch (e) { fail(e); }
        }}><Download aria-hidden className="size-4" />Export JSON</button>
        <label className={`${T_BTN_GHOST} cursor-pointer`}><Upload aria-hidden className="size-4" />Import JSON
          <input type="file" accept="application/json,.json" className="sr-only" onChange={async (e) => {
            const file = e.target.files?.[0]; e.currentTarget.value = "";
            if (!file) return;
            try { if (!importData.run) throw new Error("Unavailable"); await importData.run(JSON.parse(await file.text())); setMsg({ tone: "ok", text: "Backup imported into this theme's session." }); } catch (err) { fail(err); }
          }} />
        </label>
        <button type="button" className={T_BTN_GHOST} onClick={async () => {
          if (!window.confirm("Reset this theme's demo session? Locally created records in this theme are removed; the synthetic starter scenario stays.")) return;
          try { if (!resetData.run) throw new Error("Unavailable"); await resetData.run(); setMsg({ tone: "ok", text: "Session reset to the synthetic starting data." }); } catch (e) { fail(e); }
        }}><RotateCcw aria-hidden className="size-4" />Reset this session</button>
      </div>
      <Notice message={msg} />
    </div>
  );
}
