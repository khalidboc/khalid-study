/**
 * Shared helpers for dashboard / analytics / badges.
 * Keep these pure or thin so they are easy to call from server components.
 */

import { studyStreak, totalStudyMinutes, formatHours, type SessionRow } from './dashboard-stats';
import { dateKey } from './dates';

export { studyStreak, totalStudyMinutes, formatHours };
export type { SessionRow };

export type DueFlashcardStats = {
  dueCount: number;
  totalCount: number;
  flaggedCount: number;
};

export function emptyDueStats(): DueFlashcardStats {
  return { dueCount: 0, totalCount: 0, flaggedCount: 0 };
}

/** Build a short human label for due cards. */
export function dueLabel(count: number): string {
  if (count <= 0) return 'All caught up';
  if (count === 1) return '1 card due';
  return `${count} cards due`;
}

export function streakLabel(days: number): string {
  if (days <= 0) return 'No streak yet';
  if (days === 1) return '1 day streak';
  return `${days} day streak`;
}

/** Calendar day key in Africa/Lagos by default (most students on this app). */
export function todayKey(timeZone = 'Africa/Lagos'): string {
  return dateKey(new Date(), timeZone);
}
