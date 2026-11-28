/** Formats a YYYY-MM-DD date for display without timezone drift. Presentation only. */
export function formatDay(iso: string, withWeekday = false) {
  const d = new Date(`${iso}T00:00:00Z`);
  return d.toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric", ...(withWeekday ? { weekday: "short" } : {}) });
}
