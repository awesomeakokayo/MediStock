"use client";

import { useSearchParams } from "next/navigation";
import { ArrowLeft, CircleCheck, Lock, MapPin, Package, Layers } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { MOVEMENT_KINDS } from "@/components/data-display/movement-kinds";
import { useFacility } from "@/components/layout/facility-context";
import { formatDay } from "@/components/ui/format";
import type { ProductDetail, RecordCommand, RecordKind, MovementPreview } from "@/components/service-gateway/contract";
import { UnavailableInline, UnavailablePanel } from "@/components/service-gateway/unavailable";
import { useServiceAction, useServiceQuery } from "@/components/service-gateway/use-service";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { Field, INPUT } from "@/components/ui/field";
import { FlowPath } from "./flow-path";
import { parseRecordParams, useRecord, type RecordContextParams } from "./record-context";

/** Reads the URL and renders the drawer; keeps the toast alive after the drawer closes. */
export function RecordDrawerController() {
  const sp = useSearchParams();
  const params = parseRecordParams(new URLSearchParams(sp.toString()));
  const { closeRecord } = useRecord();
  const [toast, setToast] = useState<string | null>(null);
  // Remount the form when the context changes, so a new open starts clean with a new transactionId.
  const formKey = params ? [params.productId, params.batchId, params.locationId, params.quantity, params.destinationId, params.occurredAt].map((v) => v ?? "").join("|") : "closed";
  return (
    <>
      {params && (
        <RecordDrawer
          key={formKey}
          params={params}
          onClose={closeRecord}
          onSaved={(msg) => {
            setToast(msg);
            closeRecord();
            window.setTimeout(() => setToast(null), 4000);
          }}
        />
      )}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--cg-tabbar-h)+1rem)] z-[60] flex justify-center px-4 sm:bottom-6">
        {toast && (
          <p className="pointer-events-auto inline-flex items-center gap-2 rounded-md bg-success-tint px-4 py-3 font-semibold text-success-text shadow-overlay">
            <CircleCheck aria-hidden className="size-4" />
            {toast}
          </p>
        )}
      </div>
    </>
  );
}

interface FormState {
  productId: string;
  locationId: string; // receive: receiving store; use: department holding it; issue: source
  destinationId: string; // issue only
  batchId: string;
  batchNumber: string;
  expiryDate: string;
  quantity: string;
  occurredAt: string;
  supplierName: string;
  purchaseReference: string;
  unitCost: string;
  serviceCategoryId: string;
  reason: string;
  adjustmentDirection: "IN" | "OUT";
}

type Errors = Partial<Record<keyof FormState, string>>;

