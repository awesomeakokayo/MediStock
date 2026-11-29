"use client";

/**
 * Headless Record flow: entry → review → saving → saved (or error). Every theme draws its own
 * drawer, sheet or page around this state machine; the validation, the command sent to
 * movements.previewMovement / recordMovement and the double-submit guard are identical.
 */
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useFacility } from "@/components/layout/facility-context";
import type { LocationType, ProductDetail, RecordCommand, RecordKind } from "@/components/service-gateway/contract";
import { useServiceAction, useServiceQuery } from "@/components/service-gateway/use-service";
import { parseRecordParams, useRecord, type RecordContextParams } from "@/components/record/record-context";

export const RECORD_KINDS: RecordKind[] = ["RECEIPT", "ISSUE", "CONSUMPTION", "RETURN", "WASTE", "ADJUSTMENT"];

export const KIND_COPY: Record<RecordKind, { label: string; short: string; past: string; from: string; to: string; effect: string; verb: string }> = {
  RECEIPT: { label: "Receive stock", short: "Receive", past: "Received", from: "Supplier", to: "Store", effect: "Facility stock goes up.", verb: "received" },
  ISSUE: { label: "Issue to department", short: "Issue", past: "Issued", from: "Store", to: "Department", effect: "Facility total unchanged; only the location changes.", verb: "issued" },
  CONSUMPTION: { label: "Record use", short: "Use", past: "Used", from: "Department", to: "Patient care", effect: "Facility stock goes down.", verb: "used" },
  RETURN: { label: "Return to store", short: "Return", past: "Returned", from: "Department", to: "Store", effect: "Facility total unchanged; stock goes back to the store.", verb: "returned" },
  WASTE: { label: "Record waste", short: "Waste", past: "Wasted", from: "Location", to: "Disposal", effect: "Usable stock goes down, with a reason.", verb: "wasted" },
  ADJUSTMENT: { label: "Count adjustment", short: "Adjust", past: "Adjusted", from: "Count", to: "Record", effect: "Recorded stock is corrected to the count.", verb: "adjusted" },
};

export interface RecordForm {
  productId: string; locationId: string; destinationId: string; batchId: string; batchNumber: string; expiryDate: string;
  quantity: string; occurredAt: string; supplierName: string; purchaseReference: string; unitCost: string;
  serviceCategoryId: string; reason: string; adjustmentDirection: "IN" | "OUT";
}
export type RecordErrors = Partial<Record<keyof RecordForm, string>>;
export type RecordStatus = "form" | "review" | "saving" | "saved" | "error";

/** Which location types each picker accepts (mirrors the service rules for clear choices). */
export function locationFilter(kind: RecordKind, role: "source" | "destination"): (t: LocationType) => boolean {
  if (kind === "RECEIPT") return (t) => t !== "WARD" && t !== "DEPARTMENT";
  if (kind === "RETURN") return role === "source" ? (t) => t !== "CENTRAL_STORE" : (t) => t === "CENTRAL_STORE";
  if (kind === "ISSUE" && role === "destination") return (t) => t !== "CENTRAL_STORE";
  return () => true;
}

export function usableAt(product: ProductDetail | null, batchId: string, locationId: string): number | null {
  if (!product || !locationId) return null;
  if (batchId) return product.batches.find((b) => b.batchId === batchId)?.byLocation.find((l) => l.locationId === locationId)?.usableQuantity ?? 0;
  return product.locations.find((l) => l.locationId === locationId)?.usableQuantity ?? 0;
}

export function useRecordParams() {
  const sp = useSearchParams();
  return parseRecordParams(new URLSearchParams(sp.toString()));
}

export function recordKey(p: RecordContextParams | null) {
  return p ? [p.productId, p.batchId, p.locationId, p.quantity, p.destinationId, p.occurredAt].map((v) => v ?? "").join("|") : "closed";
}

