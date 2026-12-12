import { describe, expect, it } from 'vitest';
import { findConflicts } from '@/components/timetable/weekly-grid';

describe('findConflicts', () => {
  it('flags overlapping lectures on the same day', () => {
    const lectures = [
      {
        id: 'a',
        course_id: 'c1',
        day_of_week: 1,
        start_time: '09:00:00',
        end_time: '10:00:00',
        venue: null,
      },
      {
        id: 'b',
        course_id: 'c2',
        day_of_week: 1,
        start_time: '09:30:00',
        end_time: '10:30:00',
        venue: null,
      },
      {
        id: 'c',
        course_id: 'c3',
        day_of_week: 2,
        start_time: '09:00:00',
        end_time: '10:00:00',
        venue: null,
      },
    ];
    const bad = findConflicts(lectures);
    expect(bad.has('a')).toBe(true);
    expect(bad.has('b')).toBe(true);
    expect(bad.has('c')).toBe(false);
  });

  it('allows back-to-back lectures', () => {
    const lectures = [
      {
        id: 'a',
        course_id: 'c1',
        day_of_week: 3,
        start_time: '09:00:00',
        end_time: '10:00:00',
        venue: null,
      },
      {
        id: 'b',
        course_id: 'c2',
        day_of_week: 3,
        start_time: '10:00:00',
        end_time: '11:00:00',
        venue: null,
      },
    ];
    expect(findConflicts(lectures).size).toBe(0);
  });
});
