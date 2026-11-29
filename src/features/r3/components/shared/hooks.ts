"use client";

/**
 * Theme-neutral read models for the Round 3 studies. Every theme renders the same data from the
 * same typed services; only presentation differs. Nothing here calculates stock: it chooses
 * which service to call and reshapes the result for display.
 */
import { useParams, usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useFacility } from "@/components/layout/facility-context";
import type {
  EquipmentAssetInput, LocationSummary, MovementRow, RecordCommand, RecordKind, SimulatedMatchStatus,
  StockMovementType, StockState, SuggestedAction, UsageTrend,
} from "@/components/service-gateway/contract";
import { useServiceAction, useServiceQuery, type QueryState } from "@/components/service-gateway/use-service";
import { useRecord, type RecordContextParams } from "@/components/record/record-context";
import { studyHref, type PageKey } from "./theme-meta";

export const HORIZON = 21;
const DAY = 86_400_000;

export function addDays(iso: string, n: number) {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
}
export function daysFrom(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);
}
export function fmtDay(iso: string, opts: { weekday?: boolean; year?: boolean } = {}) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "short", ...(opts.weekday ? { weekday: "short" } : {}), ...(opts.year ? { year: "numeric" } : {}) });
}
export function weekday(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", weekday: "short" });
}
export const plural = (n: number, unit: string) => `${n} ${unit}`;

export function ok<T>(q: QueryState<T>): T | null {
  return q.status === "ok" ? q.data : null;
}
export function queryMessage(q: QueryState<unknown>, loading = "Loading…") {
  if (q.status === "error") return q.message;
  if (q.status === "waiting") return q.reason;
  if (q.status === "unavailable") return `Not connected: ${q.need.signature}`;
  return loading;
}

/* ---------- Study context ---------- */

export function useStudy() {
  const params = useParams<{ theme: string }>();
  const theme = params.theme;
  const pathname = usePathname();
  const fac = useFacility();
  const today = fac.clock.status === "ok" ? fac.clock.data.demoToday : null;
  const href = useCallback((page: PageKey | string, productId?: string) => studyHref(theme, page, productId), [theme]);
  return { theme, pathname, ...fac, today, href };
}

/* ---------- Reduced motion ---------- */

function subscribeMotion(cb: () => void) {
  const m = window.matchMedia("(prefers-reduced-motion: reduce)");
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}
export function useReducedMotion() {
  return useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce" || !!document.querySelector("[data-motion='reduce']"),
    () => false,
  );
}

/** Tweens a number for count-up displays; shows the value directly under reduced motion. */
export function useTween(value: number, ms = 400) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(value);
  const last = useRef(value);
  useEffect(() => {
    if (reduce) return;
    const from = last.current;
    if (from === value) return;
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / ms);
      const e = 1 - Math.pow(1 - k, 3);
      const v = Math.round((from + (value - from) * e) * 10) / 10;
      last.current = v;
      setShown(v);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms, reduce]);
  return reduce ? value : shown;
}

/* ---------- Overview / runway ---------- */

export function useOverview(horizon = HORIZON) {
  const { facilityId } = useFacility();
  const runways = useServiceQuery("overview.listRunways", facilityId ? [facilityId, horizon] : null);
  const attention = useServiceQuery("overview.listAttention", facilityId ? [facilityId] : null);
  const snapshot = useServiceQuery("overview.getOverview", facilityId ? [facilityId] : null);
  const recent = useServiceQuery("inventory.listMovements", facilityId ? [facilityId, { limit: 8 }] : null);
  const ranked = useMemo(() => {
    const list = ok(runways) ?? [];
    const score = (s: StockState) => ({ STOCKOUT: 0, EXPIRED: 1, LOW: 2, EXPIRING: 3, MONITOR: 4, OK: 5 })[s];
    return [...list].sort((a, b) => (a.runsOutOn ? 0 : 1) - (b.runsOutOn ? 0 : 1) || score(a.state) - score(b.state) || (a.daysOfCover ?? 99) - (b.daysOfCover ?? 99));
  }, [runways]);
  return { runways, ranked, attention, snapshot, recent };
}

/** Projected state on a given look-ahead day, from the service's projection. */
export function projectedState(usable: number, reorder: number | undefined, base: StockState): StockState {
  if (usable <= 0) return "STOCKOUT";
  if (reorder !== undefined && usable < reorder) return "LOW";
  return base === "EXPIRING" ? "EXPIRING" : base === "MONITOR" ? "MONITOR" : "OK";
}

