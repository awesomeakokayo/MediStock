"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import type { RecordKind } from "@/components/service-gateway/contract";

/**
 * The Record drawer is one global action (PRD 9.2). Its state lives in the URL
 * (?record=receive&product=...&batch=...&location=...) so it works from every page, survives
 * Next's Activity-preserved routes, closes with the browser back button, and can be deep linked.
 */
export interface RecordContextParams {
  kind: RecordKind;
  productId?: string;
  batchId?: string;
  locationId?: string;
  /** Optional pre-fill from a suggested action (Runway "close the gap", Floor "plan a move"). */
  quantity?: number;
  destinationId?: string;
  occurredAt?: string;
}

const KIND_TO_PARAM: Record<RecordKind, string> = { RECEIPT: "receive", ISSUE: "issue", CONSUMPTION: "use", RETURN: "return", WASTE: "waste", ADJUSTMENT: "adjust" };
const PARAM_TO_KIND: Record<string, RecordKind> = { receive: "RECEIPT", issue: "ISSUE", use: "CONSUMPTION", return: "RETURN", waste: "WASTE", adjust: "ADJUSTMENT" };
const RECORD_KEYS = ["record", "product", "batch", "location", "qty", "to", "date"];

export function parseRecordParams(sp: URLSearchParams): RecordContextParams | null {
  const kind = PARAM_TO_KIND[sp.get("record") ?? ""];
  if (!kind) return null;
  const qty = Number(sp.get("qty"));
  const out: RecordContextParams = { kind, productId: sp.get("product") ?? undefined, batchId: sp.get("batch") ?? undefined, locationId: sp.get("location") ?? undefined };
  if (sp.get("qty") && Number.isFinite(qty) && qty > 0) out.quantity = qty;
  if (sp.get("to")) out.destinationId = sp.get("to")!;
  if (/^\d{4}-\d{2}-\d{2}$/.test(sp.get("date") ?? "")) out.occurredAt = sp.get("date")!;
  return out;
}

export function recordHref(pathname: string, current: string, p: RecordContextParams) {
  const sp = new URLSearchParams(current);
  RECORD_KEYS.forEach((k) => sp.delete(k));
  sp.set("record", KIND_TO_PARAM[p.kind]);
  if (p.productId) sp.set("product", p.productId);
  if (p.batchId) sp.set("batch", p.batchId);
  if (p.locationId) sp.set("location", p.locationId);
  if (p.quantity) sp.set("qty", String(p.quantity));
  if (p.destinationId) sp.set("to", p.destinationId);
  if (p.occurredAt) sp.set("date", p.occurredAt);
  return `${pathname}?${sp.toString()}`;
}

interface RecordApi {
  openRecord: (p: RecordContextParams) => void;
  switchKind: (kind: RecordKind) => void;
  closeRecord: () => void;
}

const RecordContext = createContext<RecordApi | null>(null);

export function RecordProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  // Read the location at click time rather than with usePathname(), so the provider never blocks
  // prerendering of dynamic routes under Cache Components.
  const here = () => window.location.pathname;

  const openRecord = useCallback(
    (p: RecordContextParams) => router.push(recordHref(here(), window.location.search, p), { scroll: false }),
    [router],
  );
  const switchKind = useCallback(
    (kind: RecordKind) => {
      const sp = new URLSearchParams(window.location.search);
      sp.set("record", KIND_TO_PARAM[kind]);
      router.replace(`${here()}?${sp.toString()}`, { scroll: false });
    },
    [router],
  );
  const closeRecord = useCallback(() => {
    const sp = new URLSearchParams(window.location.search);
    RECORD_KEYS.forEach((k) => sp.delete(k));
    const q = sp.toString();
    router.replace(q ? `${here()}?${q}` : here(), { scroll: false });
  }, [router]);

  const value = useMemo(() => ({ openRecord, switchKind, closeRecord }), [openRecord, switchKind, closeRecord]);
  return <RecordContext.Provider value={value}>{children}</RecordContext.Provider>;
}

export function useRecord() {
  const ctx = useContext(RecordContext);
  if (!ctx) throw new Error("useRecord must be used inside RecordProvider");
  return ctx;
}
