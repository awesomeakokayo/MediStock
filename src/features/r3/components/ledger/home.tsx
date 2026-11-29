"use client";

import { FacilityProvider } from "@/components/layout/facility-context";
import { studyRegistry } from "@/components/service-gateway/design-study-registry";
import { ServicesProvider } from "@/components/service-gateway/use-service";
import { LedgerLanding } from "./landing";

/**
 * The public entry point at `/`: the Stock Book landing, connected to the same typed services and
 * Northgate demo session (IndexedDB "medistock-r3-ledger") as the Stock Book workspace it links to.
 * The landing only reads and previews; it never records a movement.
 */
export function StockBookHome() {
  return (
    <div data-r3="ledger" className="min-h-dvh overflow-x-clip">
      <ServicesProvider value={studyRegistry("ledger")}>
        <FacilityProvider>
          <LedgerLanding />
        </FacilityProvider>
      </ServicesProvider>
    </div>
  );
}