/* ---------- Product ---------- */

export function useProduct(productId: string, windowDays = 28) {
  const { facilityId } = useFacility();
  const detail = useServiceQuery("inventory.getProductDetail", facilityId ? [facilityId, productId] : null);
  const flows = useServiceQuery("inventory.getLocationFlows", facilityId ? [facilityId, productId, windowDays] : null);
  const actions = useServiceQuery("overview.listSuggestedActions", facilityId ? [facilityId, productId] : null);
  const history = useServiceQuery("inventory.getStockHistory", facilityId ? [facilityId, productId, 28] : null);
  const trend = useServiceQuery("inventory.getUsageTrend", facilityId ? [facilityId, productId, 4] : null);
  const moves = useServiceQuery("inventory.listMovements", facilityId ? [facilityId, { productId, limit: 30 }] : null);
  return { detail, flows, actions, history, trend, moves };
}

export function commandFromAction(a: SuggestedAction, facilityId: string, unit: string, today: string): RecordCommand {
  const base = { transactionId: `preview-${a.id}`, facilityId, productId: a.prefill.productId, quantity: a.prefill.quantity, unitOfMeasure: unit, occurredAt: a.prefill.occurredAt ?? today };
  const loc = a.prefill.locationId ?? "CS";
  switch (a.kind) {
    case "RECEIPT": return { ...base, kind: "RECEIPT", locationId: loc };
    case "ISSUE": return { ...base, kind: "ISSUE", batchId: a.prefill.batchId, sourceLocationId: loc, destinationLocationId: a.prefill.destinationId ?? "" };
    case "RETURN": return { ...base, kind: "RETURN", batchId: a.prefill.batchId, sourceLocationId: loc, destinationLocationId: a.prefill.destinationId ?? "CS", reason: "Planned return" };
    case "WASTE": return { ...base, kind: "WASTE", batchId: a.prefill.batchId, locationId: loc, reason: "Planned write-off" };
    case "ADJUSTMENT": return { ...base, kind: "ADJUSTMENT", batchId: a.prefill.batchId, locationId: loc, direction: "IN", reason: "Planned count" };
    default: return { ...base, kind: "CONSUMPTION", batchId: a.prefill.batchId, locationId: loc };
  }
}

export function recordParamsFromAction(a: SuggestedAction): RecordContextParams {
  return { kind: a.kind, productId: a.prefill.productId, quantity: a.prefill.quantity, batchId: a.prefill.batchId, locationId: a.prefill.locationId, destinationId: a.prefill.destinationId, occurredAt: a.prefill.occurredAt };
}

/** Previews a suggested action through the service, for drawing a proposed receipt or move. */
export function useActionPreview(action: SuggestedAction | null, unit: string) {
  const { facilityId, clock } = useFacility();
  const today = clock.status === "ok" ? clock.data.demoToday : null;
  const command = action && facilityId && today ? commandFromAction(action, facilityId, unit, today) : null;
  return useServiceQuery("movements.previewMovement", command ? [command] : null, "Pick a suggested action.");
}

/** Shared selection of a suggested action, with the Record hand-off. */
export function usePlan(productId: string | null) {
  const { facilityId } = useFacility();
  const actions = useServiceQuery("overview.listSuggestedActions", facilityId && productId ? [facilityId, productId] : null, "Pick an item.");
  const [actionId, setActionId] = useState<string | null>(null);
  const list = ok(actions) ?? [];
  const action = list.find((a) => a.id === actionId) ?? null;
  const { openRecord } = useRecord();
  const record = useCallback((a: SuggestedAction | null = action) => { if (a) openRecord(recordParamsFromAction(a)); }, [action, openRecord]);
  return { actions, list, action, actionId, setActionId, record };
}

/* ---------- Inventory / movements ---------- */

export function useInventory(query: { search?: string; states?: StockState[]; locationId?: string }) {
  const { facilityId } = useFacility();
  const stock = useServiceQuery("inventory.listStock", facilityId ? [facilityId, { search: query.search || undefined, states: query.states?.length ? query.states : undefined, locationId: query.locationId || undefined }] : null);
  const all = useServiceQuery("inventory.listStock", facilityId ? [facilityId] : null);
  const locations = useServiceQuery("inventory.listLocations", facilityId ? [facilityId] : null);
  return { stock, all, locations };
}

