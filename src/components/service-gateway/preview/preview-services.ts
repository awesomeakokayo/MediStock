/**
 * PREVIEW DATA (Track B, temporary): the UI contract implemented over the Round 2 study scenario.
 * Read methods and previews only. recordMovement is deliberately absent, so the drawer shows that
 * saving needs Track A's ledger instead of pretending to save.
 */
import type { LocationFlows, MovementPreview, MovementRow, ProductDetail, ProductStockRow, RecordCommand, RunwayForecast, ServiceRegistry, StockState, SuggestedAction } from "../contract";
import {
  DEPTS, FACILITY, LOCS, PO_1182, PRODUCTS, TODAY_ISO, byLocation, dayIso, deptDailyUse, forecast, gauzeBatches, gauzeEvents, gauzeExpiresAfterMove, gauzeExpiry, gauzeUsePerDay,
  gloveDaily, gloveEvents, gloveRate, gloveWeeks, locName, productById, type PreviewEvent, type PreviewProduct,
} from "./scenario";

const wait = <T,>(v: T) => Promise.resolve(structuredClone(v));
const r1 = (n: number) => Math.round(n * 10) / 10;
const shortDay = (isoDate: string) => new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });

function stateOf(p: PreviewProduct): StockState {
  if (p.id === "gloves") return "LOW";
  if (p.id === "gauze") return "EXPIRING";
  return p.onHand < p.reorderPoint ? "LOW" : "OK";
}

function projectionFor(p: PreviewProduct, horizon: number) {
  if (p.id === "gloves") return forecast(p.onHand, gloveRate, horizon, [{ date: PO_1182.date, qty: PO_1182.quantity }]);
  const days = [{ day: 0, usable: p.onHand }];
  let s = p.onHand;
  for (let t = 1; t <= horizon; t++) {
    if (p.nextDelivery && dayIso(t) === p.nextDelivery.date) s += p.nextDelivery.quantity;
    s -= p.rate;
    if (p.id === "gauze" && t === gauzeExpiry.day) s -= gauzeExpiry.atRisk;
    days.push({ day: t, usable: r1(Math.max(0, s)) });
  }
  return { days, runsOut: null as string | null, gapDays: 0, shortQty: 0, lowest: Math.min(...days.map((d) => d.usable)) };
}

function runway(p: PreviewProduct, horizon: number): RunwayForecast {
  const f = projectionFor(p, horizon);
  return {
    productId: p.id,
    productName: p.shortName,
    unitOfMeasure: p.unit,
    usableQuantity: p.onHand,
    averageDailyConsumption: p.rate,
    basisDays: 7,
    daysOfCover: r1(p.onHand / p.rate),
    runsOutOn: f.runsOut,
    nextDelivery: p.nextDelivery,
    state: stateOf(p),
    projection: f.days,
    expiring: p.id === "gauze" ? { batchId: gauzeExpiry.batchId, batchNumber: gauzeExpiry.batchId, date: gauzeExpiry.date, quantityAtRisk: gauzeExpiry.atRisk } : null,
  };
}

function toRows(e: PreviewEvent, p: PreviewProduct): MovementRow[] {
  const uid = `${p.id}:${e.id}`; // ids are only unique per product in the study data
  const base = { transactionId: uid, occurredAt: e.date, productId: p.id, productName: p.shortName, batchId: e.batch, batchNumber: e.batch, quantity: e.qty, unitOfMeasure: p.unit, createdByLabel: e.by };
  if (e.type === "RECEIVED") return [{ ...base, id: uid, type: "RECEIPT", locationId: e.to, locationName: locName(e.to) }];
  if (e.type === "USED") return [{ ...base, id: uid, type: "CONSUMPTION", locationId: e.from, locationName: locName(e.from) }];
  return [
    { ...base, id: `${uid}-out`, type: "INTERNAL_TRANSFER_OUT", locationId: e.from, locationName: locName(e.from), counterpartLocationName: locName(e.to) },
    { ...base, id: `${uid}-in`, type: "INTERNAL_TRANSFER_IN", locationId: e.to, locationName: locName(e.to), counterpartLocationName: locName(e.from) },
  ];
}

