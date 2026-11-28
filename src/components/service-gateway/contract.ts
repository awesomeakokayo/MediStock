/**
 * MediStock UI contract (Track B).
 *
 * This file is the interface side of the Track A / Track B contract: it states what each
 * screen asks the service layer for. Names follow PRD v1.2 Section 13 so Track A can
 * implement them directly in src/services, or replace these view types with the src/domain
 * types once those exist. Nothing here calculates stock. Balances, usable quantity, cover,
 * previews and saving are Track A responsibilities (PRD Sections 14 and 15).
 */

/* ---- Enumerations mirrored from PRD Section 13 ---- */

export type FacilityType = "HOSPITAL" | "CLINIC" | "PHARMACY" | "LABORATORY" | "PRIMARY_HEALTH_CENTRE";
export type ProductType = "MEDICINE" | "CONSUMABLE" | "LAB_SUPPLY";
export type BatchStatus = "ACTIVE" | "QUARANTINED" | "RECALLED" | "EXPIRED";
export type LocationType = "CENTRAL_STORE" | "PHARMACY" | "LAB" | "WARD" | "DEPARTMENT" | "OTHER";
export type StockMovementType =
  | "RECEIPT"
  | "INTERNAL_TRANSFER_OUT"
  | "INTERNAL_TRANSFER_IN"
  | "CONSUMPTION"
  | "PHARMACY_SALE"
  | "RETURN_TO_STORE"
  | "WASTAGE"
  | "EXPIRY"
  | "ADJUSTMENT_IN"
  | "ADJUSTMENT_OUT";

/** Product state as shown by the status badge (PRD 10.4). Derived by Track A, never by the UI. */
export type StockState = "STOCKOUT" | "EXPIRED" | "LOW" | "EXPIRING" | "MONITOR" | "OK";

/* ---- Read models ---- */

export interface FacilitySummary {
  id: string;
  name: string;
  type: FacilityType;
  isDemo: boolean;
}

export interface LocationSummary {
  id: string;
  facilityId: string;
  name: string;
  type: LocationType;
}

/** The app clock (PRD 16.4). All "today", expiry windows and look-ahead dates read this. */
export interface DemoClock {
  demoToday: string; // YYYY-MM-DD
  pinned: boolean;
}

export interface OverviewSnapshot {
  facilityId: string;
  asOf: string; // YYYY-MM-DD, from the demo clock
  lowStockProductCount: number;
  expiringBatchCount: number;
  consumptionEventCount: number; // recorded CONSUMPTION movements in the window
  consumptionWindowDays: number;
  usableStockValue?: { amount: number; currencyCode: string } | null; // only when costs exist
}

export interface AttentionItem {
  id: string;
  kind: "STOCKOUT_RISK" | "EXPIRY_RISK" | "CONSUMPTION_CHANGE" | "PENDING_REVIEW";
  state: StockState;
  productId: string;
  batchId?: string;
  locationId?: string;
  title: string;
  detail: string;
}

/** Days-of-cover forecast for one product (PRD 14.6 and 18). Planning estimate, labelled as such. */
export interface RunwayForecast {
  productId: string;
  productName: string;
  unitOfMeasure: string;
  usableQuantity: number;
  averageDailyConsumption: number | null; // null = insufficient data
  basisDays: number; // history window used for the average
  daysOfCover: number | null;
  runsOutOn: string | null; // YYYY-MM-DD, null when it lasts beyond the horizon
  nextDelivery: { reference: string; date: string; quantity: number } | null;
  state: StockState;
  /** End-of-day usable quantity for day 0..horizon (deliveries and expiry write-offs included). */
  projection: { day: number; usable: number }[];
  /** A batch that will expire unused within the horizon, if any. */
  expiring: { batchId: string; batchNumber: string; date: string; quantityAtRisk: number } | null;
}

/** A suggested stock movement that would change a forecast (Runway: "close the gap"). */
export interface SuggestedAction {
  id: string;
  kind: RecordKind;
  planned: boolean; // true for a planned receipt that only becomes a receipt on arrival
  title: string;
  summary: string;
  caveat: string;
  /** Pre-fills the Record drawer; previewMovement() works out the effect. */
  prefill: { productId: string; quantity: number; batchId?: string; locationId?: string; destinationId?: string; occurredAt?: string };
}

