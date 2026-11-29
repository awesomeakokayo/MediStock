import { RouteShell } from "./shell";
import { RouteAnalytics, RouteEquipment, RouteInventory, RouteLanding, RouteMovements, RouteNetwork, RouteNotFound, RouteOverview, RouteProduct, RouteRecommendations, RouteSettings } from "./pages";
import type { ThemeViews } from "../themes";

export const route: ThemeViews = {
  Shell: RouteShell,
  views: {
    landing: RouteLanding, overview: RouteOverview, inventory: RouteInventory, product: RouteProduct, movements: RouteMovements,
    equipment: RouteEquipment, analytics: RouteAnalytics, recommendations: RouteRecommendations, network: RouteNetwork,
    settings: RouteSettings, "not-found": RouteNotFound,
  },
};