export function useRecordFlow(params: RecordContextParams) {
  const { switchKind, closeRecord } = useRecord();
  const { facilityId, clock } = useFacility();
  const today = clock.status === "ok" ? clock.data.demoToday : "";
  const kind = params.kind;
  const [transactionId, setTransactionId] = useState(() => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `tx-${Date.now()}`));
  const [status, setStatus] = useState<RecordStatus>("form");
  const [errors, setErrors] = useState<RecordErrors>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedKind, setSavedKind] = useState<RecordKind | null>(null);
  const [form, setForm] = useState<RecordForm>({
    productId: params.productId ?? "", locationId: params.locationId ?? "", destinationId: params.destinationId ?? "",
    batchId: params.batchId ?? "", batchNumber: "", expiryDate: "", quantity: params.quantity ? String(params.quantity) : "",
    occurredAt: params.occurredAt ?? today, supplierName: "", purchaseReference: "", unitCost: "", serviceCategoryId: "", reason: "", adjustmentDirection: "OUT",
  });
  const setField = <K extends keyof RecordForm>(k: K, v: RecordForm[K]) => setForm((f) => ({ ...f, [k]: v }));
  const set = (k: keyof RecordForm) => (e: { target: { value: string } }) => setField(k, e.target.value as never);
  const occurredAt = form.occurredAt || today;

  const stock = useServiceQuery("inventory.listStock", facilityId ? [facilityId] : null);
  const locations = useServiceQuery("inventory.listLocations", facilityId ? [facilityId] : null);
  const detail = useServiceQuery("inventory.getProductDetail", facilityId && form.productId ? [facilityId, form.productId] : null, "Choose a product to see its batches.");
  const categories = useServiceQuery("inventory.listServiceCategories", facilityId ? [facilityId] : null);
  const product: ProductDetail | null = detail.status === "ok" ? detail.data : null;
  const unit = product?.product.unitOfMeasure ?? "";

  const command = useMemo<RecordCommand | null>(() => {
    if (!facilityId) return null;
    const base = { transactionId, facilityId, productId: form.productId, quantity: Number(form.quantity), unitOfMeasure: unit, occurredAt };
    if (kind === "RECEIPT") return { ...base, kind, locationId: form.locationId, batchNumber: form.batchNumber || undefined, expiryDate: form.expiryDate || undefined, supplierName: form.supplierName || undefined, purchaseReference: form.purchaseReference || undefined, unitCost: form.unitCost ? Number(form.unitCost) : undefined };
    if (kind === "ISSUE") return { ...base, kind, batchId: form.batchId || undefined, sourceLocationId: form.locationId, destinationLocationId: form.destinationId };
    if (kind === "RETURN") return { ...base, kind, batchId: form.batchId || undefined, sourceLocationId: form.locationId, destinationLocationId: form.destinationId, reason: form.reason };
    if (kind === "WASTE") return { ...base, kind, batchId: form.batchId || undefined, locationId: form.locationId, reason: form.reason };
    if (kind === "ADJUSTMENT") return { ...base, kind, batchId: form.batchId || undefined, locationId: form.locationId, direction: form.adjustmentDirection, reason: form.reason };
    return { ...base, kind, batchId: form.batchId || undefined, locationId: form.locationId, serviceCategoryId: form.serviceCategoryId || undefined };
  }, [facilityId, transactionId, form, kind, unit, occurredAt]);

  const inReview = status !== "form";
  const preview = useServiceQuery("movements.previewMovement", inReview && command ? [command] : null, "Review to see the effect.");
  const save = useServiceAction("movements.recordMovement");

  /** A receipt dated after the demo day is a plan: it is shown, never saved as stock (Track A gap). */
  const planned = kind === "RECEIPT" && !!today && occurredAt > today;

  function validate(): RecordErrors {
    const e: RecordErrors = {};
    if (!form.productId) e.productId = "Choose a product.";
    const locLabel = kind === "RECEIPT" ? "receiving store" : kind === "ISSUE" || kind === "RETURN" ? "location to move from" : kind === "WASTE" ? "location holding the wasted stock" : kind === "ADJUSTMENT" ? "location being counted" : "department that used it";
    if (!form.locationId) e.locationId = `Choose the ${locLabel}.`;
    if (kind === "ISSUE" || kind === "RETURN") {
      if (!form.destinationId) e.destinationId = "Choose where the stock goes.";
      else if (form.destinationId === form.locationId) e.destinationId = "Choose a destination different from the source.";
    }
    const q = Number(form.quantity);
    if (!form.quantity) e.quantity = "Enter the quantity.";
    else if (!Number.isFinite(q) || q <= 0) e.quantity = "Enter a quantity greater than 0.";
    else {
      const avail = usableAt(product, form.batchId, form.locationId);
      const out = kind !== "RECEIPT" && !(kind === "ADJUSTMENT" && form.adjustmentDirection === "IN");
      if (out && avail !== null && q > avail) e.quantity = `Only ${avail} ${unit} usable there.`;
    }
    if (!occurredAt) e.occurredAt = "Enter the date.";
    if (kind === "RECEIPT" && product?.product.requiresBatch && !form.batchNumber.trim()) e.batchNumber = "This product is batch tracked. Enter the batch or lot number.";
    if (kind !== "RECEIPT" && kind !== "CONSUMPTION" && product?.product.requiresBatch && !form.batchId) e.batchId = "Choose the batch or lot.";
    if ((kind === "RETURN" || kind === "WASTE" || kind === "ADJUSTMENT") && !form.reason.trim()) e.reason = "Enter a reason for this movement.";
    if (kind === "RECEIPT" && product?.product.requiresExpiry && !form.expiryDate) e.expiryDate = "This product needs an expiry date.";
    if (kind === "RECEIPT" && form.expiryDate && form.expiryDate < occurredAt) e.expiryDate = "Expiry cannot be before the receipt date.";
    if (form.unitCost && !(Number(form.unitCost) >= 0)) e.unitCost = "Enter 0 or more, or leave it empty.";
    return e;
  }

  /** Validates; returns the first invalid field name (for focus) or null when moved to review. */
  function review(): keyof RecordForm | null {
    const e = validate();
    setErrors(e);
    const first = Object.keys(e)[0] as keyof RecordForm | undefined;
    if (first) return first;
    setStatus("review");
    return null;
  }

  async function confirm() {
    if (!command || status === "saving") return;
    if (planned) { setSavedKind(kind); setStatus("saved"); return; }
    if (!save.run) { setSaveError("Saving is not connected (movements.recordMovement)."); setStatus("error"); return; }
    setStatus("saving"); setSaveError(null);
    try {
      await save.run(command);
      setSavedKind(kind);
      setStatus("saved");
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : String(e));
      setStatus("error");
    }
  }

  function again() {
    setTransactionId(typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `tx-${Date.now()}`);
    setForm((f) => ({ ...f, quantity: "", reason: "", batchNumber: "", expiryDate: "" }));
    setStatus("form");
  }

  const productName = product?.product.name ?? (ok(stock)?.find((r) => r.productId === form.productId)?.name ?? "");
  const locName = (id: string) => (ok(locations)?.find((l) => l.id === id)?.name ?? id);
  const summary = `${form.quantity} ${unit} ${productName}`.trim();
  const savedMessage = planned
    ? `Plan noted, not saved: ${summary} on ${occurredAt}. Record the receipt when it arrives.`
    : `${KIND_COPY[savedKind ?? kind].past} ${summary}${form.locationId ? ` · ${locName(form.locationId)}` : ""}${form.destinationId && (kind === "ISSUE" || kind === "RETURN") ? ` → ${locName(form.destinationId)}` : ""}. Saved in this theme's demo session.`;

  return {
    kind, params, form, set, setField, errors, status, setStatus, review, confirm, again, back: () => setStatus("form"),
    close: closeRecord, switchKind, stock, locations, detail, product, categories, command, preview, planned, today, unit,
    saveError, savedMessage, productName, locName, usable: usableAt(product, form.batchId, form.locationId),
  };
}

function ok<T>(q: { status: string; data?: T }): T | null {
  return q.status === "ok" ? (q as { data: T }).data : null;
}

export type RecordFlow = ReturnType<typeof useRecordFlow>;
