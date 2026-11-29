"use client";

/**
 * Browser-local demo services. This is deliberately an adapter behind the same contract the
 * future FastAPI client will implement. It is not a server, authentication system or tenant
 * security boundary. Persistent records live in IndexedDB; the seeded challenge scenario remains
 * read-only baseline data and new transactions are appended as ledger events.
 */
import type {
  AttentionItem, BatchStock, DemoClock, EquipmentAsset, EquipmentAssetInput, EquipmentEvent, FacilitySummary,
  LocalDataExport, LocalWorkspaceProfile, LocationFlows, LocationSummary, MovementPreview,
  MovementQuery, MovementRow, NewProductInput, ProductDetail, ProductStockRow, RecordCommand, StockHistory,
  RunwayForecast, ServiceRegistry, SimulatedMatchStatus, SimulatedResourceMatch, StockQuery, StockState, WorkspaceSetup,
} from "./contract";
import { FACILITY, TODAY_ISO } from "./preview/scenario";
import { previewRegistry } from "./preview/preview-services";

const DEFAULT_DB_NAME = "medistock-local-demo";
const DB_VERSION = 1;
const STORE = "snapshots";
const STATE_KEY = "current";
const CHANGE_EVENT = "medistock:changed";

interface LocalProduct extends NewProductInput {
  id: string;
  facilityId: string;
  createdAt: string;
}

interface LocalState {
  schemaVersion: 1;
  profile: LocalWorkspaceProfile | null;
  facilities: FacilitySummary[];
  locations: LocationSummary[];
  products: LocalProduct[];
  movements: MovementRow[];
  equipment: EquipmentAsset[];
  equipmentEvents: EquipmentEvent[];
  networkMatchStatus: SimulatedMatchStatus;
}

const EMPTY: LocalState = {
  schemaVersion: 1, profile: null, facilities: [], locations: [], products: [],
  movements: [], equipment: [], equipmentEvents: [], networkMatchStatus: "PROPOSED",
};
function clone<T>(value: T): T {
  return structuredClone(value);
}

