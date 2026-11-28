import { Boxes, ChartColumn, Database, History, LayoutDashboard, Lightbulb, Network, Stethoscope, type LucideIcon } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  group: "Operate" | "Plan" | "Data";
  /** In the mobile bottom bar (the rest live under More). */
  tab?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/overview", label: "Overview", icon: LayoutDashboard, group: "Operate", tab: true },
  { href: "/inventory", label: "Inventory", icon: Boxes, group: "Operate", tab: true },
  { href: "/movements", label: "Movements", icon: History, group: "Operate" },
  { href: "/equipment", label: "Equipment", icon: Stethoscope, group: "Operate" },
  { href: "/analytics", label: "Analytics", icon: ChartColumn, group: "Plan" },
  { href: "/recommendations", label: "Recommendations", icon: Lightbulb, group: "Plan", tab: true },
  { href: "/network", label: "Resource network", icon: Network, group: "Plan" },
  { href: "/settings", label: "Settings / Data", icon: Database, group: "Data" },
];

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
