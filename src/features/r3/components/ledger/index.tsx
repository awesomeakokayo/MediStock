import { LedgerShell } from "./shell";
import { LedgerLanding } from "./landing";
import { LedgerAnalytics, LedgerEquipment, LedgerInventory, LedgerMovements, LedgerNetwork, LedgerNotFound, LedgerOverview, LedgerProduct, LedgerRecommendations, LedgerSettings } from "./pages";
import type { ThemeViews } from "../themes";

export const ledger: ThemeViews = {
  Shell: LedgerShell,
  views: {
    landing: LedgerLanding, overview: LedgerOverview, inventory: LedgerInventory, product: LedgerProduct, movements: LedgerMovements,
    equipment: LedgerEquipment, analytics: LedgerAnalytics, recommendations: LedgerRecommendations, network: LedgerNetwork,
    settings: LedgerSettings, "not-found": LedgerNotFound,
  },
};