function id(prefix: string) {
  const random = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${random}`;
}

function notifyChanged() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CHANGE_EVENT));
}

/**
 * One local store per IndexedDB database. The baseline app uses DEFAULT_DB_NAME; design studies
 * create their own store so each theme runs an isolated demo session from the same seed.
 */
function createStore(dbName: string) {
  let memoryState: LocalState = structuredClone(EMPTY);
  let dbPromise: Promise<IDBDatabase> | null = null;

  function openDatabase(): Promise<IDBDatabase> {
    if (typeof window === "undefined" || !("indexedDB" in window)) return Promise.reject(new Error("IndexedDB is unavailable"));
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const request = window.indexedDB.open(dbName, DB_VERSION);
        request.onupgradeneeded = () => {
          if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error("Could not open local storage"));
        request.onblocked = () => reject(new Error("Local storage upgrade is blocked by another open medistock tab"));
      });
    }
    return dbPromise;
  }

  async function readState(): Promise<LocalState> {
    try {
      const db = await openDatabase();
      const value = await new Promise<LocalState | undefined>((resolve, reject) => {
        const request = db.transaction(STORE, "readonly").objectStore(STORE).get(STATE_KEY);
        request.onsuccess = () => resolve(request.result as LocalState | undefined);
        request.onerror = () => reject(request.error);
      });
      if (value?.schemaVersion !== 1) return clone(EMPTY);
      // Shape migration: keep existing browser demo records when optional local modules are added.
      return { ...clone(EMPTY), ...value, networkMatchStatus: value.networkMatchStatus ?? "PROPOSED" };
    } catch {
      // In-memory fallback keeps the demo usable in restricted/private browser contexts.
      return clone(memoryState);
    }
  }

  async function writeState(state: LocalState) {
    memoryState = clone(state);
    try {
      const db = await openDatabase();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE, "readwrite");
        tx.objectStore(STORE).put(state, STATE_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error("Could not save local demo data"));
        tx.onabort = () => reject(tx.error ?? new Error("Local save was cancelled"));
      });
    } catch {
      if (typeof window !== "undefined" && "indexedDB" in window) {
        throw new Error("medistock could not save to this browser. Check that site storage is enabled, then try again.");
      }
    }
    notifyChanged();
  }
  return { readState, writeState };
}

function round1(value: number) { return Math.round(value * 10) / 10; }
function stateFor(quantity: number, reorderPoint: number, batches: BatchStock[] = []): StockState {
  const usable = batches.reduce((sum, batch) => sum + batch.usableQuantity, 0);
  if (batches.length && usable === 0 && batches.every((batch) => batch.state === "EXPIRED")) return "EXPIRED";
  if (quantity <= 0) return "STOCKOUT";
  if (batches.some((batch) => batch.state === "EXPIRING")) return "EXPIRING";
  if (quantity < reorderPoint) return "LOW";
  return "OK";
}

function localLocations(state: LocalState, facilityId: string) {
  return state.locations.filter((location) => location.facilityId === facilityId);
}

async function facilityExists(facilityId: string, state: LocalState) {
  if (facilityId === FACILITY.id || state.facilities.some((facility) => facility.id === facilityId)) return true;
  return false;
}

async function baseStock(facilityId: string, query?: StockQuery): Promise<ProductStockRow[]> {
  if (facilityId !== FACILITY.id) return [];
  return previewRegistry.inventory!.listStock!(facilityId, query);
}

async function baseDetail(facilityId: string, productId: string): Promise<ProductDetail | null> {
  if (facilityId !== FACILITY.id) return null;
  return previewRegistry.inventory!.getProductDetail!(facilityId, productId);
}

function applyLedger(detail: ProductDetail, movements: MovementRow[]): ProductDetail {
  const next = clone(detail);
  const byLocation = new Map(next.locations.map((location) => [location.locationId, location]));
  const batchMap = new Map(next.batches.map((batch) => [batch.batchId, batch]));
  let received = 0, issued = 0, consumed = 0;
  const ensureBatch = (row: MovementRow): BatchStock | null => {
    if (!row.batchId) return null;
    let batch = batchMap.get(row.batchId);
    if (!batch) {
      batch = {
        batchId: row.batchId, batchNumber: row.batchNumber ?? row.batchId, expiryDate: undefined,
        status: "ACTIVE", state: "OK", usableQuantity: 0, onHandQuantity: 0, byLocation: [],
      };
      batchMap.set(row.batchId, batch);
    }
    return batch;
  };
  const adjust = (row: MovementRow, delta: number) => {
    let location = byLocation.get(row.locationId);
    if (!location) {
      location = { locationId: row.locationId, locationName: row.locationName, locationType: "OTHER", usableQuantity: 0, batchCount: 0 };
      next.locations.push(location);
      byLocation.set(row.locationId, location);
    }
    location.usableQuantity = round1(Math.max(0, location.usableQuantity + delta));
    if (row.batchId) {
      const batch = ensureBatch(row);
      if (batch) {
        let batchLocation = batch.byLocation.find((item) => item.locationId === row.locationId);
        if (!batchLocation) {
          batchLocation = { locationId: row.locationId, locationName: row.locationName, usableQuantity: 0 };
          batch.byLocation.push(batchLocation);
        }
        batchLocation.usableQuantity = round1(Math.max(0, batchLocation.usableQuantity + delta));
        const physicalQuantity = round1(batch.byLocation.reduce((sum, item) => sum + item.usableQuantity, 0));
        batch.onHandQuantity = physicalQuantity;
        if (row.batchExpiryDate) batch.expiryDate = row.batchExpiryDate;
        const expired = !!batch.expiryDate && batch.expiryDate < TODAY_ISO;
        const expiring = !!batch.expiryDate && batch.expiryDate >= TODAY_ISO && Date.parse(`${batch.expiryDate}T00:00:00Z`) - Date.parse(`${TODAY_ISO}T00:00:00Z`) <= 30 * 86_400_000;
        batch.state = expired ? "EXPIRED" : physicalQuantity <= 0 ? "STOCKOUT" : expiring ? "EXPIRING" : "OK";
        batch.status = expired ? "EXPIRED" : "ACTIVE";
        batch.usableQuantity = expired ? 0 : physicalQuantity;
      }
    }
  };

  for (const row of movements) {
    if (row.type === "RECEIPT") { adjust(row, row.quantity); received += row.quantity; }
    if (row.type === "INTERNAL_TRANSFER_OUT") { adjust(row, -row.quantity); issued += row.quantity; }
    if (row.type === "RETURN_FROM_DEPARTMENT") adjust(row, -row.quantity);
    if (row.type === "INTERNAL_TRANSFER_IN") adjust(row, row.quantity);
    if (row.type === "CONSUMPTION" || row.type === "PHARMACY_SALE") { adjust(row, -row.quantity); consumed += row.quantity; }
    if (row.type === "RETURN_TO_STORE") { adjust(row, row.quantity); }
    if (row.type === "WASTAGE" || row.type === "EXPIRY" || row.type === "ADJUSTMENT_OUT") adjust(row, -row.quantity);
    if (row.type === "ADJUSTMENT_IN") adjust(row, row.quantity);
  }
  next.batches = [...batchMap.values()].sort((a, b) => (a.expiryDate ?? "9999").localeCompare(b.expiryDate ?? "9999"));
  if (next.product.requiresBatch) {
    next.locations.forEach((location) => {
      location.usableQuantity = round1(next.batches
        .filter((batch) => batch.status === "ACTIVE" && batch.state !== "EXPIRED")
        .reduce((sum, batch) => sum + (batch.byLocation.find((item) => item.locationId === location.locationId)?.usableQuantity ?? 0), 0));
    });
    next.usableQuantity = round1(next.locations.reduce((sum, location) => sum + location.usableQuantity, 0));
    next.onHandQuantity = round1(next.batches.reduce((sum, batch) => sum + batch.onHandQuantity, 0));
  } else {
    next.usableQuantity = round1(next.locations.reduce((sum, location) => sum + location.usableQuantity, 0));
    next.onHandQuantity = next.usableQuantity;
  }
  next.state = stateFor(next.usableQuantity, next.product.reorderPoint ?? 0, next.batches);
  next.flow = {
    ...next.flow,
    received: next.flow.received + received,
    issued: next.flow.issued + issued,
    consumed: next.flow.consumed + consumed,
  };
  next.locations.forEach((location) => {
    location.batchCount = next.batches.filter((batch) => batch.status === "ACTIVE" && batch.state !== "EXPIRED" && batch.byLocation.some((item) => item.locationId === location.locationId && item.usableQuantity > 0)).length;
  });
  return next;
}

async function detailFor(facilityId: string, productId: string, state: LocalState): Promise<ProductDetail | null> {
  const base = await baseDetail(facilityId, productId);
  const custom = state.products.find((product) => product.facilityId === facilityId && product.id === productId);
  let detail = base;
  if (!detail && custom) {
    const locations = localLocations(state, facilityId);
    detail = {
      product: {
        id: custom.id, name: custom.name, localCode: custom.localCode, category: custom.category,
        productType: custom.productType, unitOfMeasure: custom.unitOfMeasure,
        requiresBatch: custom.requiresBatch, requiresExpiry: custom.requiresExpiry, reorderPoint: custom.reorderPoint,
      },
      usableQuantity: 0, onHandQuantity: 0, state: "STOCKOUT",
      locations: locations.map((location) => ({ locationId: location.id, locationName: location.name, locationType: location.type, usableQuantity: 0, batchCount: 0 })),
      batches: [], flow: { windowDays: 28, received: 0, issued: 0, consumed: 0 }, runway: null,
    };
  }
  if (!detail) return null;
  return applyLedger(detail, state.movements.filter((movement) => movement.productId === productId && movement.id.startsWith("local:") && (facilityId === FACILITY.id || movement.locationId)));
}

async function stockFor(facilityId: string, query: StockQuery | undefined, state: LocalState): Promise<ProductStockRow[]> {
  const base = await baseStock(facilityId, undefined);
  const customRows = state.products.filter((product) => product.facilityId === facilityId).map((product) => ({
    productId: product.id, name: product.name, localCode: product.localCode, category: product.category,
    productType: product.productType, unitOfMeasure: product.unitOfMeasure,
    usableQuantity: 0, onHandQuantity: 0, reorderPoint: product.reorderPoint,
    daysOfCover: null, nextExpiry: null, locationCount: 0, state: "STOCKOUT" as StockState,
  }));
  const all = [...base, ...customRows];
  const adjusted: ProductStockRow[] = [];
  for (const row of all) {
    const detail = await detailFor(facilityId, row.productId, state);
    const quantity = detail?.usableQuantity ?? 0;
    const usage = state.movements.filter((movement) => movement.productId === row.productId && movement.type === "CONSUMPTION").reduce((sum, movement) => sum + movement.quantity, 0);
    const baseRate = row.daysOfCover && row.usableQuantity > 0 ? row.usableQuantity / row.daysOfCover : 0;
    const rate = baseRate + usage / 28;
    const nextRow: ProductStockRow = {
      ...row,
      usableQuantity: quantity,
      onHandQuantity: quantity,
      daysOfCover: rate > 0 ? round1(quantity / rate) : null,
      locationCount: detail?.locations.filter((location) => location.usableQuantity > 0).length ?? 0,
      state: stateFor(quantity, row.reorderPoint ?? 0, detail?.batches ?? []),
      nextExpiry: detail?.batches.find((batch) => batch.usableQuantity > 0 && batch.expiryDate)?.expiryDate
        ? { batchId: detail.batches.find((batch) => batch.usableQuantity > 0 && batch.expiryDate)!.batchId, batchNumber: detail.batches.find((batch) => batch.usableQuantity > 0 && batch.expiryDate)!.batchNumber, expiryDate: detail.batches.find((batch) => batch.usableQuantity > 0 && batch.expiryDate)!.expiryDate! }
        : null,
    };
    adjusted.push(nextRow);
  }
  const search = query?.search?.trim().toLowerCase();
  return adjusted.filter((row) =>
    (!search || `${row.name} ${row.localCode} ${row.category}`.toLowerCase().includes(search)) &&
    (!query?.states?.length || query.states.includes(row.state)),
  );
}

async function getLocations(facilityId: string, state: LocalState): Promise<LocationSummary[]> {
  const base = facilityId === FACILITY.id ? await previewRegistry.inventory!.listLocations!(facilityId) : [];
  return [...base, ...localLocations(state, facilityId)];
}

function historyWithLocalMovements(base: StockHistory, movements: MovementRow[]): StockHistory {
  const local = movements.filter((row) => row.id.startsWith("local:")).sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
  const dates = [...new Set([...base.days.map((day) => day.date), ...local.map((row) => row.occurredAt.slice(0, 10)), TODAY_ISO])].sort();
  const baseDays = [...base.days].sort((a, b) => a.date.localeCompare(b.date));
  const deltaFor = (row: MovementRow) => {
    if (["RECEIPT", "INTERNAL_TRANSFER_IN", "RETURN_TO_STORE", "ADJUSTMENT_IN"].includes(row.type)) return row.quantity;
    if (["INTERNAL_TRANSFER_OUT", "RETURN_FROM_DEPARTMENT", "CONSUMPTION", "PHARMACY_SALE", "WASTAGE", "EXPIRY", "ADJUSTMENT_OUT"].includes(row.type)) return -row.quantity;
    return 0;
  };
  const days = dates.map((date) => {
    const source = [...baseDays].reverse().find((day) => day.date <= date) ?? baseDays[0];
    const byLocation: Record<string, number> = { ...(source?.byLocation ?? {}) };
    let totalDelta = 0;
    for (const movement of local) {
      if (movement.occurredAt.slice(0, 10) > date) continue;
      const delta = deltaFor(movement);
      byLocation[movement.locationId] = round1((byLocation[movement.locationId] ?? 0) + delta);
      totalDelta += delta;
    }
    return { date, total: round1(Math.max(0, (source?.total ?? 0) + totalDelta)), byLocation: Object.fromEntries(Object.entries(byLocation).map(([key, value]) => [key, round1(Math.max(0, value))])) };
  });
  const receipts = local.filter((row) => row.type === "RECEIPT").map((row) => ({ date: row.occurredAt.slice(0, 10), quantity: row.quantity }));
  return { ...base, days, receipts: [...base.receipts, ...receipts] };
}

function previewCurrent(detail: ProductDetail, command: RecordCommand): MovementPreview {
  const quantity = command.quantity;
  const locations: MovementPreview["locations"] = [];
  const problems: MovementPreview["problems"] = [];
  const balance = (locationId: string, batchId?: string) => {
    if (batchId) {
      const batch = detail.batches.find((item) => item.batchId === batchId);
      if (!batch || batch.status !== "ACTIVE" || batch.state === "EXPIRED") return 0;
      return batch.byLocation.find((item) => item.locationId === locationId)?.usableQuantity ?? 0;
    }
    return detail.locations.find((location) => location.locationId === locationId)?.usableQuantity ?? 0;
  };
  const addLocation = (locationId: string, name: string, delta: number) => {
    const existing = locations.find((location) => location.locationId === locationId);
    if (existing) existing.usableAfter = round1(existing.usableAfter + delta);
    else {
      const before = detail.locations.find((location) => location.locationId === locationId)?.usableQuantity ?? 0;
      locations.push({ locationId, locationName: name, usableBefore: before, usableAfter: round1(before + delta) });
    }
  };
  let totalAfter = detail.usableQuantity;
  if (!Number.isFinite(quantity) || quantity <= 0) problems.push({ field: "quantity", message: "Enter a quantity greater than zero." });
  if (detail.product.requiresBatch && command.kind !== "RECEIPT" && !("batchId" in command && command.batchId)) problems.push({ field: "batchId", message: "Choose a batch for this batch-tracked product." });
  if (command.kind === "RECEIPT" && detail.product.requiresBatch && !command.batchNumber?.trim()) problems.push({ field: "batchNumber", message: "Enter the received batch or lot number." });
  if (command.kind === "RECEIPT" && detail.product.requiresExpiry && !command.expiryDate) problems.push({ field: "expiryDate", message: "Enter an expiry date for this batch-tracked product." });
  if (command.kind === "RECEIPT" && command.expiryDate && command.expiryDate < command.occurredAt) problems.push({ field: "expiryDate", message: "Expiry date cannot be earlier than the receipt date." });
  if (["RETURN", "WASTE", "ADJUSTMENT"].includes(command.kind) && "reason" in command && !command.reason.trim()) problems.push({ field: "reason", message: "Enter a reason for this movement." });

  if (command.kind === "RECEIPT") {
    const location = detail.locations.find((item) => item.locationId === command.locationId);
    if (!location || location.locationType === "WARD" || location.locationType === "DEPARTMENT") problems.push({ field: "locationId", message: "Choose a store, pharmacy or laboratory receiving location." });
    addLocation(command.locationId, location?.locationName ?? command.locationId, quantity);
    totalAfter += quantity;
  } else if (command.kind === "ISSUE" || command.kind === "RETURN") {
    const sourceId = command.sourceLocationId;
    const destinationId = command.destinationLocationId;
    const source = detail.locations.find((item) => item.locationId === sourceId);
    const destination = detail.locations.find((item) => item.locationId === destinationId);
    if (!source || !destination || sourceId === destinationId) problems.push({ field: "locationId", message: "Choose two different valid locations." });
    if (command.kind === "RETURN" && source?.locationType === "CENTRAL_STORE") problems.push({ field: "sourceLocationId", message: "Choose a department or pharmacy location to return stock from." });
    if (command.kind === "RETURN" && destination?.locationType !== "CENTRAL_STORE") problems.push({ field: "destinationLocationId", message: "Returned stock must go to a Central Store." });
    if (command.kind === "ISSUE" && destination?.locationType === "CENTRAL_STORE") problems.push({ field: "destinationLocationId", message: "Choose a department, ward, pharmacy or laboratory as the destination." });
    const available = balance(sourceId, command.batchId);
    if (quantity > available) problems.push({ field: "quantity", message: `Only ${available} ${detail.product.unitOfMeasure} usable at ${source?.locationName ?? sourceId}.` });
    addLocation(sourceId, source?.locationName ?? sourceId, -quantity);
    addLocation(destinationId, destination?.locationName ?? destinationId, quantity);
  } else {
    const location = detail.locations.find((item) => item.locationId === command.locationId);
    if (!location) problems.push({ field: "locationId", message: "Choose a valid location." });
    const direction = command.kind === "ADJUSTMENT" ? command.direction : "OUT";
    const available = balance(command.locationId, "batchId" in command ? command.batchId : undefined);
    if (direction === "OUT" && quantity > available) problems.push({ field: "quantity", message: `Only ${available} ${detail.product.unitOfMeasure} usable at ${location?.locationName ?? command.locationId}.` });
    const delta = direction === "IN" ? quantity : -quantity;
    addLocation(command.locationId, location?.locationName ?? command.locationId, delta);
    totalAfter += delta;
  }
  const beforeCover = detail.runway?.daysOfCover ?? null;
  const afterCover = beforeCover === null ? null : round1(Math.max(0, totalAfter) / Math.max(0.01, detail.runway!.averageDailyConsumption ?? 1));
  return {
    valid: problems.length === 0,
    problems,
    locations,
    impacts: [
      { label: "Facility usable stock", before: `${detail.usableQuantity} ${detail.product.unitOfMeasure}`, after: `${round1(Math.max(0, totalAfter))} ${detail.product.unitOfMeasure}` },
      { label: "Estimated cover", before: beforeCover === null ? "Not enough history" : `${beforeCover} days`, after: afterCover === null ? "Not enough history" : `${afterCover} days` },
    ],
    facilityUsableBefore: detail.usableQuantity,
    facilityUsableAfter: round1(Math.max(0, totalAfter)),
    runsOutOnBefore: detail.runway?.runsOutOn ?? null,
    runsOutOnAfter: afterCover !== null && afterCover < 21 ? new Date(Date.parse(`${TODAY_ISO}T00:00:00Z`) + afterCover * 86_400_000).toISOString().slice(0, 10) : null,
  };
}

function toMovementRows(command: RecordCommand, detail: ProductDetail, locations: LocationSummary[]): MovementRow[] {
  const locationName = (locationId: string) => locations.find((location) => location.id === locationId)?.name ?? locationId;
  const base = {
    transactionId: command.transactionId, occurredAt: command.occurredAt, productId: command.productId,
    productName: detail.product.name, quantity: command.quantity, unitOfMeasure: detail.product.unitOfMeasure,
    createdByLabel: "Local demo user",
  };
  if (command.kind === "RECEIPT") {
    const batchId = command.batchNumber?.trim() || undefined;
    return [{
      ...base, id: `local:${command.transactionId}:receipt`, type: "RECEIPT", locationId: command.locationId,
      locationName: locationName(command.locationId), batchId, batchNumber: batchId, batchExpiryDate: command.expiryDate,
      supplierName: command.supplierName, purchaseReference: command.purchaseReference, unitCost: command.unitCost,
    }];
  }
  if (command.kind === "ISSUE" || command.kind === "RETURN") {
    const batchId = command.batchId;
    const out: MovementRow = {
      ...base, id: `local:${command.transactionId}:out`,
      type: command.kind === "RETURN" ? "RETURN_FROM_DEPARTMENT" : "INTERNAL_TRANSFER_OUT",
      locationId: command.sourceLocationId, locationName: locationName(command.sourceLocationId),
      counterpartLocationName: locationName(command.destinationLocationId), batchId,
      batchNumber: detail.batches.find((batch) => batch.batchId === batchId)?.batchNumber,
      reason: command.kind === "RETURN" ? command.reason : undefined,
    };
    const incoming: MovementRow = command.kind === "RETURN"
      ? { ...base, id: `local:${command.transactionId}:return`, type: "RETURN_TO_STORE", locationId: command.destinationLocationId, locationName: locationName(command.destinationLocationId), counterpartLocationName: locationName(command.sourceLocationId), batchId, batchNumber: detail.batches.find((batch) => batch.batchId === batchId)?.batchNumber, reason: command.reason }
      : { ...base, id: `local:${command.transactionId}:in`, type: "INTERNAL_TRANSFER_IN", locationId: command.destinationLocationId, locationName: locationName(command.destinationLocationId), counterpartLocationName: locationName(command.sourceLocationId), batchId, batchNumber: detail.batches.find((batch) => batch.batchId === batchId)?.batchNumber };
    return [out, incoming];
  }
  if (command.kind === "WASTE") {
    return [{ ...base, id: `local:${command.transactionId}:waste`, type: "WASTAGE", locationId: command.locationId, locationName: locationName(command.locationId), batchId: command.batchId, batchNumber: detail.batches.find((batch) => batch.batchId === command.batchId)?.batchNumber, reason: command.reason }];
  }
  if (command.kind === "ADJUSTMENT") {
    return [{ ...base, id: `local:${command.transactionId}:adjust`, type: command.direction === "IN" ? "ADJUSTMENT_IN" : "ADJUSTMENT_OUT", locationId: command.locationId, locationName: locationName(command.locationId), batchId: command.batchId, batchNumber: detail.batches.find((batch) => batch.batchId === command.batchId)?.batchNumber, reason: command.reason }];
  }
  return [{
    ...base, id: `local:${command.transactionId}:consume`, type: "CONSUMPTION", locationId: command.locationId,
    locationName: locationName(command.locationId), batchId: command.batchId,
    batchNumber: detail.batches.find((batch) => batch.batchId === command.batchId)?.batchNumber,
  }];
}

const NETWORK_MATCH_ID = "northgate-gloves-surplus-001";
const NETWORK_MATCH: Omit<SimulatedResourceMatch, "status" | "updatedAt"> = {
  id: NETWORK_MATCH_ID,
  productName: "Nitrile examination gloves, medium",
  productCode: "PPE-GLV-M",
  unitOfMeasure: "boxes",
  quantity: 24,
  senderFacility: "Northgate Community Hospital",
  receiverFacility: "Lakeside Primary Care Clinic",
  senderUsableQuantity: 86,
  senderSurplusQuantity: 32,
  receiverRequestedQuantity: 24,
  batchNumber: "GLV-DEMO-2401",
  rationale: "The sender's synthetic scenario shows 32 boxes above its locally modelled reserve, while the receiving facility has a 24-box request for the same catalogue code and unit.",
  limitations: [
    "Both facilities and all quantities are fictional demo records.",
    "The product code and unit are shown as a match; a production exchange must verify product identity, batch, expiry, storage and transport eligibility.",
    "Neither facility has connected to medistock. This workflow does not dispatch or transfer stock.",
  ],
};

/** Builds the browser-local registry over its own IndexedDB database. */
export function createLocalDemoRegistry(dbName: string = DEFAULT_DB_NAME): ServiceRegistry {
  const { readState, writeState } = createStore(dbName);
  const localRegistry: ServiceRegistry = {
  facilities: {
    listFacilities: async () => {
      const state = await readState();
      return [{ ...FACILITY }, ...state.facilities];
    },
    getDemoClock: async () => ({ demoToday: TODAY_ISO, pinned: true } satisfies DemoClock),
  },
  workspace: {
    getProfile: async () => (await readState()).profile,
    create: async (input: WorkspaceSetup) => {
      const state = await readState();
      if (!input.displayName.trim() || !input.facilityName.trim()) throw new Error("Enter your name and facility name.");
      const facility: FacilitySummary = { id: id("facility"), name: input.facilityName.trim(), type: input.facilityType, isDemo: true };
      const profile: LocalWorkspaceProfile = { id: id("profile"), displayName: input.displayName.trim(), role: input.role.trim() || "Facility administrator", createdAt: new Date().toISOString(), facilityId: facility.id };
      state.facilities.push(facility);
      state.profile = profile;
      state.locations.push({ id: id("location"), facilityId: facility.id, name: "Central Store", type: "CENTRAL_STORE" });
      await writeState(state);
      return { profile, facility };
    },
  },
  inventory: {
    listStock: async (facilityId, query) => {
      const state = await readState();
      let rows = await stockFor(facilityId, query, state);
      if (query?.locationId) {
        const locationId = query.locationId;
        const filtered: ProductStockRow[] = [];
        for (const row of rows) {
          const detail = await detailFor(facilityId, row.productId, state);
          if (detail?.locations.some((location) => location.locationId === locationId && location.usableQuantity > 0)) {
            filtered.push({ ...row, usableQuantity: detail.locations.find((location) => location.locationId === locationId)!.usableQuantity });
          }
        }
        rows = filtered;
      }
      return rows;
    },
    createLocation: async (facilityId, name, type) => {
      const state = await readState();
      if (!(await facilityExists(facilityId, state))) throw new Error("Choose an available facility.");
      const trimmedName = name.trim();
      if (!trimmedName) throw new Error("Enter a location name.");
      const existing = await getLocations(facilityId, state);
      if (existing.some((location) => location.name.toLowerCase() === trimmedName.toLowerCase())) {
        throw new Error("A location with that name already exists in this facility.");
      }
      if (type === "CENTRAL_STORE" && existing.some((location) => location.type === "CENTRAL_STORE")) {
        throw new Error("This facility already has a Central Store.");
      }
      const location: LocationSummary = { id: id("location"), facilityId, name: trimmedName, type };
      state.locations.push(location);
      await writeState(state);
      return location;
    },
    createProduct: async (facilityId, input) => {
      const state = await readState();
      if (!(await facilityExists(facilityId, state))) throw new Error("Choose an available facility.");
      if (!input.name.trim() || !input.localCode.trim() || !input.category.trim() || !input.unitOfMeasure.trim()) throw new Error("Complete the product name, code, category and unit.");
      if (!Number.isFinite(input.reorderPoint) || input.reorderPoint < 0) throw new Error("Reorder point must be zero or greater.");
      const duplicate = [...(await baseStock(facilityId)), ...state.products.filter((product) => product.facilityId === facilityId)].some((product) => product.localCode.toLowerCase() === input.localCode.trim().toLowerCase());
      if (duplicate) throw new Error("That product code already exists in this facility.");
      const product: LocalProduct = { ...input, id: id("custom"), facilityId, name: input.name.trim(), localCode: input.localCode.trim(), category: input.category.trim(), unitOfMeasure: input.unitOfMeasure.trim(), createdAt: new Date().toISOString() };
      state.products.push(product);
      await writeState(state);
      return {
        productId: product.id, name: product.name, localCode: product.localCode, category: product.category,
        productType: product.productType, unitOfMeasure: product.unitOfMeasure, usableQuantity: 0, onHandQuantity: 0,
        reorderPoint: product.reorderPoint, daysOfCover: null, nextExpiry: null, locationCount: 0, state: "STOCKOUT",
      };
    },
    getProductDetail: async (facilityId, productId) => detailFor(facilityId, productId, await readState()),
    listLocations: async (facilityId) => getLocations(facilityId, await readState()),
    listMovements: async (facilityId, query?: MovementQuery) => {
      const state = await readState();
      const base = facilityId === FACILITY.id ? await previewRegistry.inventory!.listMovements!(facilityId, query) : [];
      const extra = state.movements.filter((movement) => {
        if (!movement.id.startsWith("local:")) return false;
        const productFacility = state.products.find((product) => product.id === movement.productId)?.facilityId;
        return productFacility ? productFacility === facilityId : facilityId === FACILITY.id;
      });
      const rows = [...base, ...extra].filter((row) =>
        (!query?.productId || row.productId === query.productId) &&
        (!query?.batchId || row.batchId === query.batchId) &&
        (!query?.locationId || row.locationId === query.locationId) &&
        (!query?.types?.length || query.types.includes(row.type)),
      );
      return rows.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)).slice(0, query?.limit ?? 50);
    },
    listServiceCategories: async (facilityId) => facilityId === FACILITY.id ? previewRegistry.inventory!.listServiceCategories!(facilityId) : [],
    getStockHistory: async (facilityId, productId, days) => {
      const state = await readState();
      const detail = await detailFor(facilityId, productId, state);
      if (!detail) return { unitOfMeasure: "", days: [], receipts: [] };
      const base = facilityId === FACILITY.id
        ? await previewRegistry.inventory!.getStockHistory!(facilityId, productId, days)
        : { unitOfMeasure: detail.product.unitOfMeasure, days: [], receipts: [] };
      const local = state.movements.filter((row) => row.productId === productId && row.id.startsWith("local:"));
      return historyWithLocalMovements(base, local);
    },
    getUsageTrend: async (facilityId, productId, weeks) => {
      const state = await readState();
      const base = facilityId === FACILITY.id ? await previewRegistry.inventory!.getUsageTrend!(facilityId, productId, weeks) : { weeks: [] };
      const recent = state.movements.filter((movement) => movement.id.startsWith("local:") && movement.productId === productId && ["CONSUMPTION", "PHARMACY_SALE"].includes(movement.type));
      if (!recent.length) return base;
      const result = clone(base);
      const buckets = result.weeks;
      const latest = buckets[buckets.length - 1];
      if (latest) {
        for (const row of recent) {
          latest.used += row.quantity;
          latest.byLocation[row.locationName] = (latest.byLocation[row.locationName] ?? 0) + row.quantity;
        }
      } else {
        result.weeks.push({ label: "Recorded locally", used: recent.reduce((sum, row) => sum + row.quantity, 0), byLocation: Object.fromEntries(recent.map((row) => [row.locationName, row.quantity])) });
      }
      return result;
    },
    getLocationFlows: async (facilityId, productId, windowDays): Promise<LocationFlows> => {
      const state = await readState();
      const detail = await detailFor(facilityId, productId, state);
      if (!detail) throw new Error("Product not found in this facility.");
      const base = facilityId === FACILITY.id ? await previewRegistry.inventory!.getLocationFlows!(facilityId, productId, windowDays) : null;
      const movementRows = state.movements.filter((row) => row.id.startsWith("local:") && row.productId === productId);
      return {
        windowDays, unitOfMeasure: detail.product.unitOfMeasure, facilityUsable: detail.usableQuantity,
        receivedIntoStore: (base?.receivedIntoStore ?? 0) + movementRows.filter((row) => row.type === "RECEIPT").reduce((sum, row) => sum + row.quantity, 0),
        nextDelivery: base?.nextDelivery ?? null,
        locations: detail.locations.map((location) => {
          const source = base?.locations.find((item) => item.locationId === location.locationId);
          const movedIn = movementRows.filter((row) => row.locationId === location.locationId && (row.type === "INTERNAL_TRANSFER_IN" || row.type === "RETURN_TO_STORE")).reduce((sum, row) => sum + row.quantity, 0);
          const used = movementRows.filter((row) => row.locationId === location.locationId && ["CONSUMPTION", "PHARMACY_SALE"].includes(row.type)).reduce((sum, row) => sum + row.quantity, 0);
          return {
            locationId: location.locationId, locationName: location.locationName, shortName: source?.shortName ?? location.locationName,
            locationType: location.locationType, usable: location.usableQuantity, movedIn: (source?.movedIn ?? 0) + movedIn,
            used: (source?.used ?? 0) + used,
            dailyUse: (source?.dailyUse ?? 0) + (used / Math.max(1, windowDays)),
            state: location.usableQuantity <= 0 ? "STOCKOUT" : location.usableQuantity < (detail.product.reorderPoint ?? 0) ? "LOW" : "OK",
          };
        }),
      };
    },
  },
  overview: {
    getOverview: async (facilityId) => {
      const state = await readState();
      if (facilityId === FACILITY.id) {
        const base = await previewRegistry.overview!.getOverview!(facilityId);
        const rows = await stockFor(facilityId, undefined, state);
        const movements = state.movements.filter((row) => row.id.startsWith("local:") && row.type === "CONSUMPTION");
        return {
          ...base,
          lowStockProductCount: rows.filter((row) => row.state === "LOW" || row.state === "STOCKOUT").length,
          expiringBatchCount: rows.filter((row) => row.state === "EXPIRING" || row.state === "EXPIRED").length,
          consumptionEventCount: base.consumptionEventCount + movements.length,
        };
      }
      const rows = await stockFor(facilityId, undefined, state);
      return { facilityId, asOf: TODAY_ISO, lowStockProductCount: rows.filter((row) => row.state === "LOW" || row.state === "STOCKOUT").length, expiringBatchCount: rows.filter((row) => row.state === "EXPIRING" || row.state === "EXPIRED").length, consumptionEventCount: state.movements.filter((row) => row.id.startsWith("local:") && row.type === "CONSUMPTION").length, consumptionWindowDays: 28, usableStockValue: null };
    },
    listAttention: async (facilityId) => {
      const state = await readState();
      const rows = await stockFor(facilityId, undefined, state);
      const items: AttentionItem[] = [];
      for (const row of rows) {
        if (row.state === "LOW" || row.state === "STOCKOUT") items.push({ id: `local-risk:${row.productId}`, kind: "STOCKOUT_RISK" as const, state: row.state, productId: row.productId, title: `${row.name} needs a stock review`, detail: `${row.usableQuantity} ${row.unitOfMeasure} usable against a reorder point of ${row.reorderPoint ?? 0}.` });
        if (row.state === "EXPIRING" || row.state === "EXPIRED") items.push({ id: `local-expiry:${row.productId}`, kind: "EXPIRY_RISK" as const, state: row.state, productId: row.productId, title: `${row.name} has expiry exposure`, detail: row.nextExpiry ? `Next expiry: ${row.nextExpiry.expiryDate}, batch ${row.nextExpiry.batchNumber ?? row.nextExpiry.batchId}.` : "Review batch expiry dates." });
      }
      return items;
    },
    listRunways: async (facilityId, horizon) => {
      const state = await readState();
      const rows = await stockFor(facilityId, undefined, state);
      const forecasts: RunwayForecast[] = [];
      for (const row of rows) {
        const detail = await detailFor(facilityId, row.productId, state);
        const base = facilityId === FACILITY.id ? (await previewRegistry.overview!.listRunways!(facilityId, horizon)).find((item) => item.productId === row.productId) : null;
        const consumption = state.movements.filter((movement) => movement.id.startsWith("local:") && movement.productId === row.productId && movement.type === "CONSUMPTION").reduce((sum, movement) => sum + movement.quantity, 0);
        const daily = base?.averageDailyConsumption ?? (consumption > 0 ? consumption / 28 : null);
        const average = daily && consumption ? round1(daily + consumption / 28) : daily;
        const days = average ? round1(row.usableQuantity / average) : null;
        const projection = Array.from({ length: horizon + 1 }, (_, day) => ({ day, usable: round1(Math.max(0, row.usableQuantity - (average ?? 0) * day)) }));
        forecasts.push({
          productId: row.productId, productName: row.name, unitOfMeasure: row.unitOfMeasure,
          usableQuantity: row.usableQuantity, averageDailyConsumption: average, basisDays: base?.basisDays ?? 28,
          daysOfCover: days, runsOutOn: days !== null && days <= horizon ? new Date(Date.parse(`${TODAY_ISO}T00:00:00Z`) + Math.ceil(days) * 86_400_000).toISOString().slice(0, 10) : null,
          nextDelivery: base?.nextDelivery ?? null, state: row.state, projection,
          expiring: detail?.batches.find((batch) => batch.state === "EXPIRING" && batch.usableQuantity > 0)
            ? { batchId: detail.batches.find((batch) => batch.state === "EXPIRING" && batch.usableQuantity > 0)!.batchId, batchNumber: detail.batches.find((batch) => batch.state === "EXPIRING" && batch.usableQuantity > 0)!.batchNumber ?? "", date: detail.batches.find((batch) => batch.state === "EXPIRING" && batch.usableQuantity > 0)!.expiryDate ?? "", quantityAtRisk: detail.batches.find((batch) => batch.state === "EXPIRING" && batch.usableQuantity > 0)!.usableQuantity }
            : base?.expiring ?? null,
        });
      }
      return forecasts;
    },
    listSuggestedActions: async (facilityId, productId) => {
      if (facilityId === FACILITY.id) return previewRegistry.overview!.listSuggestedActions!(facilityId, productId);
      return [];
    },
  },
  movements: {
    previewMovement: async (command) => {
      const state = await readState();
      const detail = await detailFor(command.facilityId, command.productId, state);
      if (!detail) return { valid: false, problems: [{ field: "productId", message: "Choose a product from this facility." }], locations: [], impacts: [], facilityUsableBefore: 0, facilityUsableAfter: 0, runsOutOnBefore: null, runsOutOnAfter: null };
      return previewCurrent(detail, command);
    },
    recordMovement: async (command) => {
      const state = await readState();
      if (state.movements.some((movement) => movement.transactionId === command.transactionId)) throw new Error("This movement was already saved. Refresh the screen before trying again.");
      const detail = await detailFor(command.facilityId, command.productId, state);
      if (!detail) throw new Error("Choose a valid product.");
      const preview = previewCurrent(detail, command);
      if (!preview.valid) throw new Error(preview.problems.map((problem) => problem.message).join(" "));
      const locations = await getLocations(command.facilityId, state);
      state.movements.push(...toMovementRows(command, detail, locations));
      await writeState(state);
      return { transactionId: command.transactionId, movementIds: state.movements.filter((movement) => movement.transactionId === command.transactionId).map((movement) => movement.id) };
    },
  },
  equipment: {
    listAssets: async (facilityId) => (await readState()).equipment.filter((asset) => asset.facilityId === facilityId),
    listEvents: async (facilityId) => (await readState()).equipmentEvents.filter((event) => event.facilityId === facilityId).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)),
    createAsset: async (input: EquipmentAssetInput) => {
      const state = await readState();
      if (!(await facilityExists(input.facilityId, state))) throw new Error("Choose an available facility.");
      if (!input.assetTag.trim() || !input.name.trim() || !input.category.trim() || !input.locationId) throw new Error("Enter an asset tag, name, category and location.");
      if (state.equipment.some((asset) => asset.facilityId === input.facilityId && asset.assetTag.toLowerCase() === input.assetTag.trim().toLowerCase())) throw new Error("That asset tag already exists in this facility.");
      const asset: EquipmentAsset = { ...input, id: id("asset"), assetTag: input.assetTag.trim(), name: input.name.trim(), category: input.category.trim(), updatedAt: new Date().toISOString() };
      state.equipment.push(asset);
      state.equipmentEvents.push({ id: id("asset-event"), assetId: asset.id, facilityId: asset.facilityId, eventType: "REGISTERED", occurredAt: new Date().toISOString(), summary: `Registered ${asset.name} (${asset.assetTag}).` });
      await writeState(state);
      return asset;
    },
    updateAsset: async (assetId, patch, reason) => {
      const state = await readState();
      const index = state.equipment.findIndex((asset) => asset.id === assetId);
      if (index < 0) throw new Error("Equipment asset not found.");
      const current = state.equipment[index];
      const updated = { ...current, ...patch, updatedAt: new Date().toISOString() };
      state.equipment[index] = updated;
      const changed = Object.keys(patch).filter((key) => (current as unknown as Record<string, unknown>)[key] !== (updated as unknown as Record<string, unknown>)[key]);
      if (changed.length) state.equipmentEvents.push({ id: id("asset-event"), assetId, facilityId: current.facilityId, eventType: "STATUS_CHANGED", occurredAt: updated.updatedAt, summary: `Updated ${changed.join(", ")} for ${updated.assetTag}.`, reason });
      await writeState(state);
      return updated;
    },
    recordMaintenance: async (assetId, input) => {
      const state = await readState();
      const asset = state.equipment.find((item) => item.id === assetId);
      if (!asset) throw new Error("Equipment asset not found.");
      const event: EquipmentEvent = { id: id("asset-event"), assetId, facilityId: asset.facilityId, eventType: "MAINTENANCE", occurredAt: input.occurredAt, summary: input.summary.trim(), reason: input.cost === undefined ? undefined : `Recorded cost ${input.cost}.` };
      if (input.nextDueAt) asset.maintenanceDueAt = input.nextDueAt;
      asset.status = "AVAILABLE";
      asset.condition = asset.condition === "DAMAGED" ? "NEEDS_REPAIR" : asset.condition;
      asset.updatedAt = new Date().toISOString();
      state.equipmentEvents.push(event);
      await writeState(state);
      return event;
    },
  },
  network: {
    listMatches: async (facilityId) => {
      if (facilityId !== FACILITY.id) return [];
      const state = await readState();
      return [{ ...NETWORK_MATCH, status: state.networkMatchStatus, updatedAt: undefined }];
    },
    updateMatch: async (matchId, status) => {
      if (matchId !== NETWORK_MATCH_ID) throw new Error("Simulated resource match not found.");
      const state = await readState();
      const allowed: Record<SimulatedMatchStatus, SimulatedMatchStatus[]> = {
        PROPOSED: ["UNDER_REVIEW", "DECLINED"],
        UNDER_REVIEW: ["APPROVED", "DECLINED"],
        APPROVED: ["COMPLETED_SIMULATION"],
        DECLINED: [],
        COMPLETED_SIMULATION: [],
      };
      if (!allowed[state.networkMatchStatus].includes(status)) throw new Error(`The match cannot move from ${state.networkMatchStatus} to ${status}.`);
      state.networkMatchStatus = status;
      await writeState(state);
      return { ...NETWORK_MATCH, status, updatedAt: new Date().toISOString() };
    },
  },
  dataManagement: {
    exportJson: async (): Promise<LocalDataExport> => {
      const state = await readState();
      return { schemaVersion: 1, exportedAt: new Date().toISOString(), product: "MediStock", profile: state.profile, facilities: state.facilities, locations: state.locations, products: state.products, movements: state.movements, equipment: state.equipment, equipmentEvents: state.equipmentEvents, networkMatchStatus: state.networkMatchStatus };
    },
    importJson: async (raw: unknown) => {
      if (!raw || typeof raw !== "object") throw new Error("Choose a medistock JSON export.");
      const data = raw as Partial<LocalDataExport>;
      if (data.schemaVersion !== 1 || data.product !== "MediStock" || !Array.isArray(data.facilities) || !Array.isArray(data.locations) || !Array.isArray(data.products) || !Array.isArray(data.movements) || !Array.isArray(data.equipment) || !Array.isArray(data.equipmentEvents)) throw new Error("This file is not a supported medistock export (schema version 1).");
      const state: LocalState = { schemaVersion: 1, profile: data.profile ?? null, facilities: data.facilities, locations: data.locations, products: data.products, movements: data.movements, equipment: data.equipment, equipmentEvents: data.equipmentEvents, networkMatchStatus: data.networkMatchStatus ?? "PROPOSED" };
      await writeState(state);
    },
    resetDemo: async () => {
      await writeState(clone(EMPTY));
    },
  },
};

  return localRegistry;
}

export const localDemoRegistry: ServiceRegistry = createLocalDemoRegistry();