/** Daily stock since a start date, split by location (Runway evidence chart). */
export interface StockHistory {
  unitOfMeasure: string;
  reorderPoint?: number;
  days: { date: string; total: number; byLocation: Record<string, number> }[];
  receipts: { date: string; quantity: number }[];
}

export interface UsageTrend {
  weeks: { label: string; used: number; byLocation: Record<string, number> }[];
}

/** Per-location stock and flows for one product over a window (Floor plan). */
export interface LocationFlows {
  windowDays: number;
  unitOfMeasure: string;
  facilityUsable: number;
  receivedIntoStore: number;
  nextDelivery: { reference: string; date: string; quantity: number } | null;
  locations: {
    locationId: string;
    locationName: string;
    shortName: string;
    locationType: LocationType;
    usable: number;
    movedIn: number;
    used: number;
    dailyUse: number | null; // null for stores, which don't use stock
    state: StockState;
    note?: string; // e.g. "72 packs expire 12 Dec"
  }[];
}

export interface ProductStockRow {
  productId: string;
  name: string;
  localCode: string;
  category: string;
  productType: ProductType;
  unitOfMeasure: string;
  usableQuantity: number;
  onHandQuantity: number;
  reorderPoint?: number;
  daysOfCover: number | null;
  nextExpiry: { batchId: string; batchNumber?: string; expiryDate: string } | null;
  locationCount: number;
  state: StockState;
}

export interface BatchLocationStock {
  locationId: string;
  locationName: string;
  usableQuantity: number;
}

export interface BatchStock {
  batchId: string;
  batchNumber?: string;
  expiryDate?: string;
  status: BatchStatus;
  state: StockState;
  usableQuantity: number;
  onHandQuantity: number;
  byLocation: BatchLocationStock[];
}

export interface LocationStock {
  locationId: string;
  locationName: string;
  locationType: LocationType;
  usableQuantity: number;
  batchCount: number;
}

/** Received, issued and consumed kept as separate measures (PRD 7.6, 18). */
export interface FlowTotals {
  windowDays: number;
  received: number;
  issued: number;
  consumed: number;
}

export interface ProductDetail {
  product: {
    id: string;
    name: string;
    localCode: string;
    category: string;
    productType: ProductType;
    unitOfMeasure: string;
    requiresBatch: boolean;
    requiresExpiry: boolean;
    reorderPoint?: number;
  };
  usableQuantity: number;
  onHandQuantity: number;
  state: StockState;
  locations: LocationStock[];
  batches: BatchStock[]; // FEFO order: earliest usable expiry first (PRD 14.5)
  flow: FlowTotals;
  runway: RunwayForecast | null;
}

export interface MovementRow {
  id: string;
  transactionId: string;
  occurredAt: string;
  type: StockMovementType;
  productId: string;
  productName: string;
  batchId?: string;
  batchNumber?: string;
  locationId: string;
  locationName: string;
  counterpartLocationName?: string; // the other leg of a transfer
  quantity: number; // always positive; direction comes from type
  unitOfMeasure: string;
  batchExpiryDate?: string;
  supplierName?: string;
  purchaseReference?: string;
  unitCost?: number;
  createdByLabel?: string;
}

export interface MovementQuery {
  productId?: string;
  batchId?: string;
  locationId?: string;
  types?: StockMovementType[];
  limit?: number;
}

export interface StockQuery {
  search?: string;
  states?: StockState[];
  locationId?: string;
}

export interface ServiceCategoryOption {
  id: string;
  label: string;
}

/* ---- Local-first workspace and equipment ---- */

export interface LocalWorkspaceProfile {
  id: string;
  displayName: string;
  role: string;
  createdAt: string;
  facilityId: string;
}

export interface WorkspaceSetup {
  displayName: string;
  role: string;
  facilityName: string;
  facilityType: FacilityType;
}

export interface NewProductInput {
  name: string;
  localCode: string;
  category: string;
  productType: ProductType;
  unitOfMeasure: string;
  reorderPoint: number;
  requiresBatch: boolean;
  requiresExpiry: boolean;
}

