// Pure functions so the numbers shown on the dashboard can be unit-tested.
import { dateKey } from "./dates";

export type SessionRow = { starts_at: string; ends_at: string; completed_at: string | null };

/** Total minutes of completed study sessions. Only sessions the student marked complete count. */
export function totalStudyMinutes(sessions: SessionRow[]): number {
  return sessions.reduce((sum, s) => {
    if (!s.completed_at) return sum;
    const mins = (Date.parse(s.ends_at) - Date.parse(s.starts_at)) / 60_000;
    return sum + (Number.isFinite(mins) && mins > 0 ? mins : 0);
  }, 0);
}

export function formatHours(minutes: number): string {
  if (minutes <= 0) return "0 h";
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/**
 * Consecutive days (in the student's time zone) with at least one completed session, ending today.
 * If nothing is completed yet today the streak is still alive when yesterday has one.
 */
export function studyStreak(sessions: SessionRow[], now: Date, timeZone: string): number {
  const days = new Set(sessions.filter((s) => s.completed_at).map((s) => dateKey(new Date(s.starts_at), timeZone)));
  const step = (key: string, delta: number) => dateKey(new Date(Date.parse(key) + delta * 86_400_000 + 12 * 3_600_000), "UTC");
  let cursor = dateKey(now, timeZone);
  if (!days.has(cursor)) cursor = step(cursor, -1);
  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor = step(cursor, -1);
  }
  return streak;
}
