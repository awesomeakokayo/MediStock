"use client";

/**
 * Round 3 design-study registry. Each theme gets its own browser-local demo session (its own
 * IndexedDB database) seeded from the same synthetic Northgate scenario, so every theme starts
 * from identical data and a save in one theme never leaks into another or into the baseline app.
 *
 * Two known Track A gaps are bridged here, inside the gateway adapter (never in components):
 *  - listRunways ignored confirmed deliveries: the projection now books nextDelivery on its date.
 *  - previewMovement returned no projectionAfter: the adapter projects the same line after the
 *    movement, so a proposed receipt or move can be drawn on the timeline.
 * Both use the forecast's own average daily use. They are planning estimates on synthetic data.
 */
import type { MovementPreview, RecordCommand, RunwayForecast, ServiceRegistry } from "./contract";
import { createLocalDemoRegistry } from "./local-demo-services";

const DAY = 86_400_000;
const r1 = (n: number) => Math.round(n * 10) / 10;
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const dayIndex = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);
const shortDay = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });

interface Line { days: { day: number; usable: number }[]; runsOut: string | null; gapDays: number; short: number }

function project(today: string, start: number, rate: number, horizon: number, receipts: { date: string; qty: number }[]): Line {
  let stock = start, gap = 0, short = 0;
  let runsOut: string | null = null;
  const days = [{ day: 0, usable: r1(start) }];
  for (let t = 1; t <= horizon; t++) {
    const d = addDays(today, t);
    receipts.forEach((r) => { if (r.date === d) stock += r.qty; });
    stock -= rate;
    if (stock < 0) { short += Math.min(rate, -stock); stock = 0; gap += 1; runsOut ??= d; }
    days.push({ day: t, usable: r1(stock) });
  }
  return { days, runsOut, gapDays: gap, short: Math.round(short) };
}

import type { StudyTheme } from "./study-themes";
export { STUDY_THEMES, type StudyTheme } from "./study-themes";

const cache = new Map<string, ServiceRegistry>();

export function studyRegistry(theme: StudyTheme): ServiceRegistry {
  const hit = cache.get(theme);
  if (hit) return hit;
  const base = createLocalDemoRegistry(`medistock-r3-${theme}`);
  const clockOf = async () => (await base.facilities!.getDemoClock!()).demoToday;

  const runways = async (facilityId: string, horizon: number): Promise<RunwayForecast[]> => {
    const today = await clockOf();
    const list = await base.overview!.listRunways!(facilityId, horizon);
    return list.map((f) => {
      if (!f.averageDailyConsumption || !f.nextDelivery) return f;
      const line = project(today, f.usableQuantity, f.averageDailyConsumption, horizon, [{ date: f.nextDelivery.date, qty: f.nextDelivery.quantity }]);
      return { ...f, projection: line.days, runsOutOn: line.runsOut };
    });
  };

  const preview = async (cmd: RecordCommand): Promise<MovementPreview> => {
    const result = await base.movements!.previewMovement!(cmd);
    if (result.projectionAfter || !result.valid) return result;
    const today = await clockOf();
    const forecast = (await runways(cmd.facilityId, 21)).find((f) => f.productId === cmd.productId);
    if (!forecast?.averageDailyConsumption) return result;
    const rate = forecast.averageDailyConsumption;
    const po = forecast.nextDelivery;
    const planned = cmd.kind === "RECEIPT" && cmd.occurredAt > today;
    const before = project(today, forecast.usableQuantity, rate, 21, po ? [{ date: po.date, qty: po.quantity }] : []);
    // A future-dated receipt of a product with an open order is read as splitting that order forward.
    const receipts = planned
      ? [{ date: cmd.occurredAt, qty: cmd.quantity }, ...(po ? [{ date: po.date, qty: Math.max(0, po.quantity - cmd.quantity) }] : [])]
      : po ? [{ date: po.date, qty: po.quantity }] : [];
    const startAfter = planned ? forecast.usableQuantity : result.facilityUsableAfter;
    const after = project(today, startAfter, rate, 21, receipts);
    const impacts = [
      { label: "Runs out", before: before.runsOut ? shortDay(before.runsOut) : "Not in 21 days", after: after.runsOut ? shortDay(after.runsOut) : "Not in 21 days", better: !after.runsOut && !!before.runsOut },
      { label: "Days with none left", before: String(before.gapDays), after: String(after.gapDays), better: after.gapDays < before.gapDays },
      { label: `${forecast.unitOfMeasure[0].toUpperCase()}${forecast.unitOfMeasure.slice(1)} short`, before: String(before.short), after: String(after.short), better: after.short < before.short },
      ...result.impacts,
      ...(planned && po ? [{ label: po.reference, before: `${po.quantity} on ${shortDay(po.date)}`, after: `${cmd.quantity} on ${shortDay(cmd.occurredAt)}, ${Math.max(0, po.quantity - cmd.quantity)} on ${shortDay(po.date)}` }] : []),
    ];
    return { ...result, impacts, projectionAfter: after.days, runsOutOnBefore: before.runsOut, runsOutOnAfter: after.runsOut };
  };

  const registry: ServiceRegistry = {
    ...base,
    overview: { ...base.overview, listRunways: runways },
    movements: { ...base.movements, previewMovement: preview },
  };
  cache.set(theme, registry);
  return registry;
}

/** Days from the demo date to a date, for drawing markers. Presentation helper only. */
export { dayIndex as daysBetween };