function RecordDrawer({ params, onClose, onSaved }: { params: RecordContextParams; onClose: () => void; onSaved: (msg: string) => void }) {
  const { switchKind } = useRecord();
  const { facilityId, clock } = useFacility();
  const kind = params.kind;
  const meta = MOVEMENT_KINDS[kind];
  const [transactionId] = useState(() => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `tx-${Date.now()}`));
  const [step, setStep] = useState<"form" | "review">("form");
  const [errors, setErrors] = useState<Errors>({});
  const [form, setForm] = useState<FormState>({
    productId: params.productId ?? "",
    locationId: params.locationId ?? "",
    destinationId: params.destinationId ?? "",
    batchId: params.batchId ?? "",
    batchNumber: "",
    expiryDate: "",
    quantity: params.quantity ? String(params.quantity) : "",
    occurredAt: params.occurredAt ?? (clock.status === "ok" ? clock.data.demoToday : ""),
    supplierName: "",
    purchaseReference: "",
    unitCost: "",
    serviceCategoryId: "",
    reason: "",
    adjustmentDirection: "OUT",
  });
  const formRef = useRef<HTMLFormElement>(null);
  const set = (k: keyof FormState) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const stock = useServiceQuery("inventory.listStock", facilityId ? [facilityId] : null);
  const locations = useServiceQuery("inventory.listLocations", facilityId ? [facilityId] : null);
  const detail = useServiceQuery("inventory.getProductDetail", facilityId && form.productId ? [facilityId, form.productId] : null, "Choose a product to see its batches.");
  const categories = useServiceQuery("inventory.listServiceCategories", facilityId ? [facilityId] : null);
  const product: ProductDetail | null = detail.status === "ok" ? detail.data : null;

  const command = useMemo<RecordCommand | null>(() => {
    if (!facilityId) return null;
    const base = { transactionId, facilityId, productId: form.productId, quantity: Number(form.quantity), unitOfMeasure: product?.product.unitOfMeasure ?? "", occurredAt: form.occurredAt };
    if (kind === "RECEIPT") return { ...base, kind, locationId: form.locationId, batchNumber: form.batchNumber || undefined, expiryDate: form.expiryDate || undefined, supplierName: form.supplierName || undefined, purchaseReference: form.purchaseReference || undefined, unitCost: form.unitCost ? Number(form.unitCost) : undefined };
    if (kind === "ISSUE") return { ...base, kind, batchId: form.batchId || undefined, sourceLocationId: form.locationId, destinationLocationId: form.destinationId };
    if (kind === "RETURN") return { ...base, kind, batchId: form.batchId || undefined, sourceLocationId: form.locationId, destinationLocationId: form.destinationId, reason: form.reason };
    if (kind === "WASTE") return { ...base, kind, batchId: form.batchId || undefined, locationId: form.locationId, reason: form.reason };
    if (kind === "ADJUSTMENT") return { ...base, kind, batchId: form.batchId || undefined, locationId: form.locationId, direction: form.adjustmentDirection, reason: form.reason };
    return { ...base, kind, batchId: form.batchId || undefined, locationId: form.locationId, serviceCategoryId: form.serviceCategoryId || undefined };
  }, [facilityId, transactionId, form, kind, product]);

  function validate(): Errors {
    const e: Errors = {};
    const listGone = stock.status === "unavailable" && !form.productId;
    if (!form.productId) e.productId = listGone ? "Choose a product. The product list isn't connected yet, so open Record from a product page or wait for inventory.listStock." : "Choose a product.";
    const locLabel = kind === "RECEIPT" ? "receiving store" : kind === "ISSUE" || kind === "RETURN" ? "location to move from" : kind === "WASTE" ? "location holding the wasted stock" : kind === "ADJUSTMENT" ? "location being counted" : "department that holds the stock";
    if (!form.locationId) e.locationId = `Choose the ${locLabel}.${locations.status === "unavailable" ? " Locations aren't connected yet (inventory.listLocations)." : ""}`;
    if (kind === "ISSUE" || kind === "RETURN") {
      if (!form.destinationId) e.destinationId = `Choose the department receiving the stock.${locations.status === "unavailable" ? " Locations aren't connected yet (inventory.listLocations)." : ""}`;
      else if (form.destinationId === form.locationId) e.destinationId = "Choose a destination different from the source.";
    }
    const q = Number(form.quantity);
    if (!form.quantity) e.quantity = "Enter the quantity.";
    else if (!Number.isFinite(q) || q <= 0) e.quantity = "Enter a quantity greater than 0.";
    if (!form.occurredAt) e.occurredAt = "Enter the date.";
    if (kind === "RECEIPT" && product?.product.requiresBatch && !form.batchNumber.trim()) e.batchNumber = "This product is batch tracked. Enter the batch or lot number from the pack.";
    if ((kind === "ISSUE" || kind === "CONSUMPTION" || kind === "RETURN" || kind === "WASTE" || (kind === "ADJUSTMENT")) && product?.product.requiresBatch && !form.batchId) e.batchId = "Choose the batch or lot being used.";
    if ((kind === "RETURN" || kind === "WASTE" || kind === "ADJUSTMENT") && !form.reason.trim()) e.reason = "Enter a reason for this movement.";
    if (kind === "RECEIPT" && product?.product.requiresExpiry && !form.expiryDate) e.expiryDate = "This product needs an expiry date. Enter it from the pack.";
    if (kind === "RECEIPT" && form.expiryDate && form.occurredAt && form.expiryDate < form.occurredAt) e.expiryDate = "Expiry date cannot be earlier than the receipt date.";
    if (form.unitCost && !(Number(form.unitCost) >= 0)) e.unitCost = "Enter a unit cost of 0 or more, or leave it empty.";
    return e;
  }

  function review(ev: React.FormEvent) {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus());
      return;
    }
    setStep("review");
  }

  const kinds: RecordKind[] = ["RECEIPT", "ISSUE", "CONSUMPTION", "RETURN", "WASTE", "ADJUSTMENT"];

  return (
    <Drawer
      open
      onClose={onClose}
      title={step === "form" ? "Record a stock movement" : `Review: ${meta.label.toLowerCase()}`}
      description={step === "form" ? "Choose what happened, then check the details before anything changes." : "Check what will change. Nothing is saved until you confirm."}
      initialFocus={step === "form" ? "[role=radio][aria-checked=true]" : "[data-review-heading]"}
      focusKey={step}
      footer={
        step === "form" ? (
          <>
            <Button onClick={onClose} className="flex-1 sm:flex-none">
              Cancel
            </Button>
            <Button variant="primary" type="submit" form="record-form" className="flex-1 sm:ml-auto sm:flex-none" data-qa="review">
              <meta.icon aria-hidden className="size-4" />
              Review {meta.short.toLowerCase()}
            </Button>
          </>
        ) : (
          <ReviewFooter command={command} kind={kind} onBack={() => setStep("form")} onSaved={onSaved} />
        )
      }
    >
      <ContextBar params={params} product={product} detailState={detail.status} form={form} kind={kind} />

      {step === "form" ? (
        <form id="record-form" ref={formRef} onSubmit={review} noValidate className="space-y-5">
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-ink">What happened?</legend>
            <div
              role="radiogroup"
              aria-label="Movement type"
              className="grid grid-cols-2 gap-2 sm:grid-cols-3"
              onKeyDown={(e) => {
                const i = kinds.indexOf(kind);
                const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? kinds.length - 1 : 0;
                if (!step) return;
                e.preventDefault();
                const next = kinds[(i + step) % kinds.length];
                switchKind(next);
                e.currentTarget.querySelector<HTMLElement>(`[data-kind="${next}"]`)?.focus();
              }}
            >
              {kinds.map((k) => {
                const m = MOVEMENT_KINDS[k];
                const on = k === kind;
                return (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    tabIndex={on ? 0 : -1}
                    onClick={() => switchKind(k)}
                    data-kind={k}
                    className={`flex min-h-[88px] flex-col items-start gap-1 rounded-md border-2 p-2.5 text-left transition-colors ${on ? `${m.border} ${m.tint}` : "border-line hover:border-line-strong"}`}
                  >
                    <m.icon aria-hidden className={`size-5 ${on ? m.text : "text-ink-2"}`} strokeWidth={2.25} />
                    <span className={`text-sm font-semibold leading-tight ${on ? m.text : "text-ink"}`}>{m.label}</span>
                    <span className="text-xs leading-tight text-ink-2">
                      {m.from} to {m.to}
                    </span>
                  </button>
                );
              })}
            </div>
            <FlowPath active={kind} className="mt-3 overflow-x-auto pb-1" />
            <p className={`mt-2 rounded-sm border-l-4 px-3 py-2 text-sm ${meta.border} ${meta.tint}`}>
              <span className="font-semibold text-ink">{meta.plain}</span> <span className="text-ink-2">{meta.effect}</span>
            </p>
          </fieldset>

          <ProductPicker form={form} set={set} stock={stock} error={errors.productId} />

          {kind === "RECEIPT" && (
            <>
              <LocationPicker label="Receiving store" value={form.locationId} onChange={set("locationId")} locations={locations} error={errors.locationId} filter={(t) => t !== "WARD" && t !== "DEPARTMENT"} />
              <div className="grid gap-4 lg:grid-cols-2">
                <QuantityField value={form.quantity} onChange={set("quantity")} unit={product?.product.unitOfMeasure} error={errors.quantity} />
                <Field label="Received on" required error={errors.occurredAt}>
                  {(p) => <input {...p} type="date" className={INPUT} value={form.occurredAt} onChange={set("occurredAt")} />}
                </Field>
                <Field label="Batch or lot number" required={!!product?.product.requiresBatch} error={errors.batchNumber}>
                  {(p) => <input {...p} className={INPUT} value={form.batchNumber} onChange={set("batchNumber")} autoComplete="off" />}
                </Field>
                <Field label="Expiry date" required={!!product?.product.requiresExpiry} error={errors.expiryDate}>
                  {(p) => <input {...p} type="date" className={INPUT} value={form.expiryDate} onChange={set("expiryDate")} />}
                </Field>
                <Field label="Supplier">{(p) => <input {...p} className={INPUT} value={form.supplierName} onChange={set("supplierName")} />}</Field>
                <Field label="Purchase reference">{(p) => <input {...p} className={INPUT} value={form.purchaseReference} onChange={set("purchaseReference")} />}</Field>
                <Field label="Unit cost" error={errors.unitCost} hint="Total cost is worked out by the service on save.">
                  {(p) => <input {...p} inputMode="decimal" className={INPUT} value={form.unitCost} onChange={set("unitCost")} />}
                </Field>
              </div>
            </>
          )}

          {(kind === "ISSUE" || kind === "RETURN") && (
            <>
              <div className="grid gap-4 lg:grid-cols-2">
                <LocationPicker label={kind === "RETURN" ? "Return from" : "Issue from"} value={form.locationId} onChange={set("locationId")} locations={locations} error={errors.locationId} filter={kind === "RETURN" ? (t) => t === "WARD" || t === "DEPARTMENT" || t === "PHARMACY" || t === "LAB" : undefined} />
                <LocationPicker label={kind === "RETURN" ? "Return to store" : "To department"} value={form.destinationId} onChange={set("destinationId")} locations={locations} error={errors.destinationId} filter={kind === "RETURN" ? (t) => t === "CENTRAL_STORE" : (t) => t === "WARD" || t === "DEPARTMENT" || t === "PHARMACY" || t === "LAB"} />
              </div>
              <BatchPicker form={form} set={set} product={product} detailState={detail.status} error={errors.batchId} />
              <div className="grid gap-4 lg:grid-cols-2">
                <QuantityField value={form.quantity} onChange={set("quantity")} unit={product?.product.unitOfMeasure} error={errors.quantity} usable={usableAt(product, form.batchId, form.locationId)} />
                <Field label={kind === "RETURN" ? "Returned on" : "Issued on"} required error={errors.occurredAt}>
                  {(p) => <input {...p} type="date" className={INPUT} value={form.occurredAt} onChange={set("occurredAt")} />}
                </Field>
              </div>
              {kind === "RETURN" && <Field label="Reason for return" required error={errors.reason}>{(p) => <input {...p} className={INPUT} value={form.reason} onChange={set("reason")} placeholder="e.g. Unused supplies returned from ward" />}</Field>}
            </>
          )}

          {(kind === "WASTE" || kind === "ADJUSTMENT") && (
            <>
              <LocationPicker label="Location" value={form.locationId} onChange={set("locationId")} locations={locations} error={errors.locationId} />
              <BatchPicker form={form} set={set} product={product} detailState={detail.status} error={errors.batchId} />
              {kind === "ADJUSTMENT" && (
                <Field label="Adjustment direction" required>
                  {(p) => <select {...p} className={INPUT} value={form.adjustmentDirection} onChange={(e) => setForm((value) => ({ ...value, adjustmentDirection: e.target.value as "IN" | "OUT" }))}><option value="OUT">Decrease recorded stock</option><option value="IN">Increase recorded stock</option></select>}
                </Field>
              )}
              <div className="grid gap-4 lg:grid-cols-2">
                <QuantityField value={form.quantity} onChange={set("quantity")} unit={product?.product.unitOfMeasure} error={errors.quantity} usable={kind === "WASTE" || form.adjustmentDirection === "OUT" ? usableAt(product, form.batchId, form.locationId) : undefined} />
                <Field label={kind === "WASTE" ? "Written off on" : "Counted on"} required error={errors.occurredAt}>
                  {(p) => <input {...p} type="date" className={INPUT} value={form.occurredAt} onChange={set("occurredAt")} />}
                </Field>
              </div>
              <Field label={kind === "WASTE" ? "Reason for wastage" : "Reason for adjustment"} required error={errors.reason}>
                {(p) => <textarea {...p} className={INPUT} rows={2} value={form.reason} onChange={(e) => setForm((value) => ({ ...value, reason: e.target.value }))} placeholder={kind === "WASTE" ? "e.g. Damaged packaging or contamination" : "e.g. Physical count variance verified by supervisor"} />}
              </Field>
            </>
          )}
          {kind === "CONSUMPTION" && (
            <>
              <LocationPicker label="Department that used it" value={form.locationId} onChange={set("locationId")} locations={locations} error={errors.locationId} />
              <BatchPicker form={form} set={set} product={product} detailState={detail.status} />
              <div className="grid gap-4 lg:grid-cols-2">
                <QuantityField value={form.quantity} onChange={set("quantity")} unit={product?.product.unitOfMeasure} error={errors.quantity} usable={usableAt(product, form.batchId, form.locationId)} />
                <Field label="Used on" required error={errors.occurredAt}>
                  {(p) => <input {...p} type="date" className={INPUT} value={form.occurredAt} onChange={set("occurredAt")} />}
                </Field>
              </div>
              <Field label="Service category" hint={categories.status === "unavailable" ? <UnavailableInline serviceKey="inventory.listServiceCategories" what="Service categories" /> : "An aggregate category only. Never patient details."}>
                {(p) => (
                  <select {...p} className={INPUT} value={form.serviceCategoryId} onChange={set("serviceCategoryId")} disabled={categories.status !== "ok"}>
                    <option value="">No category</option>
                    {categories.status === "ok" && categories.data.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </select>
                )}
              </Field>
            </>
          )}
          {clock.status === "unavailable" && !form.occurredAt && <UnavailableInline serviceKey="facilities.getDemoClock" what="Demo date (default for the date field)" />}
        </form>
      ) : (
        <ReviewSummary command={command} kind={kind} product={product} form={form} locations={locations.status === "ok" ? locations.data : []} />
      )}
    </Drawer>
  );
}