function detail(p: PreviewProduct): ProductDetail {
  const bl = byLocation(p);
  const batches =
    p.id === "gauze"
      ? gauzeBatches.map((b) => {
          const usable = Object.values(b.byLocation).reduce((a, x) => a + x, 0);
          return {
            batchId: b.id, batchNumber: b.id, expiryDate: b.expires, status: "ACTIVE" as const, state: (b.id === "GZ-24-117" ? "EXPIRING" : "OK") as StockState, usableQuantity: usable, onHandQuantity: usable,
            byLocation: LOCS.filter((l) => b.byLocation[l.id]).map((l) => ({ locationId: l.id, locationName: l.name, usableQuantity: b.byLocation[l.id] })),
          };
        })
      : p.requiresBatch
        ? [{
            batchId: `${p.id.toUpperCase()}-LOT-01`,
            batchNumber: `${p.id.toUpperCase()}-LOT-01`,
            expiryDate: "2027-06-30",
            status: "ACTIVE" as const,
            state: "OK" as StockState,
            usableQuantity: p.onHand,
            onHandQuantity: p.onHand,
            byLocation: LOCS.filter((l) => bl[l.id] > 0).map((l) => ({ locationId: l.id, locationName: l.name, usableQuantity: bl[l.id] })),
          }]
        : [];
  const flow = p.id === "gloves" ? { windowDays: 28, received: 60, issued: 118, consumed: 130 } : p.id === "gauze" ? { windowDays: 28, received: 120, issued: 38, consumed: 68 } : { windowDays: 28, received: 0, issued: Math.round(p.rate * 28), consumed: Math.round(p.rate * 28) };
  return {
    product: { id: p.id, name: p.name, localCode: p.localCode, category: p.category, productType: p.productType, unitOfMeasure: p.unit, requiresBatch: p.requiresBatch, requiresExpiry: p.requiresBatch, reorderPoint: p.reorderPoint },
    usableQuantity: p.onHand,
    onHandQuantity: p.onHand,
    state: stateOf(p),
    locations: LOCS.map((l) => ({ locationId: l.id, locationName: l.name, locationType: l.type, usableQuantity: bl[l.id], batchCount: p.id === "gauze" ? gauzeBatches.filter((b) => b.byLocation[l.id]).length : bl[l.id] ? 1 : 0 })),
    batches,
    flow,
    runway: runway(p, 21),
  };
}

function flows(p: PreviewProduct, windowDays: number): LocationFlows {
  const bl = byLocation(p);
  const weeks = windowDays <= 7 ? [gloveWeeks[3]] : gloveWeeks;
  const movedIn = (dep: string) => {
    if (p.id === "gloves") return weeks.reduce((a, w) => a + w.movedTo[dep], 0);
    if (p.id === "gauze") return gauzeEvents.filter((e) => e.type === "MOVED" && e.to === dep && (windowDays > 7 || e.date > dayIso(-7))).reduce((a, e) => a + e.qty, 0);
    return Math.round(deptDailyUse(p, dep) * windowDays);
  };
  const used = (dep: string) => (p.id === "gloves" ? weeks.reduce((a, w) => a + w.byLocation[dep], 0) : Math.round(deptDailyUse(p, dep) * windowDays));
  return {
    windowDays,
    unitOfMeasure: p.unit,
    facilityUsable: p.onHand,
    receivedIntoStore: p.id === "gloves" ? (windowDays > 7 ? 60 : 0) : p.id === "gauze" ? (windowDays > 7 ? 120 : 0) : 0,
    nextDelivery: p.nextDelivery,
    locations: LOCS.map((l) => {
      if (l.type === "CENTRAL_STORE") {
        return { locationId: l.id, locationName: l.name, shortName: l.short, locationType: l.type, usable: bl[l.id], movedIn: 0, used: 0, dailyUse: null, state: p.id === "gauze" ? ("EXPIRING" as StockState) : bl[l.id] / p.rate < 3 ? ("LOW" as StockState) : ("OK" as StockState), note: p.id === "gauze" ? "72 packs of GZ-24-117 expire 12 Dec" : "Supplies the departments" };
      }
      const daily = deptDailyUse(p, l.id);
      const days = bl[l.id] / daily;
      return { locationId: l.id, locationName: l.name, shortName: l.short, locationType: l.type, usable: bl[l.id], movedIn: movedIn(l.id), used: used(l.id), dailyUse: r1(daily), state: (days < 3 ? "LOW" : "OK") as StockState };
    }),
  };
}

