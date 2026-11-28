/**
 * PREVIEW DATA (Track B, temporary). The Round 2 design-study scenario, so the Runway board and the
 * floor plan can be seen and tested before Track A's services exist. It is labelled as preview data
 * in the UI and is switched off automatically once Track A registers any service (registry.ts).
 * Everything here is synthetic. It is not the PRD seed scenario and must not be cited as evidence.
 *
 * Northgate Community Hospital, demo clock pinned to Sat 28 Nov 2026:
 *  - Exam gloves run out Fri 4 Dec, three days before PO-1182 (120 boxes) arrives on Mon 7 Dec.
 *  - Recorded glove use rose from 26 to 40 boxes a week, driven by the Emergency Dept.
 *  - Gauze batch GZ-24-117 (72 packs, all in Central Store) expires 12 Dec; ~50 packs would expire unused.
 */

export const DAY = 86_400_000;
export const START = Date.UTC(2026, 10, 1);
export const TODAY_INDEX = 27;
export const TODAY = START + TODAY_INDEX * DAY;
export const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const TODAY_ISO = iso(TODAY);
export const dayIso = (t: number) => iso(TODAY + t * DAY);
const round1 = (n: number) => Math.round(n * 10) / 10;

export const FACILITY = { id: "northgate", name: "Northgate Community Hospital", type: "HOSPITAL" as const, isDemo: true };

export const LOCS = [
  { id: "CS", name: "Central Store", short: "Store", type: "CENTRAL_STORE" as const },
  { id: "ED", name: "Emergency Dept", short: "ED", type: "DEPARTMENT" as const },
  { id: "ICU", name: "Intensive Care", short: "ICU", type: "WARD" as const },
  { id: "W3B", name: "Ward 3B (Medical)", short: "Ward 3B", type: "WARD" as const },
  { id: "OR", name: "Theatres", short: "Theatres", type: "DEPARTMENT" as const },
];
export const DEPTS = ["ED", "ICU", "W3B", "OR"] as const;
export const locName = (id: string) => LOCS.find((l) => l.id === id)?.name ?? id;
export const PEOPLE: Record<string, string> = { CS: "J. Mensah, Stores", ED: "R. Patel, ED nurse", ICU: "L. Chen, ICU nurse", W3B: "T. Byrne, Ward 3B nurse", OR: "S. Alvarez, Theatres ODP" };

export interface PreviewEvent {
  id: string;
  date: string;
  type: "RECEIVED" | "MOVED" | "USED";
  qty: number;
  from: string;
  to: string;
  batch?: string;
  by: string;
  productId: string;
}

/* ---- Exam gloves: 28 days of daily movements ---- */
const gStart: Record<string, number> = { CS: 70, ED: 10, ICU: 8, W3B: 8, OR: 6 };
const gUsedWeekly: Record<string, number[]> = { ED: [9, 12, 15, 20], ICU: [6, 6, 7, 7], W3B: [6, 7, 7, 8], OR: [5, 5, 5, 5] };
const gMovedWeekly: Record<string, number[]> = { ED: [10, 12, 14, 18], ICU: [6, 6, 6, 5], W3B: [6, 6, 6, 6], OR: [5, 4, 4, 4] };
const split7 = (n: number, k: number) => Math.floor(((k + 1) * n) / 7) - Math.floor((k * n) / 7);

export const gloveEvents: PreviewEvent[] = [];
export const gloveDaily: { date: string; total: number; byLocation: Record<string, number> }[] = [];
{
  let seq = 3100;
  const bal = { ...gStart };
  for (let i = 0; i <= TODAY_INDEX; i++) {
    const w = Math.floor(i / 7), k = i % 7, d = iso(START + i * DAY);
    if (i === 5) {
      bal.CS += 60;
      gloveEvents.push({ id: "GRN-0412", date: d, type: "RECEIVED", qty: 60, from: "SUPPLIER", to: "CS", by: PEOPLE.CS, productId: "gloves" });
    }
    if (k === 0 || k === 3) {
      for (const dep of DEPTS) {
        const m = gMovedWeekly[dep][w];
        const q = k === 0 ? Math.ceil(m / 2) : Math.floor(m / 2);
        if (!q) continue;
        bal.CS -= q;
        bal[dep] += q;
        gloveEvents.push({ id: `TR-${seq++}`, date: d, type: "MOVED", qty: q, from: "CS", to: dep, by: PEOPLE.CS, productId: "gloves" });
      }
    }
    for (const dep of DEPTS) {
      const u = split7(gUsedWeekly[dep][w], k);
      if (!u) continue;
      bal[dep] -= u;
      gloveEvents.push({ id: `USE-${seq++}`, date: d, type: "USED", qty: u, from: dep, to: "PATIENT", by: PEOPLE[dep], productId: "gloves" });
    }
    gloveDaily.push({ date: d, total: Object.values(bal).reduce((a, b) => a + b, 0), byLocation: { ...bal } });
  }
}
export const gloveNow = gloveDaily[TODAY_INDEX];
export const gloveWeeks = ["1–7 Nov", "8–14 Nov", "15–21 Nov", "22–28 Nov"].map((label, wi) => {
  const byLocation: Record<string, number> = {};
  const movedTo: Record<string, number> = {};
  for (const dep of DEPTS) {
    byLocation[dep] = gUsedWeekly[dep][wi];
    movedTo[dep] = gMovedWeekly[dep][wi];
  }
  return { label, used: Object.values(byLocation).reduce((a, b) => a + b, 0), moved: Object.values(movedTo).reduce((a, b) => a + b, 0), received: wi === 0 ? 60 : 0, byLocation, movedTo };
});
export const gloveRate = gloveWeeks[3].used / 7;

