import { TriageShell } from "./shell";
import { TriageOverview, TriageProduct } from "./overview";
import { TriageAnalytics, TriageEquipment, TriageInventory, TriageLanding, TriageMovements, TriageNetwork, TriageNotFound, TriageRecommendations, TriageSettings } from "./pages";
import type { ThemeViews } from "../themes";

export const triage: ThemeViews = {
  Shell: TriageShell,
  views: {
    landing: TriageLanding, overview: TriageOverview, inventory: TriageInventory, product: TriageProduct, movements: TriageMovements,
    equipment: TriageEquipment, analytics: TriageAnalytics, recommendations: TriageRecommendations, network: TriageNetwork,
    settings: TriageSettings, "not-found": TriageNotFound,
  },
};