export type EquipmentCondition = "GOOD" | "NEEDS_REPAIR" | "DAMAGED" | "OUT_OF_SERVICE";
export type EquipmentStatus = "AVAILABLE" | "IN_USE" | "MAINTENANCE" | "RETIRED";

export interface EquipmentAsset {
  id: string;
  facilityId: string;
  assetTag: string;
  name: string;
  category: string;
  serialNumber?: string;
  manufacturer?: string;
  model?: string;
  locationId: string;
  condition: EquipmentCondition;
  status: EquipmentStatus;
  acquiredAt: string;
  maintenanceDueAt?: string;
  notes?: string;
  updatedAt: string;
}

export interface EquipmentAssetInput {
  facilityId: string;
  assetTag: string;
  name: string;
  category: string;
  serialNumber?: string;
  manufacturer?: string;
  model?: string;
  locationId: string;
  condition: EquipmentCondition;
  status: EquipmentStatus;
  acquiredAt: string;
  maintenanceDueAt?: string;
  notes?: string;
}

export interface EquipmentEvent {
  id: string;
  assetId: string;
  facilityId: string;
  eventType: "REGISTERED" | "ASSIGNED" | "CONDITION_CHANGED" | "MAINTENANCE" | "STATUS_CHANGED";
  occurredAt: string;
  summary: string;
  reason?: string;
}

export type SimulatedMatchStatus = "PROPOSED" | "UNDER_REVIEW" | "APPROVED" | "DECLINED" | "COMPLETED_SIMULATION";

export interface SimulatedResourceMatch {
  id: string;
  productName: string;
  productCode: string;
  unitOfMeasure: string;
  quantity: number;
  senderFacility: string;
  receiverFacility: string;
  senderUsableQuantity: number;
  senderSurplusQuantity: number;
  receiverRequestedQuantity: number;
  batchNumber?: string;
  expiryDate?: string;
  rationale: string;
  limitations: string[];
  status: SimulatedMatchStatus;
  updatedAt?: string;
}

export interface LocalDataExport {
  schemaVersion: 1;
  exportedAt: string;
  product: "MediStock";
  profile: LocalWorkspaceProfile | null;
  facilities: FacilitySummary[];
  locations: LocationSummary[];
  products: Array<NewProductInput & { id: string; facilityId: string; createdAt: string }>;
  movements: MovementRow[];
  equipment: EquipmentAsset[];
  equipmentEvents: EquipmentEvent[];
  networkMatchStatus?: SimulatedMatchStatus;
}

/* ---- Commands (Record drawer) ---- */

export type RecordKind = "RECEIPT" | "ISSUE" | "CONSUMPTION" | "RETURN" | "WASTE" | "ADJUSTMENT";

interface RecordCommandBase {
  transactionId: string; // generated when the drawer opens (double-submit guard, PRD 14.2.1)
  facilityId: string;
  productId: string;
  quantity: number;
  unitOfMeasure: string;
  occurredAt: string; // YYYY-MM-DD
}

export interface ReceiveCommand extends RecordCommandBase {
  kind: "RECEIPT";
  locationId: string;
  batchNumber?: string;
  expiryDate?: string;
  supplierName?: string;
  purchaseReference?: string;
  unitCost?: number;
}

export interface IssueCommand extends RecordCommandBase {
  kind: "ISSUE";
  batchId?: string;
  sourceLocationId: string;
  destinationLocationId: string;
}

export interface ConsumeCommand extends RecordCommandBase {
  kind: "CONSUMPTION";
  batchId?: string;
  locationId: string;
  serviceCategoryId?: string;
}

export interface ReturnCommand extends RecordCommandBase {
  kind: "RETURN";
  batchId?: string;
  sourceLocationId: string;
  destinationLocationId: string;
  reason: string;
}

export interface WasteCommand extends RecordCommandBase {
  kind: "WASTE";
  batchId?: string;
  locationId: string;
  reason: string;
}

export interface AdjustmentCommand extends RecordCommandBase {
  kind: "ADJUSTMENT";
  locationId: string;
  direction: "IN" | "OUT";
  batchId?: string;
  reason: string;
}

export type RecordCommand = ReceiveCommand | IssueCommand | ConsumeCommand | ReturnCommand | WasteCommand | AdjustmentCommand;

