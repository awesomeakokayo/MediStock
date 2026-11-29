import { BriefShell } from "./shell";
import { BriefAnalytics, BriefEquipment, BriefInventory, BriefLanding, BriefMovements, BriefNetwork, BriefNotFound, BriefOverview, BriefProduct, BriefRecommendations, BriefSettings } from "./pages";
import type { ThemeViews } from "../themes";

export const brief: ThemeViews = {
  Shell: BriefShell,
  views: {
    landing: BriefLanding, overview: BriefOverview, inventory: BriefInventory, product: BriefProduct, movements: BriefMovements,
    equipment: BriefEquipment, analytics: BriefAnalytics, recommendations: BriefRecommendations, network: BriefNetwork,
    settings: BriefSettings, "not-found": BriefNotFound,
  },
};