export const MOVEMENT_FILTERS: { key: string; label: string; kind?: RecordKind; types?: StockMovementType[] }[] = [
  { key: "all", label: "All" },
  { key: "received", label: "Received", kind: "RECEIPT", types: ["RECEIPT"] },
  { key: "issued", label: "Issued", kind: "ISSUE", types: ["INTERNAL_TRANSFER_OUT", "INTERNAL_TRANSFER_IN"] },
  { key: "used", label: "Used", kind: "CONSUMPTION", types: ["CONSUMPTION", "PHARMACY_SALE"] },
  { key: "returned", label: "Returned", kind: "RETURN", types: ["RETURN_FROM_DEPARTMENT", "RETURN_TO_STORE"] },
  { key: "wasted", label: "Wasted", kind: "WASTE", types: ["WASTAGE", "EXPIRY"] },
  { key: "adjusted", label: "Adjusted", kind: "ADJUSTMENT", types: ["ADJUSTMENT_IN", "ADJUSTMENT_OUT"] },
];

export function useMovements(filterKey: string, productId?: string, limit = 120) {
  const { facilityId } = useFacility();
  const f = MOVEMENT_FILTERS.find((m) => m.key === filterKey) ?? MOVEMENT_FILTERS[0];
  return useServiceQuery("inventory.listMovements", facilityId ? [facilityId, { types: f.types, productId, limit }] : null);
}

const IN_TYPES: StockMovementType[] = ["RECEIPT", "INTERNAL_TRANSFER_IN", "RETURN_TO_STORE", "ADJUSTMENT_IN"];
/** Sign of a movement row at its own location (display only). */
export const movementSign = (row: MovementRow) => (IN_TYPES.includes(row.type) ? 1 : -1);

export function kindOf(type: StockMovementType): RecordKind {
  if (type === "RECEIPT") return "RECEIPT";
  if (type === "INTERNAL_TRANSFER_IN" || type === "INTERNAL_TRANSFER_OUT") return "ISSUE";
  if (type === "RETURN_FROM_DEPARTMENT" || type === "RETURN_TO_STORE") return "RETURN";
  if (type === "WASTAGE" || type === "EXPIRY") return "WASTE";
  if (type === "ADJUSTMENT_IN" || type === "ADJUSTMENT_OUT") return "ADJUSTMENT";
  return "CONSUMPTION";
}

/** Groups movement rows by day, newest first. */
export function byDay(rows: MovementRow[]) {
  const map = new Map<string, MovementRow[]>();
  rows.forEach((r) => { const d = r.occurredAt.slice(0, 10); map.set(d, [...(map.get(d) ?? []), r]); });
  return [...map.entries()];
}

/* ---------- Analytics ---------- */

/** Loads 4-week usage for several products at once through the typed service. */
export function useTrends(productIds: string[], weeks = 4) {
  const { facilityId } = useFacility();
  const { run } = useServiceAction("inventory.getUsageTrend");
  const [state, setState] = useState<{ key: string; data: Record<string, UsageTrend> } | null>(null);
  const [rev, setRev] = useState(0);
  const key = `${facilityId}|${productIds.join(",")}|${weeks}|${rev}`;
  useEffect(() => {
    const bump = () => setRev((r) => r + 1);
    window.addEventListener("medistock:changed", bump);
    return () => window.removeEventListener("medistock:changed", bump);
  }, []);
  useEffect(() => {
    if (!run || !facilityId || !productIds.length) return;
    let live = true;
    Promise.all(productIds.map((id) => run(facilityId, id, weeks).then((t) => [id, t] as const)))
      .then((pairs) => live && setState({ key, data: Object.fromEntries(pairs) }))
      .catch(() => live && setState({ key, data: {} }));
    return () => { live = false; };
  }, [run, facilityId, key, productIds, weeks]);
  return state?.key === key ? state.data : null;
}

export function locationLabel(key: string, locations: LocationSummary[]) {
  return locations.find((l) => l.id === key)?.name ?? key;
}

/* ---------- Equipment ---------- */