/** End-of-day forecast of facility usable stock from a start value, with receipts. */
export function forecast(start: number, rate: number, days: number, receipts: { date: string; qty: number }[]) {
  const out: { day: number; usable: number }[] = [{ day: 0, usable: start }];
  let stock = start, firstOut: string | null = null, short = 0, gap = 0, low = start;
  for (let t = 1; t <= days; t++) {
    const di = dayIso(t);
    receipts.forEach((r) => {
      if (r.date === di) stock += r.qty;
    });
    stock -= rate;
    if (stock < 0) {
      short += Math.min(rate, -stock);
      stock = 0;
      gap += 1;
      firstOut ??= di;
    }
    low = Math.min(low, stock);
    out.push({ day: t, usable: round1(stock) });
  }
  return { days: out, runsOut: firstOut, gapDays: gap, shortQty: Math.round(short), lowest: round1(low) };
}
export const PO_1182 = { reference: "PO-1182", date: "2026-12-07", quantity: 120 };

/* ---- Gauze ---- */
export const gauzeBatches = [
  { id: "GZ-24-117", expires: "2026-12-12", byLocation: { CS: 72, ED: 0, ICU: 0, W3B: 0, OR: 0 } as Record<string, number> },
  { id: "GZ-25-031", expires: "2027-08-30", byLocation: { CS: 64, ED: 12, ICU: 8, W3B: 10, OR: 16 } as Record<string, number> },
];
export const gauzeUsePerDay: Record<string, number> = { ED: 1, ICU: 0.4, W3B: 0.6, OR: 3 };
export const gauzeEvents: PreviewEvent[] = [
  { id: "TR-3231", date: "2026-11-26", type: "MOVED", qty: 12, from: "CS", to: "W3B", batch: "GZ-25-031", by: PEOPLE.CS, productId: "gauze" },
  { id: "USE-3229", date: "2026-11-26", type: "USED", qty: 3, from: "OR", to: "PATIENT", batch: "GZ-25-031", by: PEOPLE.OR, productId: "gauze" },
  { id: "TR-3214", date: "2026-11-24", type: "MOVED", qty: 10, from: "CS", to: "ED", batch: "GZ-25-031", by: PEOPLE.CS, productId: "gauze" },
  { id: "TR-3196", date: "2026-11-20", type: "MOVED", qty: 16, from: "CS", to: "OR", batch: "GZ-25-031", by: PEOPLE.CS, productId: "gauze" },
  { id: "GRN-0420", date: "2026-11-14", type: "RECEIVED", qty: 120, from: "SUPPLIER", to: "CS", batch: "GZ-25-031", by: PEOPLE.CS, productId: "gauze" },
];
export const gauzeExpiry = { batchId: "GZ-24-117", date: "2026-12-12", day: 14, atRisk: 50, unitCost: 2.4 };
export const gauzeExpiresAfterMove = (qtyToTheatres: number) => (qtyToTheatres >= 40 ? 8 : Math.max(8, 50 - Math.round(qtyToTheatres * 1.05)));

