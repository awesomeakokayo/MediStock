/** Round 3 design-study theme slugs (server-safe; the registry itself is a client module). */
export const STUDY_THEMES = ["triage", "ledger", "pulse", "route", "brief"] as const;
export type StudyTheme = (typeof STUDY_THEMES)[number];
