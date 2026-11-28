"use client";

import { createContext, useCallback, useContext, useMemo, useSyncExternalStore, type ReactNode } from "react";
import type { DemoClock, FacilitySummary } from "@/components/service-gateway/contract";
import { useServiceQuery, type QueryState } from "@/components/service-gateway/use-service";

interface FacilityContextValue {
  facilities: QueryState<FacilitySummary[]>;
  clock: QueryState<DemoClock>;
  facility: FacilitySummary | null;
  facilityId: string | null;
  select: (id: string) => void;
}

const FacilityContext = createContext<FacilityContextValue | null>(null);
const KEY = "medistock.facilityId";

// The chosen facility is a small UI preference, so localStorage is fine (PRD 16.1).
const listeners = new Set<() => void>();
function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}
function readStored(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function FacilityProvider({ children }: { children: ReactNode }) {
  const facilities = useServiceQuery("facilities.listFacilities", []);
  const clock = useServiceQuery("facilities.getDemoClock", []);
  const stored = useSyncExternalStore(subscribe, readStored, () => null);

  const select = useCallback((id: string) => {
    try {
      window.localStorage.setItem(KEY, id);
    } catch {
      /* private mode: selection lasts for this page only */
    }
    listeners.forEach((l) => l());
  }, []);

  const value = useMemo<FacilityContextValue>(() => {
    const list = facilities.status === "ok" ? facilities.data : [];
    const facility = list.find((f) => f.id === stored) ?? list[0] ?? null;
    return { facilities, clock, facility, facilityId: facility?.id ?? null, select };
  }, [facilities, clock, stored, select]);

  return <FacilityContext.Provider value={value}>{children}</FacilityContext.Provider>;
}

export function useFacility() {
  const ctx = useContext(FacilityContext);
  if (!ctx) throw new Error("useFacility must be used inside FacilityProvider");
  return ctx;
}