export interface MovementPreview {
  valid: boolean;
  /** Rows the service thinks matter for this movement, e.g. "Days without gloves 3 -> 0". */
  impacts: { label: string; before: string; after: string; better?: boolean }[];
  /** Forecast after the movement, same shape as RunwayForecast.projection. */
  projectionAfter?: { day: number; usable: number }[];
  /** For a batch at risk of expiry: quantity still expected to expire after this movement. */
  expiringAfter?: number | null;
  problems: { field: string; message: string }[]; // e.g. quantity above usable stock (FR-036)
  locations: { locationId: string; locationName: string; usableBefore: number; usableAfter: number }[];
  facilityUsableBefore: number;
  facilityUsableAfter: number;
  runsOutOnBefore: string | null;
  runsOutOnAfter: string | null;
}

export interface RecordResult {
  transactionId: string;
  movementIds: string[];
}

/* ---- Service surface the UI calls ---- */

export interface MediStockUiServices {
  facilities: {
    listFacilities(): Promise<FacilitySummary[]>;
    getDemoClock(): Promise<DemoClock>;
  };
  workspace: {
    getProfile(): Promise<LocalWorkspaceProfile | null>;
    create(input: WorkspaceSetup): Promise<{ profile: LocalWorkspaceProfile; facility: FacilitySummary }>;
  };
  equipment: {
    listAssets(facilityId: string): Promise<EquipmentAsset[]>;
    listEvents(facilityId: string): Promise<EquipmentEvent[]>;
    createAsset(input: EquipmentAssetInput): Promise<EquipmentAsset>;
    updateAsset(assetId: string, patch: Partial<Pick<EquipmentAsset, "locationId" | "condition" | "status" | "maintenanceDueAt" | "notes">>, reason?: string): Promise<EquipmentAsset>;
    recordMaintenance(assetId: string, input: { occurredAt: string; summary: string; nextDueAt?: string; cost?: number }): Promise<EquipmentEvent>;
  };
  network: {
    listMatches(facilityId: string): Promise<SimulatedResourceMatch[]>;
    updateMatch(matchId: string, status: SimulatedMatchStatus): Promise<SimulatedResourceMatch>;
  };
  network: {
    listMatches(facilityId: string): Promise<SimulatedResourceMatch[]>;
    updateMatch(matchId: string, status: SimulatedMatchStatus): Promise<SimulatedResourceMatch>;
  };
  dataManagement: {
    exportJson(): Promise<LocalDataExport>;
    importJson(data: unknown): Promise<void>;
    resetDemo(): Promise<void>;
  };
  overview: {
    getOverview(facilityId: string): Promise<OverviewSnapshot>;
    listAttention(facilityId: string): Promise<AttentionItem[]>;
    listRunways(facilityId: string, horizonDays: number): Promise<RunwayForecast[]>;
    listSuggestedActions(facilityId: string, productId: string): Promise<SuggestedAction[]>;
  };
  inventory: {
    listStock(facilityId: string, query?: StockQuery): Promise<ProductStockRow[]>;
    createProduct(facilityId: string, input: NewProductInput): Promise<ProductStockRow>;
    getProductDetail(facilityId: string, productId: string): Promise<ProductDetail | null>;
    listLocations(facilityId: string): Promise<LocationSummary[]>;
    listMovements(facilityId: string, query?: MovementQuery): Promise<MovementRow[]>;
    listServiceCategories(facilityId: string): Promise<ServiceCategoryOption[]>;
    getStockHistory(facilityId: string, productId: string, days: number): Promise<StockHistory>;
    getUsageTrend(facilityId: string, productId: string, weeks: number): Promise<UsageTrend>;
    getLocationFlows(facilityId: string, productId: string, windowDays: number): Promise<LocationFlows>;
  };
  movements: {
    previewMovement(command: RecordCommand): Promise<MovementPreview>;
    recordMovement(command: RecordCommand): Promise<RecordResult>;
  };
}

/** Track A may register a partial implementation; anything missing renders as unavailable. */
export type ServiceRegistry = {
  [G in keyof MediStockUiServices]?: Partial<MediStockUiServices[G]>;
};

export type ServiceKey = {
  [G in keyof MediStockUiServices]: `${G & string}.${keyof MediStockUiServices[G] & string}`;
}[keyof MediStockUiServices];
