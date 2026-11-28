import type { ServiceKey } from "./contract";

/**
 * What each UI call needs from Track A. The unavailable panels render this, and it doubles as
 * the open-dependency list for the team. Keep it in step with contract.ts.
 */
export interface ServiceNeed {
  signature: string;
  returns: string;
  fields: string[];
  usedBy: string[];
}

export const SERVICE_NEEDS: Record<ServiceKey, ServiceNeed> = {
  "network.listMatches": {
    signature: "network.listMatches(facilityId)",
    returns: "SimulatedResourceMatch[]",
    fields: ["senderFacility", "receiverFacility", "productCode", "quantity", "surplus/request rationale", "status", "limitations"],
    usedBy: ["Resource network demo"],
  },
  "network.updateMatch": {
    signature: "network.updateMatch(matchId, status)",
    returns: "SimulatedResourceMatch",
    fields: ["PROPOSED → UNDER_REVIEW → APPROVED → COMPLETED_SIMULATION", "DECLINED terminal state"],
    usedBy: ["Resource network simulated approval flow"],
  },

  "workspace.getProfile": {
    signature: "workspace.getProfile()",
    returns: "LocalWorkspaceProfile | null",
    fields: ["displayName", "role", "facilityId"],
    usedBy: ["Local workspace profile", "Settings / Data"],
  },
  "workspace.create": {
    signature: "workspace.create({ displayName, role, facilityName, facilityType })",
    returns: "{ profile, facility }",
    fields: ["local demo profile", "new facility and central store"],
    usedBy: ["Local workspace setup"],
  },
  "equipment.listAssets": {
    signature: "equipment.listAssets(facilityId)",
    returns: "EquipmentAsset[]",
    fields: ["assetTag", "name", "locationId", "condition", "status", "maintenanceDueAt"],
    usedBy: ["Equipment register"],
  },
  "equipment.listEvents": {
    signature: "equipment.listEvents(facilityId)",
    returns: "EquipmentEvent[]",
    fields: ["assetId", "eventType", "occurredAt", "summary", "reason"],
    usedBy: ["Equipment activity history"],
  },
  "equipment.createAsset": {
    signature: "equipment.createAsset(input)",
    returns: "EquipmentAsset",
    fields: ["facilityId", "assetTag", "name", "category", "locationId", "condition", "status"],
    usedBy: ["Equipment registration"],
  },
  "equipment.updateAsset": {
    signature: "equipment.updateAsset(assetId, patch, reason?)",
    returns: "EquipmentAsset",
    fields: ["locationId", "condition", "status", "maintenanceDueAt", "notes"],
    usedBy: ["Equipment assignment and condition updates"],
  },
  "equipment.recordMaintenance": {
    signature: "equipment.recordMaintenance(assetId, input)",
    returns: "EquipmentEvent",
    fields: ["occurredAt", "summary", "nextDueAt?", "cost?"],
    usedBy: ["Equipment maintenance history"],
  },
  "dataManagement.exportJson": {
    signature: "dataManagement.exportJson()",
    returns: "LocalDataExport",
    fields: ["schemaVersion", "profile", "facilities", "locations", "products", "movements", "equipment", "equipmentEvents"],
    usedBy: ["Settings / Data export"],
  },
  "dataManagement.importJson": {
    signature: "dataManagement.importJson(data)",
    returns: "void",
    fields: ["validated schemaVersion 1 export"],
    usedBy: ["Settings / Data import"],
  },
  "dataManagement.resetDemo": {
    signature: "dataManagement.resetDemo()",
    returns: "void",
    fields: ["clears locally-created records and restores seeded preview data"],
    usedBy: ["Settings / Data reset"],
  },

  "facilities.listFacilities": {
    signature: "facilities.listFacilities()",
    returns: "FacilitySummary[]",
    fields: ["id", "name", "type", "isDemo"],
    usedBy: ["Facility selector", "every facility-scoped view"],
  },
  "facilities.getDemoClock": {
    signature: "facilities.getDemoClock()",
    returns: "DemoClock",
    fields: ["demoToday (YYYY-MM-DD)", "pinned"],
    usedBy: ["Page dates", "look-ahead axis", "Record default date", "Settings / Data"],
  },
  "overview.getOverview": {
    signature: "overview.getOverview(facilityId)",
    returns: "OverviewSnapshot",
    fields: ["asOf", "lowStockProductCount", "expiringBatchCount", "consumptionEventCount", "consumptionWindowDays", "usableStockValue?"],
    usedBy: ["Overview summary cards"],
  },
  "overview.listAttention": {
    signature: "overview.listAttention(facilityId)",
    returns: "AttentionItem[]",
    fields: ["id", "kind", "state", "productId", "batchId?", "locationId?", "title", "detail"],
    usedBy: ["Overview attention list"],
  },
  "overview.listRunways": {
    signature: "overview.listRunways(facilityId, horizonDays)",
    returns: "RunwayForecast[]",
    fields: ["productId", "productName", "unitOfMeasure", "usableQuantity", "averageDailyConsumption | null", "basisDays", "daysOfCover | null", "runsOutOn | null", "nextDelivery { reference, date, quantity } | null", "state", "projection[] { day, usable }", "expiring { batchId, batchNumber, date, quantityAtRisk } | null"],
    usedBy: ["Overview runway board"],
  },
  "overview.listSuggestedActions": {
    signature: "overview.listSuggestedActions(facilityId, productId)",
    returns: "SuggestedAction[]",
    fields: ["id", "kind", "planned", "title", "summary", "caveat", "prefill { productId, quantity, batchId?, locationId?, destinationId?, occurredAt? }"],
    usedBy: ["Overview evidence panel: close the gap"],
  },
  "inventory.getStockHistory": {
    signature: "inventory.getStockHistory(facilityId, productId, days)",
    returns: "StockHistory",
    fields: ["unitOfMeasure", "reorderPoint?", "days[] { date, total, byLocation }", "receipts[] { date, quantity }"],
    usedBy: ["Overview evidence chart"],
  },
  "inventory.getUsageTrend": {
    signature: "inventory.getUsageTrend(facilityId, productId, weeks)",
    returns: "UsageTrend",
    fields: ["weeks[] { label, used, byLocation }"],
    usedBy: ["Overview evidence: weekly use"],
  },
  "inventory.getLocationFlows": {
    signature: "inventory.getLocationFlows(facilityId, productId, windowDays)",
    returns: "LocationFlows",
    fields: ["windowDays", "unitOfMeasure", "facilityUsable", "receivedIntoStore", "nextDelivery | null", "locations[] { locationId, locationName, shortName, locationType, usable, movedIn, used, dailyUse | null, state, note? }"],
    usedBy: ["Product floor plan"],
  },
  "inventory.createLocation": {
    signature: "inventory.createLocation(facilityId, name, type)",
    returns: "LocationSummary",
    fields: ["facilityId", "name", "locationType"],
    usedBy: ["Settings / Data: facility locations"],
  },
  "inventory.createProduct": {
    signature: "inventory.createProduct(facilityId, input)",
    returns: "ProductStockRow",
    fields: ["name", "localCode", "category", "productType", "unitOfMeasure", "reorderPoint", "requiresBatch", "requiresExpiry"],
    usedBy: ["Inventory: add product"],
  },
  "inventory.listStock": {
    signature: "inventory.listStock(facilityId, { search?, states?, locationId? })",
    returns: "ProductStockRow[]",
    fields: ["productId", "name", "localCode", "category", "productType", "unitOfMeasure", "usableQuantity", "onHandQuantity", "reorderPoint?", "daysOfCover | null", "nextExpiry { batchId, batchNumber?, expiryDate } | null", "locationCount", "state"],
    usedBy: ["Inventory table", "Record product picker"],
  },
  "inventory.getProductDetail": {
    signature: "inventory.getProductDetail(facilityId, productId)",
    returns: "ProductDetail | null",
    fields: ["product { id, name, localCode, category, productType, unitOfMeasure, requiresBatch, requiresExpiry, reorderPoint? }", "usableQuantity", "onHandQuantity", "state", "locations[] { locationId, locationName, locationType, usableQuantity, batchCount }", "batches[] in FEFO order { batchId, batchNumber?, expiryDate?, status, state, usableQuantity, onHandQuantity, byLocation[] }", "flow { windowDays, received, issued, consumed }", "runway: RunwayForecast | null"],
    usedBy: ["Product detail", "Record drawer context and batch picker"],
  },
  "inventory.listLocations": {
    signature: "inventory.listLocations(facilityId)",
    returns: "LocationSummary[]",
    fields: ["id", "facilityId", "name", "type"],
    usedBy: ["Record drawer location pickers", "Inventory location filter"],
  },
  "inventory.listMovements": {
    signature: "inventory.listMovements(facilityId, { productId?, batchId?, locationId?, types?, limit? })",
    returns: "MovementRow[]",
    fields: ["id", "transactionId", "occurredAt", "type", "productId", "productName", "batchId?", "batchNumber?", "locationId", "locationName", "counterpartLocationName?", "quantity", "unitOfMeasure", "createdByLabel?"],
    usedBy: ["Overview recent movements", "Product detail history", "Movements"],
  },
  "inventory.listServiceCategories": {
    signature: "inventory.listServiceCategories(facilityId)",
    returns: "ServiceCategoryOption[]",
    fields: ["id", "label"],
    usedBy: ["Record use: optional service category"],
  },
  "movements.previewMovement": {
    signature: "movements.previewMovement(command: RecordCommand)",
    returns: "MovementPreview",
    fields: ["valid", "impacts[] { label, before, after, better? }", "projectionAfter?[] { day, usable }", "expiringAfter? | null", "problems[] { field, message }", "locations[] { locationId, locationName, usableBefore, usableAfter }", "facilityUsableBefore", "facilityUsableAfter", "runsOutOnBefore | null", "runsOutOnAfter | null"],
    usedBy: ["Record drawer review step"],
  },
  "movements.recordMovement": {
    signature: "movements.recordMovement(command: RecordCommand)",
    returns: "RecordResult",
    fields: ["transactionId", "movementIds[]", "rejects a repeated transactionId (PRD 14.2.1)"],
    usedBy: ["Record drawer confirm"],
  },
};