/* ---- Products ---- */
export interface PreviewProduct {
  id: string;
  name: string;
  shortName: string;
  localCode: string;
  category: string;
  productType: "MEDICINE" | "CONSUMABLE" | "LAB_SUPPLY";
  unit: string; // unit of measure, plural form used in sentences
  unitNote: string;
  onHand: number;
  rate: number;
  reorderPoint: number;
  nextDelivery: { reference: string; date: string; quantity: number } | null;
  requiresBatch: boolean;
}
const gauzeTotal = gauzeBatches.reduce((a, b) => a + Object.values(b.byLocation).reduce((x, y) => x + y, 0), 0);
export const PRODUCTS: PreviewProduct[] = [
  { id: "gloves", name: "Examination gloves, nitrile, M", shortName: "Exam gloves", localCode: "CON-0141", category: "PPE", productType: "CONSUMABLE", unit: "boxes", unitNote: "box of 100", onHand: gloveNow.total, rate: round1(gloveRate), reorderPoint: 40, nextDelivery: PO_1182, requiresBatch: false },
  { id: "gauze", name: "Gauze swabs 10×10 cm, sterile", shortName: "Gauze swabs", localCode: "CON-0207", category: "Dressings", productType: "CONSUMABLE", unit: "packs", unitNote: "pack of 5", onHand: gauzeTotal, rate: 5, reorderPoint: 60, nextDelivery: null, requiresBatch: true },
  { id: "masks", name: "Surgical mask, Type IIR", shortName: "Surgical masks", localCode: "CON-0118", category: "PPE", productType: "CONSUMABLE", unit: "boxes", unitNote: "box of 50", onHand: 38, rate: 3.1, reorderPoint: 25, nextDelivery: { reference: "PO-1179", date: "2026-12-03", quantity: 40 }, requiresBatch: false },
  { id: "saline", name: "Sodium chloride 0.9%, 500 ml", shortName: "Saline 500 ml", localCode: "MED-0310", category: "IV fluids", productType: "MEDICINE", unit: "bags", unitNote: "bag", onHand: 260, rate: 17, reorderPoint: 120, nextDelivery: { reference: "PO-1184", date: "2026-12-08", quantity: 240 }, requiresBatch: true },
  { id: "sanit", name: "Hand sanitiser gel, 500 ml", shortName: "Hand sanitiser", localCode: "CON-0402", category: "Infection control", productType: "CONSUMABLE", unit: "bottles", unitNote: "bottle", onHand: 61, rate: 3, reorderPoint: 30, nextDelivery: null, requiresBatch: false },
  { id: "syr5", name: "Syringe 5 ml, Luer lock", shortName: "Syringes 5 ml", localCode: "CON-0155", category: "Injection", productType: "CONSUMABLE", unit: "boxes", unitNote: "box of 100", onHand: 46, rate: 2, reorderPoint: 20, nextDelivery: null, requiresBatch: false },
  { id: "pads", name: "Alcohol prep pads", shortName: "Alcohol pads", localCode: "CON-0166", category: "Injection", productType: "CONSUMABLE", unit: "boxes", unitNote: "box of 200", onHand: 54, rate: 2.2, reorderPoint: 20, nextDelivery: null, requiresBatch: false },
  { id: "cann", name: "IV cannula 20G", shortName: "IV cannula 20G", localCode: "CON-0190", category: "Injection", productType: "CONSUMABLE", unit: "units", unitNote: "single", onHand: 420, rate: 12, reorderPoint: 150, nextDelivery: null, requiresBatch: true },
  { id: "sharps", name: "Sharps bin, 5 L", shortName: "Sharps bin 5 L", localCode: "CON-0501", category: "Waste", productType: "CONSUMABLE", unit: "units", unitNote: "single", onHand: 34, rate: 0.8, reorderPoint: 12, nextDelivery: null, requiresBatch: false },
];
export const productById = (id: string) => PRODUCTS.find((p) => p.id === id);

/** Per-location split for the products the scenario doesn't model location by location. */
const SHARE: Record<string, number> = { CS: 0.55, ED: 0.15, ICU: 0.1, W3B: 0.1, OR: 0.1 };
const RSHARE: Record<string, number> = { ED: 0.35, ICU: 0.2, W3B: 0.25, OR: 0.2 };
export function byLocation(p: PreviewProduct): Record<string, number> {
  if (p.id === "gloves") return { ...gloveNow.byLocation };
  if (p.id === "gauze") {
    const out: Record<string, number> = {};
    LOCS.forEach((l) => (out[l.id] = gauzeBatches.reduce((a, b) => a + b.byLocation[l.id], 0)));
    return out;
  }
  const out: Record<string, number> = {};
  let left = p.onHand;
  LOCS.forEach((l, i) => {
    const q = i === LOCS.length - 1 ? left : Math.round(p.onHand * SHARE[l.id]);
    out[l.id] = q;
    left -= q;
  });
  return out;
}
export function deptDailyUse(p: PreviewProduct, dep: string): number {
  if (p.id === "gloves") return gloveWeeks[3].byLocation[dep] / 7;
  if (p.id === "gauze") return gauzeUsePerDay[dep];
  return p.rate * RSHARE[dep];
}
