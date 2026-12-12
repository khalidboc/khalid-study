
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Clock3,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { createClient } from '@/lib/supabase';

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
// Display order: Mon → Sun (common for university timetables)
const DISPLAY_DAYS = [1, 2, 3, 4, 5, 6, 0] as const;

type Lecture = {
  id: string;
  course_id: string | null;
  day_of_week: number;
  start_time: string;
  end_time: string;
  venue: string | null;
  courses?: {
    title: string;
    code: string | null;
    color: string | null;
  }[] | null;
};

function parseTimeToMinutes(t: string): number {
  const [h, m] = t.slice(0, 5).split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function formatTimeLabel(t: string): string {
  const [h, m] = t.slice(0, 5).split(':').map(Number);
  const hour = h % 12 || 12;
  const ampm = h < 12 ? 'AM' : 'PM';
  return `${hour}:${String(m).padStart(2, '0')} ${ampm}`;
}

function overlaps(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number,
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/** Find conflicting pairs on the same day. */
export function findConflicts(lectures: Lecture[]): Set<string> {
  const bad = new Set<string>();
  const byDay = new Map<number, Lecture[]>();

  for (const lec of lectures) {
    const list = byDay.get(lec.day_of_week) || [];
    list.push(lec);
    byDay.set(lec.day_of_week, list);
  }

  for (const list of byDay.values()) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i];
        const b = list[j];

        if (
          overlaps(
            parseTimeToMinutes(a.start_time),
            parseTimeToMinutes(a.end_time),
            parseTimeToMinutes(b.start_time),
            parseTimeToMinutes(b.end_time),
          )
        ) {
          bad.add(a.id);
          bad.add(b.id);
        }
      }
    }
  }

  return bad;
}

type Props = {
  onAdd?: () => void;
};

export function WeeklyTimetable({ onAdd }: Props) {
  const [lectures, setLectures] = useState<Lecture[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const db = createClient();

      const { data, error: qError } = await db
        .from('lecture_schedules')
        .select(
          'id, course_id, day_of_week, start_time, end_time, venue, courses(title, code, color)',
        )
        .order('day_of_week')
        .order('start_time');

      if (qError) throw qError;

      setLectures((data || []) as Lecture[]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load timetable.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const conflicts = useMemo(() => findConflicts(lectures), [lectures]);

  const byDay = useMemo(() => {
    const map = new Map<number, Lecture[]>();

    for (const d of DISPLAY_DAYS) map.set(d, []);

    for (const lec of lectures) {
      const list = map.get(lec.day_of_week) || [];
      list.push(lec);
      map.set(lec.day_of_week, list);
    }

    for (const [day, list] of map) {
      list.sort(
        (a, b) =>
          parseTimeToMinutes(a.start_time) -
          parseTimeToMinutes(b.start_time),
      );
      map.set(day, list);
    }

    return map;
  }, [lectures]);

  if (loading) {
    return (
      <div className="tt-center">
        <Loader2 className="spin" size={26} />
        <p className="muted">Loading timetable…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="tt-center">
        <p style={{ color: '#b91c1c' }}>{error}</p>
        <button className="btn" type="button" onClick={load}>
          <RefreshCw size={15} /> Retry
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="tt-toolbar">
        <div>
          <div style={{ fontWeight: 700 }}>Weekly lecture grid</div>
          <p className="muted" style={{ margin: '3px 0 0', fontSize: 13 }}>
            {lectures.length === 0
              ? 'No lectures yet — add your weekly classes.'
              : `${lectures.length} lecture${lectures.length === 1 ? '' : 's'} scheduled`}
            {conflicts.size > 0 && (
              <span style={{ color: '#b45309', marginLeft: 8 }}>
                · {conflicts.size} in conflict
              </span>
            )}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn secondary" type="button" onClick={load}>
            <RefreshCw size={15} /> Refresh
          </button>

          {onAdd && (
            <button className="btn" type="button" onClick={onAdd}>
              <Plus size={15} /> Add lecture
            </button>
          )}
        </div>
      </div>

      {conflicts.size > 0 && (
        <div className="tt-conflict-banner">
          <AlertTriangle size={16} />
          Some lectures overlap on the same day. Check the highlighted cards.
        </div>
      )}

      <div className="tt-grid">
        {DISPLAY_DAYS.map((day) => {
          const items = byDay.get(day) || [];

          return (
            <div key={day} className="tt-day">
              <div className="tt-day-head">{DAY_LABELS[day]}</div>

              <div className="tt-day-body">
                {items.length === 0 ? (
                  <div className="tt-empty">Free</div>
                ) : (
                  items.map((lec) => {
                    const course = lec.courses?.[0];
                    const color = course?.color || '#7c5cfc';
                    const isConflict = conflicts.has(lec.id);

                    return (
                      <div
                        key={lec.id}
                        className={`tt-card ${isConflict ? 'conflict' : ''}`}
                        style={{ borderLeftColor: color }}
                      >
                        <div className="tt-card-title">
                          {course?.code || course?.title || 'Lecture'}
                        </div>

                        <div className="tt-card-time">
                          <Clock3 size={12} />
                          {formatTimeLabel(lec.start_time)} –{' '}
                          {formatTimeLabel(lec.end_time)}
                        </div>

                        {lec.venue && (
                          <div className="tt-card-venue">
                            <MapPin size={12} />
                            {lec.venue}
                          </div>
                        )}

                        {isConflict && (
                          <div className="tt-card-warn">Time overlap</div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      <style jsx>{`
        .tt-center {
          text-align: center;
          padding: 40px 12px;
          display: grid;
          gap: 10px;
          justify-items: center;
        }
        .tt-toolbar {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
          align-items: center;
          margin-bottom: 14px;
        }
        .tt-conflict-banner {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 10px 14px;
          border-radius: 12px;
          background: rgba(245, 158, 11, 0.12);
          color: #92400e;
          font-size: 13px;
          margin-bottom: 12px;
        }
        .tt-grid {
          display: grid;
          grid-template-columns: repeat(7, minmax(0, 1fr));
          gap: 8px;
        }
        .tt-day {
          background: #fafafa;
          border: 1px solid #eee;
          border-radius: 14px;
          min-height: 180px;
          overflow: hidden;
        }
        .tt-day-head {
          text-align: center;
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 0.04em;
          padding: 10px 6px;
          background: rgba(124, 92, 252, 0.08);
          color: #5b21b6;
        }
        .tt-day-body {
          padding: 8px;
          display: grid;
          gap: 6px;
        }
        .tt-empty {
          text-align: center;
          font-size: 11px;
          color: #9ca3af;
          padding: 16px 4px;
        }
        .tt-card {
          background: #fff;
          border-radius: 10px;
          border: 1px solid #e5e7eb;
          border-left-width: 4px;
          padding: 8px 9px;
        }
        .tt-card.conflict {
          border-color: #f59e0b;
          background: #fffbeb;
        }
        .tt-card-title {
          font-size: 12px;
          font-weight: 700;
          line-height: 1.3;
          margin-bottom: 4px;
        }
        .tt-card-time,
        .tt-card-venue {
          display: flex;
          align-items: center;
          gap: 4px;
          font-size: 11px;
          color: #6b7280;
          margin-top: 2px;
        }
        .tt-card-warn {
          margin-top: 4px;
          font-size: 10px;
          font-weight: 700;
          color: #b45309;
        }
        .spin {
          animation: spin 0.9s linear infinite;
        }
        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }
        @media (max-width: 900px) {
          .tt-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @media (max-width: 520px) {
          .tt-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
}