function usableAt(product: ProductDetail | null, batchId: string, locationId: string): number | null {
  if (!product || !locationId) return null;
  if (batchId) return product.batches.find((b) => b.batchId === batchId)?.byLocation.find((l) => l.locationId === locationId)?.usableQuantity ?? 0;
  return product.locations.find((l) => l.locationId === locationId)?.usableQuantity ?? 0;
}

/** Keeps product, batch, location and usable quantity in view the whole time. */
function ContextBar({ params, product, detailState, form, kind }: { params: RecordContextParams; product: ProductDetail | null; detailState: string; form: FormState; kind: RecordKind }) {
  if (!form.productId && !params.batchId && !params.locationId) return null;
  const batch = product?.batches.find((b) => b.batchId === form.batchId);
  const loc = product?.locations.find((l) => l.locationId === form.locationId);
  const usable = usableAt(product, form.batchId, form.locationId);
  const unit = product?.product.unitOfMeasure ?? "";
  return (
    <div className="mb-5 rounded-md border border-line bg-canvas p-3">
      <p className="mb-2 text-xs font-semibold text-ink-2">Recording for</p>
      <ul className="flex flex-wrap gap-2 text-sm">
        {form.productId && (
          <li className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 ring-1 ring-line">
            <Package aria-hidden className="size-4 text-ink-2" />
            <span className="truncate font-medium">{product ? product.product.name : `Product ${form.productId}`}</span>
          </li>
        )}
        {form.batchId && (
          <li className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 ring-1 ring-line">
            <Layers aria-hidden className="size-4 text-ink-2" />
            <span>Batch {batch?.batchNumber ?? form.batchId}</span>
            {batch?.expiryDate && <span className="text-ink-2">exp. {formatDay(batch.expiryDate)}</span>}
          </li>
        )}
        {form.locationId && (
          <li className="inline-flex items-center gap-1.5 rounded-full bg-surface px-2.5 py-1 ring-1 ring-line">
            <MapPin aria-hidden className="size-4 text-ink-2" />
            <span>{loc?.locationName ?? `Location ${form.locationId}`}</span>
            {kind !== "RECEIPT" && usable !== null && (
              <span className="tabular font-semibold text-ink">
                {usable} {unit} usable
              </span>
            )}
          </li>
        )}
      </ul>
      {detailState === "unavailable" && form.productId && (
        <div className="mt-2">
          <UnavailableInline serviceKey="inventory.getProductDetail" what="Names, batches and usable quantity" />
        </div>
      )}
    </div>
  );
}

