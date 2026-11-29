import type { StudyTheme } from "@/components/service-gateway/design-study-registry";

export type PageKey =
  | "landing" | "overview" | "inventory" | "product" | "movements" | "equipment"
  | "analytics" | "recommendations" | "network" | "settings" | "not-found";

export interface PageMeta { key: PageKey; label: string; path: string; group: "Front" | "Operate" | "Plan" | "Data" | "State" }

/** Reconciled with src/app: the landing page, the (workspace) routes and the not-found state. */
export const PAGES: PageMeta[] = [
  { key: "landing", label: "Landing", path: "", group: "Front" },
  { key: "overview", label: "Overview", path: "overview", group: "Operate" },
  { key: "inventory", label: "Inventory", path: "inventory", group: "Operate" },
  { key: "product", label: "Product detail", path: "inventory/gloves", group: "Operate" },
  { key: "movements", label: "Movements", path: "movements", group: "Operate" },
  { key: "equipment", label: "Equipment", path: "equipment", group: "Operate" },
  { key: "analytics", label: "Analytics", path: "analytics", group: "Plan" },
  { key: "recommendations", label: "Recommendations", path: "recommendations", group: "Plan" },
  { key: "network", label: "Resource network", path: "network", group: "Plan" },
  { key: "settings", label: "Settings / Data", path: "settings", group: "Data" },
  { key: "not-found", label: "Not found", path: "missing-page", group: "State" },
];

/** App pages that appear in a theme's navigation (landing and not-found are reached otherwise). */
export const NAV_PAGES = PAGES.filter((p) => p.group !== "Front" && p.group !== "State" && p.key !== "product");

export interface ThemeMeta {
  slug: StudyTheme;
  name: string;
  tagline: string;
  axis: string;
  layout: string;
  type: string;
  motion: string;
  runway: string;
  floor: string;
}

export const THEMES: ThemeMeta[] = [
  {
    slug: "triage", name: "Triage", tagline: "A keyboard-first exception desk.", axis: "Exceptions first",
    layout: "Icon rail + exception queue + detail pane; ⌘K palette for search, pages and Record.",
    type: "IBM Plex Sans with Plex Mono figures; 13px dense rows.",
    motion: "Snappy, 90–220 ms, no overshoot. Panels slide 24 px; rows flash on change.",
    runway: "Countdown strip: one line per item, a tick per day, the run-out day cut out.",
    floor: "Tube map: Supplier → Store → departments as stations with stock on each stop.",
  },
  {
    slug: "ledger", name: "Stock Book", tagline: "A running-balance ledger you can read like a book.", axis: "Record and balance",
    layout: "Book tabs across the top; ruled two-page spreads; marginal notes for evidence.",
    type: "Fraunces display, Source Sans text, Source Serif tabular figures.",
    motion: "Ink: pencilled drafts fade to ink on save; rules draw in; 160–420 ms, gentle ease.",
    runway: "Calendar ledger: each day cell shows the projected balance; the empty days are struck through.",
    floor: "Ruled ‘where it went’ table: received, moved and used per room, with a running balance column.",
  },
  {
    slug: "pulse", name: "Pulse", tagline: "A dark operations wall for the whole facility.", axis: "Facility at a glance",
    layout: "Top mode bar, tile grid, drill-in focus mode; built for a wall screen and a laptop.",
    type: "Space Grotesk with JetBrains Mono figures; large numerals.",
    motion: "Data wall: counters tick, fills rise, a scrubber sweeps the heat band; 140–480 ms.",
    runway: "Months-of-stock heat band: every item × every day coloured by projected state, with a day scrubber.",
    floor: "Blueprint: rooms drawn to scale with liquid fill levels and flow lines that pulse along corridors.",
  },
  {
    slug: "route", name: "Route", tagline: "Follow a supply from supplier to bedside.", axis: "Journey and place",
    layout: "Map-first stop views; bottom sheets on phones, side sheets on desktop; 44 px+ touch targets.",
    type: "Atkinson Hyperlegible text, Manrope display and figures.",
    motion: "Travel: stock moves along the route, sheets spring, milestones settle; 140–520 ms.",
    runway: "Vertical journey: today at the top, days run down, stock drains beside milestone cards.",
    floor: "Route map: nodes for supplier, store and rooms joined by paths that carry animated stock.",
  },
  {
    slug: "brief", name: "Brief", tagline: "The morning briefing, written as a story with its evidence.", axis: "Narrative and evidence",
    layout: "Chapters down a single column; sticky chapter rail; every chart annotated in place.",
    type: "Instrument Serif headlines, Libre Franklin text and figures.",
    motion: "Narrative: staged reveals, annotations draw in order; 180–640 ms, long ease-out.",
    runway: "Annotated area chart with a ‘what if’ switch that animates the gap closing.",
    floor: "Waterfall from received to moved to used, split by room, with the store remainder called out.",
  },
];

export const themeMeta = (slug: string) => THEMES.find((t) => t.slug === slug);

export function studyHref(theme: string, page: PageKey | string, productId?: string) {
  if (page === "landing" || page === "") return `/r3/${theme}`;
  if (page === "product") return `/r3/${theme}/inventory/${encodeURIComponent(productId ?? "gloves")}`;
  const meta = PAGES.find((p) => p.key === page);
  return `/r3/${theme}/${meta ? meta.path : page}`;
}

/** Works out which page a study pathname shows (used to keep the page when switching themes). */
export function pageFromPath(pathname: string): { page: PageKey; productId?: string } {
  const rest = pathname.replace(/^\/r3\/[^/]+\/?/, "");
  if (!rest) return { page: "landing" };
  const [first, second] = rest.split("/");
  if (first === "inventory" && second) return { page: "product", productId: decodeURIComponent(second) };
  const hit = PAGES.find((p) => p.path === first && p.key !== "product");
  return hit ? { page: hit.key } : { page: "not-found" };
}

export function baselineHref(page: PageKey, productId?: string) {
  if (page === "landing") return "/";
  if (page === "product") return `/inventory/${encodeURIComponent(productId ?? "gloves")}`;
  if (page === "not-found") return "/overview/missing-page";
  return `/${PAGES.find((p) => p.key === page)!.path}`;
}
