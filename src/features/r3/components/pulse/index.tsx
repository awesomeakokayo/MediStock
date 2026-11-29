import { PulseShell } from "./shell";
import { PulseAnalytics, PulseEquipment, PulseInventory, PulseLanding, PulseMovements, PulseNetwork, PulseNotFound, PulseOverview, PulseProduct, PulseRecommendations, PulseSettings } from "./pages";
import type { ThemeViews } from "../themes";

export const pulse: ThemeViews = {
  Shell: PulseShell,
  views: {
    landing: PulseLanding, overview: PulseOverview, inventory: PulseInventory, product: PulseProduct, movements: PulseMovements,
    equipment: PulseEquipment, analytics: PulseAnalytics, recommendations: PulseRecommendations, network: PulseNetwork,
    settings: PulseSettings, "not-found": PulseNotFound,
  },
};