function suggested(p: PreviewProduct): SuggestedAction[] {
  if (p.id === "gloves") {
    return [
      { id: "gloves-early", kind: "RECEIPT", planned: true, title: "Bring 60 boxes forward to Wed 2 Dec", summary: "Ask Brightwell to split PO-1182: 60 boxes on Wed 2 Dec, the other 60 on Mon 7 Dec as planned.", caveat: "A planned receipt. It only becomes a Received movement when the boxes arrive and are counted into Central Store.", prefill: { productId: "gloves", quantity: 60, locationId: "CS", occurredAt: "2026-12-02" } },
      { id: "gloves-move", kind: "ISSUE", planned: false, title: "Move 8 boxes from the store to ED", summary: "Puts gloves where they are used. The hospital total stays at 32 boxes.", caveat: "A move changes where gloves are, not how many the hospital has. The run-out date does not change.", prefill: { productId: "gloves", quantity: 8, locationId: "CS", destinationId: "ED" } },
    ];
  }
  if (p.id === "gauze") {
    return [{ id: "gauze-move", kind: "ISSUE", planned: false, title: "Move 40 packs of GZ-24-117 to Theatres", summary: "Theatres use about 3 packs a day, so they finish 40 packs before 12 Dec. Label the shelf “use first”.", caveat: "A move, so the hospital still has 182 packs. What changes is which batch gets used first.", prefill: { productId: "gauze", quantity: 40, batchId: "GZ-24-117", locationId: "CS", destinationId: "OR" } }];
  }
  return [];
}

function preview(cmd: RecordCommand): MovementPreview {
  const p = productById(cmd.productId);
  if (!p) return { valid: false, impacts: [], problems: [{ field: "productId", message: "Unknown product in the preview data." }], locations: [], facilityUsableBefore: 0, facilityUsableAfter: 0, runsOutOnBefore: null, runsOutOnAfter: null };
  const bl = byLocation(p);
  const q = cmd.quantity;
  const changes: Record<string, number> = {};
  const problems: MovementPreview["problems"] = [];
  let facilityAfter = p.onHand;
  const sourceUsable = (loc: string, batch?: string) => (batch && p.id === "gauze" ? gauzeBatches.find((b) => b.id === batch)?.byLocation[loc] ?? 0 : bl[loc] ?? 0);
  if (cmd.kind === "RECEIPT") {
    changes[cmd.locationId] = q;
    facilityAfter += q;
  } else if (cmd.kind === "ISSUE") {
    changes[cmd.sourceLocationId] = -q;
    changes[cmd.destinationLocationId] = q;
    if (q > sourceUsable(cmd.sourceLocationId, cmd.batchId)) problems.push({ field: "quantity", message: `Only ${sourceUsable(cmd.sourceLocationId, cmd.batchId)} ${p.unit} usable at ${locName(cmd.sourceLocationId)}${cmd.batchId ? ` in batch ${cmd.batchId}` : ""}.` });
  } else if (cmd.kind === "RETURN") {
    changes[cmd.sourceLocationId] = -q;
    changes[cmd.destinationLocationId] = q;
    if (q > sourceUsable(cmd.sourceLocationId, cmd.batchId)) problems.push({ field: "quantity", message: `Only ${sourceUsable(cmd.sourceLocationId, cmd.batchId)} ${p.unit} usable at ${locName(cmd.sourceLocationId)}${cmd.batchId ? ` in batch ${cmd.batchId}` : ""}.` });
  } else {
    changes[cmd.locationId] = -q;
    facilityAfter -= q;
    if (q > sourceUsable(cmd.locationId, cmd.batchId)) problems.push({ field: "quantity", message: `Only ${sourceUsable(cmd.locationId, cmd.batchId)} ${p.unit} usable at ${locName(cmd.locationId)}.` });
  }
  const locations = Object.keys(changes).map((id) => ({ locationId: id, locationName: locName(id), usableBefore: bl[id] ?? 0, usableAfter: (bl[id] ?? 0) + changes[id] }));
  const impacts: MovementPreview["impacts"] = [];
  let projectionAfter: MovementPreview["projectionAfter"];
  let runsBefore: string | null = null, runsAfter: string | null = null;
  let expiringAfter: number | null | undefined;

  if (p.id === "gloves") {
    const before = forecast(p.onHand, gloveRate, 21, [{ date: PO_1182.date, qty: PO_1182.quantity }]);
    const receipts = cmd.kind === "RECEIPT" ? [{ date: cmd.occurredAt, qty: q }, { date: PO_1182.date, qty: Math.max(0, PO_1182.quantity - q) }] : [{ date: PO_1182.date, qty: PO_1182.quantity }];
    const after = forecast(cmd.kind === "CONSUMPTION" ? p.onHand - q : p.onHand, gloveRate, 21, receipts);
    runsBefore = before.runsOut;
    runsAfter = after.runsOut;
    projectionAfter = after.days;
    impacts.push(
      { label: "Runs out", before: before.runsOut ? shortDay(before.runsOut) : "Does not", after: after.runsOut ? shortDay(after.runsOut) : "Does not", better: !after.runsOut && !!before.runsOut },
      { label: "Days without gloves", before: String(before.gapDays), after: String(after.gapDays), better: after.gapDays < before.gapDays },
      { label: "Boxes short", before: String(before.shortQty), after: String(after.shortQty), better: after.shortQty < before.shortQty },
      { label: "Hospital total today", before: `${p.onHand} boxes`, after: `${cmd.kind === "CONSUMPTION" ? p.onHand - q : p.onHand} boxes` },
    );
    if (cmd.kind === "RECEIPT") impacts.push({ label: "PO-1182", before: "120 on Mon 7 Dec", after: `${q} on ${shortDay(cmd.occurredAt)}, ${Math.max(0, 120 - q)} on Mon 7 Dec` });
  } else if (p.id === "gauze") {
    const toTheatres = cmd.kind === "ISSUE" && cmd.destinationLocationId === "OR" && cmd.batchId === "GZ-24-117" ? q : 0;
    const exp = toTheatres ? gauzeExpiresAfterMove(toTheatres) : gauzeExpiry.atRisk;
    expiringAfter = exp;
    impacts.push(
      { label: "Hospital total", before: `${p.onHand} packs`, after: `${facilityAfter} packs${cmd.kind === "ISSUE" ? ", unchanged" : ""}` },
      { label: "GZ-24-117 packs that expire 12 Dec", before: String(gauzeExpiry.atRisk), after: String(exp), better: exp < gauzeExpiry.atRisk },
      { label: "Value wasted", before: `£${(gauzeExpiry.atRisk * gauzeExpiry.unitCost).toFixed(2)}`, after: `£${(exp * gauzeExpiry.unitCost).toFixed(2)}`, better: exp < gauzeExpiry.atRisk },
    );
  } else {
    impacts.push({ label: "Hospital total", before: `${p.onHand} ${p.unit}`, after: `${facilityAfter} ${p.unit}` });
  }
  return { valid: problems.length === 0 && q > 0, impacts, projectionAfter, expiringAfter, problems, locations, facilityUsableBefore: p.onHand, facilityUsableAfter: facilityAfter, runsOutOnBefore: runsBefore, runsOutOnAfter: runsAfter };
}

