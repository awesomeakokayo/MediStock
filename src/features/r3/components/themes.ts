import type { ComponentType, ReactNode } from "react";
import type { StudyTheme } from "@/components/service-gateway/design-study-registry";
import type { PageKey } from "./shared/theme-meta";
import { triage } from "./triage";
import { ledger } from "./ledger";
import { pulse } from "./pulse";
import { route } from "./route";
import { brief } from "./brief";

export interface ThemeViews {
  Shell: ComponentType<{ children: ReactNode }>;
  views: Record<PageKey, ComponentType>;
}

export const THEME_VIEWS: Record<StudyTheme, ThemeViews> = {
  triage,
  ledger,
  pulse,
  route,
  brief,
};