export function useEquipment() {
  const { facilityId } = useFacility();
  const assets = useServiceQuery("equipment.listAssets", facilityId ? [facilityId] : null);
  const events = useServiceQuery("equipment.listEvents", facilityId ? [facilityId] : null);
  const locations = useServiceQuery("inventory.listLocations", facilityId ? [facilityId] : null);
  const create = useServiceAction("equipment.createAsset");
  const update = useServiceAction("equipment.updateAsset");
  const maintain = useServiceAction("equipment.recordMaintenance");
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const run = async (fn: () => Promise<unknown>, okText: string) => {
    setMessage(null);
    try { await fn(); setMessage({ tone: "ok", text: okText }); return true; }
    catch (e) { setMessage({ tone: "error", text: e instanceof Error ? e.message : String(e) }); return false; }
  };
  /** Registers three clearly labelled synthetic assets through the same createAsset service. */
  const addSamples = async (today: string) => {
    if (!facilityId || !create.run) return;
    const samples: Omit<EquipmentAssetInput, "facilityId">[] = [
      { assetTag: "DEMO-ED-MON-01", name: "Patient monitor (synthetic)", category: "Monitoring", locationId: "ED", condition: "GOOD", status: "IN_USE", acquiredAt: "2024-03-12", maintenanceDueAt: addDays(today, 9), manufacturer: "Demo Medical", model: "PM-500" },
      { assetTag: "DEMO-ICU-PMP-04", name: "Infusion pump (synthetic)", category: "Infusion", locationId: "ICU", condition: "NEEDS_REPAIR", status: "MAINTENANCE", acquiredAt: "2023-08-01", maintenanceDueAt: addDays(today, -2), manufacturer: "Demo Medical", model: "IP-20" },
      { assetTag: "DEMO-CS-TRL-02", name: "Supply trolley (synthetic)", category: "Transport", locationId: "CS", condition: "GOOD", status: "AVAILABLE", acquiredAt: "2022-11-20", manufacturer: "Demo Works" },
    ];
    await run(async () => { for (const s of samples) await create.run!({ ...s, facilityId }); }, "Three synthetic demo assets registered in this theme's session.");
  };
  return { assets, events, locations, create, update, maintain, message, setMessage, run, addSamples };
}

/* ---------- Network ---------- */

export const MATCH_STEPS: { status: SimulatedMatchStatus; label: string; detail: string }[] = [
  { status: "PROPOSED", label: "Match proposed", detail: "Surplus at one facility lines up with a request at another." },
  { status: "UNDER_REVIEW", label: "Both sides review", detail: "Product identity, batch, expiry and handling are checked." },
  { status: "APPROVED", label: "Approvals recorded", detail: "Sender and receiver both approve the simulated transfer." },
  { status: "COMPLETED_SIMULATION", label: "Receipt simulated", detail: "Nothing is dispatched: this closes the demo flow only." },
];

export function useNetwork() {
  const { facilityId } = useFacility();
  const matches = useServiceQuery("network.listMatches", facilityId ? [facilityId] : null);
  const update = useServiceAction("network.updateMatch");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const match = ok(matches)?.[0] ?? null;
  const advance = async (status: SimulatedMatchStatus) => {
    if (!match || !update.run) return;
    setBusy(true); setMessage(null);
    try {
      await update.run(match.id, status);
      setMessage({ tone: "ok", text: status === "COMPLETED_SIMULATION" ? "Simulation completed. No stock was transferred." : status === "DECLINED" ? "Match declined in the simulation." : "Simulated review status saved in this browser." });
    } catch (e) { setMessage({ tone: "error", text: e instanceof Error ? e.message : String(e) }); }
    finally { setBusy(false); }
  };
  const stepIndex = match ? MATCH_STEPS.findIndex((s) => s.status === match.status) : -1;
  return { matches, match, advance, busy, message, stepIndex, declined: match?.status === "DECLINED" };
}

/* ---------- Settings ---------- */

export function useSettingsData() {
  const { facility } = useFacility();
  const profile = useServiceQuery("workspace.getProfile", []);
  const locations = useServiceQuery("inventory.listLocations", facility?.id ? [facility.id] : null);
  const actions = {
    createWorkspace: useServiceAction("workspace.create"),
    exportData: useServiceAction("dataManagement.exportJson"),
    importData: useServiceAction("dataManagement.importJson"),
    resetData: useServiceAction("dataManagement.resetDemo"),
    createLocation: useServiceAction("inventory.createLocation"),
  };
  return { profile, locations, ...actions };
}

/* ---------- Search ---------- */

export function useSearch(q: string) {
  const { facilityId } = useFacility();
  const stock = useServiceQuery("inventory.listStock", facilityId ? [facilityId] : null);
  const term = q.trim().toLowerCase();
  const products = (ok(stock) ?? []).filter((r) => !term || `${r.name} ${r.localCode} ${r.category}`.toLowerCase().includes(term));
  return { stock, products, term };
}
