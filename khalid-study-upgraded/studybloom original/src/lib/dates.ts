// Date helpers that always use the student's own time zone (profiles.timezone), never the server's.

export function formatLongDate(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone,
  }).format(date);
}

/** "2026-12-07" in the given zone, handy for same-day comparisons. */
export function dateKey(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone }).format(date);
}

export function greeting(date: Date, timeZone: string): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone }).format(date),
  );
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** Nigerian sessions start around September: from September on, the session is this year / next year. */
export function defaultAcademicSession(date: Date, timeZone: string): string {
  const [year, month] = dateKey(date, timeZone).split("-").map(Number);
  return month >= 9 ? `${year}/${year + 1}` : `${year - 1}/${year}`;
}

/** Whole days from now until a future moment, counted by calendar day in the student's zone (0 = today). */
export function daysUntil(target: Date, now: Date, timeZone: string): number {
  const a = Date.parse(dateKey(now, timeZone));
  const b = Date.parse(dateKey(target, timeZone));
  return Math.round((b - a) / 86_400_000);
}
