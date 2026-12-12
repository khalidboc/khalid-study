import { describe, expect, it } from 'vitest';
import { scheduleNextReview, isDue, sortDueCards } from '@/lib/srs';

const base = {
  ease_factor: 2.5,
  interval_days: 0,
  repetitions: 0,
  due_at: '2026-12-01T00:00:00.000Z',
};

describe('scheduleNextReview', () => {
  const now = new Date('2026-12-12T10:00:00.000Z');

  it('resets on revise', () => {
    const next = scheduleNextReview(
      { ...base, repetitions: 4, interval_days: 15, ease_factor: 2.6 },
      'revise',
      now,
    );
    expect(next.repetitions).toBe(0);
    expect(next.interval_days).toBe(0);
    expect(next.flagged_revision).toBe(true);
    expect(next.ease_factor).toBeLessThan(2.6);
    expect(new Date(next.due_at).getTime()).toBe(now.getTime());
  });

  it('moves a new card to 1 day on easy', () => {
    const next = scheduleNextReview(base, 'easy', now);
    expect(next.repetitions).toBe(1);
    expect(next.interval_days).toBe(1);
    expect(next.flagged_revision).toBe(false);
  });

  it('increases interval using ease factor after learning phase', () => {
    const learned = {
      ease_factor: 2.5,
      interval_days: 6,
      repetitions: 3,
      due_at: '2026-12-10T00:00:00.000Z',
    };
    const next = scheduleNextReview(learned, 'easy', now);
    expect(next.interval_days).toBe(15); // 6 * 2.5
    expect(next.repetitions).toBe(4);
  });

  it('shortens progress on difficult', () => {
    const next = scheduleNextReview(
      { ...base, repetitions: 2, interval_days: 4, ease_factor: 2.4 },
      'difficult',
      now,
    );
    expect(next.interval_days).toBe(5); // 4 * 1.2 rounded
    expect(next.flagged_revision).toBe(true);
    expect(next.ease_factor).toBeLessThan(2.4);
  });
});

describe('isDue / sortDueCards', () => {
  const now = new Date('2026-12-12T12:00:00.000Z');

  it('detects due cards', () => {
    expect(isDue({ due_at: '2026-12-12T11:00:00.000Z' }, now)).toBe(true);
    expect(isDue({ due_at: '2026-12-13T00:00:00.000Z' }, now)).toBe(false);
  });

  it('sorts oldest due first', () => {
    const cards = [
      { id: 'b', due_at: '2026-12-11T00:00:00.000Z', ease_factor: 2.5, interval_days: 1, repetitions: 1 },
      { id: 'a', due_at: '2026-12-10T00:00:00.000Z', ease_factor: 2.5, interval_days: 1, repetitions: 2 },
      { id: 'c', due_at: '2026-12-20T00:00:00.000Z', ease_factor: 2.5, interval_days: 1, repetitions: 0 },
    ];
    const sorted = sortDueCards(cards, now);
    expect(sorted.map((c) => c.id)).toEqual(['a', 'b']);
  });
});