const known = (fid: string) => {
  if (fid !== FACILITY.id) throw new Error(`Unknown facility ${fid} in the preview data.`);
};

export const previewRegistry: ServiceRegistry = {
  facilities: {
    listFacilities: () => wait([FACILITY]),
    getDemoClock: () => wait({ demoToday: TODAY_ISO, pinned: true }),
  },
  overview: {
    getOverview: (fid) => {
      known(fid);
      return wait({ facilityId: fid, asOf: TODAY_ISO, lowStockProductCount: PRODUCTS.filter((p) => stateOf(p) === "LOW").length, expiringBatchCount: 1, consumptionEventCount: gloveEvents.filter((e) => e.type === "USED").length, consumptionWindowDays: 28, usableStockValue: null });
    },
    listAttention: (fid) => {
      known(fid);
      return wait([
        { id: "gloves-stockout", kind: "STOCKOUT_RISK" as const, state: "STOCKOUT" as StockState, productId: "gloves", title: "Exam gloves run out before the next delivery", detail: `32 boxes left at ${r1(gloveRate)} a day. Out on Fri 4 Dec; PO-1182 arrives Mon 7 Dec.` },
        { id: "gloves-usage", kind: "CONSUMPTION_CHANGE" as const, state: "MONITOR" as StockState, productId: "gloves", locationId: "ED", title: "Recorded glove use is rising", detail: "Used 26 boxes in week 1 and 40 in week 4. The Emergency Dept accounts for most of it (9 → 20)." },
        { id: "gauze-expiry", kind: "EXPIRY_RISK" as const, state: "EXPIRING" as StockState, productId: "gauze", batchId: "GZ-24-117", locationId: "CS", title: "Gauze batch GZ-24-117 expires in 14 days", detail: "72 packs sit in Central Store and expire 12 Dec. At today’s flow only 22 will be used." },
      ]);
    },
    listRunways: (fid, horizon) => {
      known(fid);
      return wait(PRODUCTS.map((p) => runway(p, horizon)));
    },
    listSuggestedActions: (fid, pid) => {
      known(fid);
      const p = productById(pid);
      return wait(p ? suggested(p) : []);
    },
  },
  inventory: {
    listStock: (fid, query) => {
      known(fid);
      const s = query?.search?.toLowerCase();
      const rows: ProductStockRow[] = PRODUCTS.map((p) => {
        const bl = byLocation(p);
        return {
          productId: p.id, name: p.name, localCode: p.localCode, category: p.category, productType: p.productType, unitOfMeasure: p.unit, usableQuantity: query?.locationId ? bl[query.locationId] : p.onHand, onHandQuantity: p.onHand,
          reorderPoint: p.reorderPoint, daysOfCover: r1(p.onHand / p.rate), nextExpiry: p.id === "gauze" ? { batchId: "GZ-24-117", batchNumber: "GZ-24-117", expiryDate: "2026-12-12" } : null,
          locationCount: LOCS.filter((l) => bl[l.id] > 0).length, state: stateOf(p),
        };
      });
      return wait(rows.filter((r) => (!s || `${r.name} ${r.localCode} ${r.category}`.toLowerCase().includes(s)) && (!query?.states?.length || query.states.includes(r.state))));
    },
    getProductDetail: (fid, pid) => {
      known(fid);
      const p = productById(pid);
      return wait(p ? detail(p) : null);
    },
    listLocations: (fid) => {
      known(fid);
      return wait(LOCS.map((l) => ({ id: l.id, facilityId: fid, name: l.name, type: l.type })));
    },
    listMovements: (fid, query) => {
      known(fid);
      let rows = [...gloveEvents, ...gauzeEvents]
        .filter((e) => !query?.productId || e.productId === query.productId)
        .flatMap((e) => toRows(e, productById(e.productId)!));
      // Show one leg per transfer unless a location filter asks for the other side.
      rows = rows.filter((r) => (query?.locationId ? r.locationId === query.locationId : r.type !== "INTERNAL_TRANSFER_IN"));
      if (query?.batchId) rows = rows.filter((r) => r.batchId === query.batchId);
      if (query?.types?.length) rows = rows.filter((r) => query.types!.includes(r.type));
      rows.sort((a, b) => (a.occurredAt < b.occurredAt ? 1 : a.occurredAt > b.occurredAt ? -1 : 0));
      return wait(rows.slice(0, query?.limit ?? 50));
    },
    listServiceCategories: () => wait([{ id: "resp", label: "Respiratory" }, { id: "trauma", label: "Trauma and injury" }, { id: "surgical", label: "Surgical procedures" }]),
    getStockHistory: (fid, pid) => {
      known(fid);
      if (pid !== "gloves") return wait({ unitOfMeasure: productById(pid)?.unit ?? "", days: [], receipts: [] });
      return wait({ unitOfMeasure: "boxes", reorderPoint: 40, days: gloveDaily, receipts: [{ date: "2026-11-06", quantity: 60 }] });
    },
    getUsageTrend: (fid, pid) => {
      known(fid);
      const p = productById(pid)!;
      if (pid === "gloves") return wait({ weeks: gloveWeeks.map((w) => ({ label: w.label, used: w.used, byLocation: w.byLocation })) });
      const perWeek: Record<string, number> = {};
      DEPTS.forEach((d) => (perWeek[d] = Math.round((pid === "gauze" ? gauzeUsePerDay[d] : deptDailyUse(p, d)) * 7)));
      const used = Object.values(perWeek).reduce((a, b) => a + b, 0);
      return wait({ weeks: gloveWeeks.map((w) => ({ label: w.label, used, byLocation: perWeek })) });
    },
    getLocationFlows: (fid, pid, windowDays) => {
      known(fid);
      return wait(flows(productById(pid)!, windowDays));
    },
  },
  movements: {
    previewMovement: (cmd) => wait(preview(cmd)),
  },
};