function ProductPicker({ form, set, stock, error }: { form: FormState; set: (k: keyof FormState) => (e: { target: { value: string } }) => void; stock: ReturnType<typeof useServiceQuery<"inventory.listStock">>; error?: string }) {
  const options = stock.status === "ok" ? stock.data : [];
  const locked = stock.status !== "ok";
  return (
    <Field label="Product" required error={error} hint={stock.status === "unavailable" ? <UnavailableInline serviceKey="inventory.listStock" what="Product list" /> : undefined}>
      {(p) => (
        <select {...p} className={INPUT} value={form.productId} onChange={set("productId")} disabled={locked}>
          <option value="">{locked ? (form.productId ? `Product ${form.productId}` : "No products available") : "Choose a product"}</option>
          {locked && form.productId && <option value={form.productId}>Product {form.productId}</option>}
          {options.map((o) => (
            <option key={o.productId} value={o.productId}>
              {o.name} ({o.localCode}), {o.usableQuantity} {o.unitOfMeasure} usable
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

function LocationPicker({ label, value, onChange, locations, error, filter }: { label: string; value: string; onChange: (e: { target: { value: string } }) => void; locations: ReturnType<typeof useServiceQuery<"inventory.listLocations">>; error?: string; filter?: (t: string) => boolean }) {
  const list = locations.status === "ok" ? locations.data.filter((l) => !filter || filter(l.type)) : [];
  return (
    <Field label={label} required error={error} hint={locations.status === "unavailable" ? <UnavailableInline serviceKey="inventory.listLocations" what="Locations" /> : undefined}>
      {(p) => (
        <select {...p} className={INPUT} value={value} onChange={onChange} disabled={locations.status !== "ok" && !value}>
          <option value="">{locations.status === "ok" ? "Choose a location" : "No locations available"}</option>
          {locations.status !== "ok" && value && <option value={value}>Location {value}</option>}
          {list.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

function BatchPicker({ form, set, product, detailState, error }: { form: FormState; set: (k: keyof FormState) => (e: { target: { value: string } }) => void; product: ProductDetail | null; detailState: string; error?: string }) {
  const batches = product ? product.batches.filter((b) => b.usableQuantity > 0 && b.status === "ACTIVE" && b.state !== "EXPIRED" && (!form.locationId || b.byLocation.some((l) => l.locationId === form.locationId && l.usableQuantity > 0))) : [];
  return (
    <Field
      label="Batch"
      required={!!product?.product.requiresBatch}
      hint={detailState === "unavailable" ? <UnavailableInline serviceKey="inventory.getProductDetail" what="Batches" /> : product ? "Listed first-expiry-first-out. Expired and quarantined batches are not offered." : "Choose a product to see its batches."}
    >
      {(p) => (
        <select {...p} className={INPUT} value={form.batchId} onChange={set("batchId")} disabled={!product && !form.batchId}>
          <option value="">{product ? "Choose a batch" : form.batchId ? `Batch ${form.batchId}` : "No batches available"}</option>
          {!product && form.batchId && <option value={form.batchId}>Batch {form.batchId}</option>}
          {batches.map((b, i) => (
            <option key={b.batchId} value={b.batchId}>
              {b.batchNumber ?? b.batchId}
              {b.expiryDate ? `, expires ${formatDay(b.expiryDate)}` : ""}, {b.byLocation.find((l) => l.locationId === form.locationId)?.usableQuantity ?? b.usableQuantity} usable
              {i === 0 ? " (first to expire)" : ""}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

function QuantityField({ value, onChange, unit, error, usable }: { value: string; onChange: (e: { target: { value: string } }) => void; unit?: string; error?: string; usable?: number | null }) {
  return (
    <Field label="Quantity" required error={error} hint={usable !== undefined && usable !== null ? `${usable} ${unit ?? ""} usable here. The service blocks anything above this.` : unit ? `Counted in ${unit}. Units are never converted.` : "The unit comes from the product."}>
      {(p) => (
        <div className="flex">
          <input {...p} inputMode="decimal" className={`${INPUT} rounded-r-none`} value={value} onChange={onChange} autoComplete="off" />
          <span className="inline-flex min-w-16 items-center justify-center rounded-r-sm border border-l-0 border-line-strong bg-canvas px-3 text-sm text-ink-2">{unit ?? "unit"}</span>
        </div>
      )}
    </Field>
  );
}

function ReviewSummary({ command, kind, product, form, locations }: { command: RecordCommand | null; kind: RecordKind; product: ProductDetail | null; form: FormState; locations: { id: string; name: string }[] }) {
  const m = MOVEMENT_KINDS[kind];
  const preview = useServiceQuery("movements.previewMovement", command ? [command] : null, "Choose a facility first.");
  const locName = (id: string) => locations.find((l) => l.id === id)?.name ?? product?.locations.find((l) => l.locationId === id)?.locationName ?? `Location ${id}`;
  const from = kind === "RECEIPT" ? form.supplierName || "Supplier" : kind === "ADJUSTMENT" ? "Physical count" : locName(form.locationId);
  const to = kind === "RECEIPT" ? locName(form.locationId) : kind === "ISSUE" || kind === "RETURN" ? locName(form.destinationId) : kind === "WASTE" ? "Write-off" : kind === "ADJUSTMENT" ? "Stock ledger" : "Patient care";
  return (
    <div className="space-y-4">
      <div className={`rounded-md border-2 p-4 ${m.border} ${m.tint}`}>
        <p className={`inline-flex items-center gap-1.5 text-sm font-semibold ${m.text}`}>
          <m.icon aria-hidden className="size-4" />
          {m.label}
        </p>
        <p className="mt-2 text-xl font-semibold text-ink">
          <span className="tabular">{form.quantity}</span> {product?.product.unitOfMeasure ?? ""} {product ? product.product.name : `of product ${form.productId}`}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-ink">
          <span>{from}</span>
          <span aria-hidden className={m.text}>→</span>
          <span className="sr-only">to</span>
          <span>{to}</span>
        </p>
        <p className="mt-1 text-sm text-ink-2">
          {form.batchId ? `Batch ${product?.batches.find((b) => b.batchId === form.batchId)?.batchNumber ?? form.batchId}. ` : form.batchNumber ? `Batch ${form.batchNumber}. ` : ""}
          {form.occurredAt ? formatDay(form.occurredAt) : ""}
        </p>
        <FlowPath active={kind} className="mt-3 overflow-x-auto" />
      </div>
      <div>
        <h3 className="mb-2 text-sm font-semibold text-ink" tabIndex={-1} data-review-heading>What changes</h3>
        {preview.status === "ok" ? <PreviewTable preview={preview.data} kind={kind} unit={product?.product.unitOfMeasure ?? ""} /> : preview.status === "unavailable" ? <UnavailablePanel serviceKey="movements.previewMovement" title="The before and after preview isn't connected yet" compact /> : preview.status === "error" ? <p className="text-critical-text">{preview.message}</p> : <p className="text-ink-2">Working out the change…</p>}
      </div>
    </div>
  );
}

function PreviewTable({ preview, kind, unit }: { preview: MovementPreview; kind: RecordKind; unit: string }) {
  return (
    <div className="overflow-x-auto rounded-md border border-line">
      <table className="w-full text-sm">
        <thead className="bg-canvas text-left text-ink-2">
          <tr>
            <th className="px-3 py-2 font-medium">Usable stock</th>
            <th className="px-3 py-2 text-right font-medium">Now</th>
            <th className="px-3 py-2 text-right font-medium">After</th>
          </tr>
        </thead>
        <tbody className="tabular">
          {preview.locations.map((l) => (
            <tr key={l.locationId} className="border-t border-line">
              <td className="px-3 py-2">{l.locationName}</td>
              <td className="px-3 py-2 text-right">{l.usableBefore} {unit}</td>
              <td className="px-3 py-2 text-right font-semibold">{l.usableAfter} {unit}</td>
            </tr>
          ))}
          <tr className="border-t border-line bg-canvas font-semibold">
            <td className="px-3 py-2">Whole facility{kind === "ISSUE" || kind === "RETURN" ? " (unchanged by this internal movement)" : ""}</td>
            <td className="px-3 py-2 text-right">{preview.facilityUsableBefore} {unit}</td>
            <td className="px-3 py-2 text-right">{preview.facilityUsableAfter} {unit}</td>
          </tr>
          <tr className="border-t border-line">
            <td className="px-3 py-2">Runs out (planning estimate)</td>
            <td className="px-3 py-2 text-right">{preview.runsOutOnBefore ? formatDay(preview.runsOutOnBefore) : "Not within horizon"}</td>
            <td className="px-3 py-2 text-right font-semibold">{preview.runsOutOnAfter ? formatDay(preview.runsOutOnAfter) : "Not within horizon"}</td>
          </tr>
        </tbody>
      </table>
      {preview.problems.length > 0 && (
        <ul className="border-t border-line bg-critical-tint px-3 py-2 text-sm text-critical-text">
          {preview.problems.map((p) => <li key={p.field + p.message}>{p.message}</li>)}
        </ul>
      )}
    </div>
  );
}

function ReviewFooter({ command, kind, onBack, onSaved }: { command: RecordCommand | null; kind: RecordKind; onBack: () => void; onSaved: (msg: string) => void }) {
  const m = MOVEMENT_KINDS[kind];
  const record = useServiceAction("movements.recordMovement");
  const preview = useServiceQuery("movements.previewMovement", command ? [command] : null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const blockedByPreview = preview.status === "ok" && !preview.data.valid;
  const canConfirm = record.available && !!command && !busy && preview.status === "ok" && preview.data.valid && !blockedByPreview;
  return (
    <div className="flex w-full flex-col gap-2">
      {!record.available && (
        <p className="inline-flex items-start gap-1.5 text-[13px] text-ink-2">
          <Lock aria-hidden className="mt-0.5 size-3.5 shrink-0" />
          <span>
            Saving is not connected yet: needs <code className="text-ink">{record.need.signature}</code>.
          </span>
        </p>
      )}
      {err && <p className="text-[13px] font-medium text-critical-text">Not saved: {err}</p>}
      <div className="flex gap-2">
        <Button onClick={onBack} className="flex-1 sm:flex-none">
          <ArrowLeft aria-hidden className="size-4" />
          Back
        </Button>
        <Button
          variant="primary"
          className="flex-1 sm:ml-auto sm:flex-none"
          disabled={!canConfirm}
          aria-disabled={!canConfirm}
          onClick={async () => {
            if (!record.run || !command) return;
            setBusy(true);
            setErr(null);
            try {
              await record.run(command);
              onSaved(`${m.pastTense}: saved to the stock ledger.`);
            } catch (e) {
              setErr(e instanceof Error ? e.message : String(e));
              setBusy(false);
            }
          }}
        >
          <m.icon aria-hidden className="size-4" />
          {busy ? "Saving…" : `Confirm ${m.short.toLowerCase()}`}
        </Button>
      </div>
    </div>
  );
}
