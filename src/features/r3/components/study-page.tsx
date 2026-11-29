"use client";

import { useParams, usePathname } from "next/navigation";
import type { StudyTheme } from "@/components/service-gateway/design-study-registry";
import { THEME_VIEWS } from "./themes";
import type { PageKey } from "./shared/theme-meta";

/** Renders one page of the active theme. The page content re-enters on every route change. */
export function StudyPage({ page }: { page: PageKey }) {
  const { theme } = useParams<{ theme: StudyTheme }>();
  const pathname = usePathname();
  const views = THEME_VIEWS[theme]?.views;
  if (!views) return null;
  const View = views[page];
  return <View key={pathname} />;
}
