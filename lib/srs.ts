/**
 * Simple Spaced Repetition (SM-2 inspired) for StudyBloom flashcards.
 *
 * Ratings map to the database enum: 'easy' | 'difficult' | 'revise'
 * - revise   → failed / again  (reset progress, show again soon)
 * - difficult → hard           (keep some progress, shorter interval)
 * - easy     → good / easy     (increase interval)
 */

export type FlashcardRating = 'easy' | 'difficult' | 'revise';

export type SrsCard = {
  ease_factor: number;
  interval_days: number;
  repetitions: number;
  due_at: string | Date;
  flagged_revision?: boolean;
};

export type SrsUpdate = {
  ease_factor: number;
  interval_days: number;
  repetitions: number;
  due_at: string; // ISO
  flagged_revision: boolean;
};

const MIN_EASE = 1.3;
const MAX_EASE = 3.0;
const DEFAULT_EASE = 2.5;

function clampEase(value: number): number {
  return Math.min(MAX_EASE, Math.max(MIN_EASE, Number(value.toFixed(2))));
}

function addDays(base: Date, days: number): Date {
  const d = new Date(base.getTime());
  d.setUTCDate(d.getUTCDate() + Math.max(0, Math.round(days)));
  return d;
}

/**
 * Compute the next SRS state after a rating.
 * Pure function — easy to unit test.
 */
export function scheduleNextReview(
  card: SrsCard,
  rating: FlashcardRating,
  now: Date = new Date(),
): SrsUpdate {
  let ease = Number(card.ease_factor) || DEFAULT_EASE;
  let interval = Math.max(0, Number(card.interval_days) || 0);
  let reps = Math.max(0, Number(card.repetitions) || 0);
  let flagged = Boolean(card.flagged_revision);

  if (rating === 'revise') {
    // Failed — reset learning progress, show again very soon
    reps = 0;
    interval = 0;
    ease = clampEase(ease - 0.2);
    flagged = true;
  } else if (rating === 'difficult') {
    // Hard — keep the card in learning / short interval
    if (reps === 0) {
      interval = 1;
      reps = 1;
    } else if (reps === 1) {
      interval = 3;
      reps = 2;
    } else {
      interval = Math.max(1, Math.round(interval * 1.2));
      reps += 1;
    }
    ease = clampEase(ease - 0.15);
    flagged = true;
  } else {
    // Easy / Good
    if (reps === 0) {
      interval = 1;
      reps = 1;
    } else if (reps === 1) {
      interval = 4;
      reps = 2;
    } else {
      interval = Math.max(1, Math.round(interval * ease));
      reps += 1;
    }
    ease = clampEase(ease + 0.1);
    flagged = false;
  }

  const nextDue = addDays(now, interval);

  return {
    ease_factor: ease,
    interval_days: interval,
    repetitions: reps,
    due_at: nextDue.toISOString(),
    flagged_revision: flagged,
  };
}

/** Cards whose due_at is today or in the past (in UTC comparison; good enough for queue building). */
export function isDue(card: { due_at: string | Date }, now: Date = new Date()): boolean {
  return new Date(card.due_at).getTime() <= now.getTime();
}

/** Sort due cards: oldest due first, then higher repetitions (harder cards). */
export function sortDueCards<T extends SrsCard & { id: string }>(cards: T[], now: Date = new Date()): T[] {
  return [...cards]
    .filter((c) => isDue(c, now))
    .sort((a, b) => {
      const dueDiff = new Date(a.due_at).getTime() - new Date(b.due_at).getTime();
      if (dueDiff !== 0) return dueDiff;
      return (b.repetitions || 0) - (a.repetitions || 0);
    });
}
