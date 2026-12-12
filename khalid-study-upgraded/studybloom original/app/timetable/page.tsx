'use client';

import { useState } from 'react';
import { AppShell } from '@/components/app-shell';
import { RecordManager } from '@/components/record-manager';
import { WeeklyTimetable } from '@/components/timetable/weekly-grid';
import { CalendarDays, List } from 'lucide-react';

type Tab = 'week' | 'manage';

const DAY_OPTIONS = [
  '1', // Mon
  '2',
  '3',
  '4',
  '5',
  '6',
  '0', // Sun
];

export default function TimetablePage() {
  const [tab, setTab] = useState<Tab>('week');

  return (
    <AppShell>
      <div style={{ maxWidth: 1200, margin: '0 auto' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 16,
            flexWrap: 'wrap',
            marginBottom: 20,
          }}
        >
          <div>
            <div className="eyebrow">WORKSPACE</div>
            <h1 style={{ margin: '6px 0 6px', fontSize: 28, fontWeight: 800 }}>
              Timetable
            </h1>
            <p className="muted" style={{ margin: 0, fontSize: 14 }}>
              Weekly lecture grid with overlap detection. Manage entries when you
              need to edit times or venues.
            </p>
          </div>

          <div className="flash-tabs" role="tablist">
            <button
              type="button"
              className={tab === 'week' ? 'tab active' : 'tab'}
              onClick={() => setTab('week')}
            >
              <CalendarDays size={16} />
              Week view
            </button>
            <button
              type="button"
              className={tab === 'manage' ? 'tab active' : 'tab'}
              onClick={() => setTab('manage')}
            >
              <List size={16} />
              Manage lectures
            </button>
          </div>
        </div>

        {tab === 'week' ? (
          <WeeklyTimetable onAdd={() => setTab('manage')} />
        ) : (
          <>
            <div className="card" style={{ padding: 14, marginBottom: 14, fontSize: 13 }}>
              <strong>Day of week:</strong> use{' '}
              <code>0</code> Sunday, <code>1</code> Monday … <code>6</code> Saturday.
              Overlaps are highlighted automatically in Week view.
            </div>
            <RecordManager
              config={{
                title: 'Lecture timetable',
                description: 'Keep your weekly lecture schedule in one place.',
                table: 'lecture_schedules',
                fields: [
                  { name: 'course_id', label: 'Course' },
                  {
                    name: 'day_of_week',
                    label: 'Day (0 Sun – 6 Sat)',
                    type: 'number',
                    required: true,
                    options: DAY_OPTIONS,
                  },
                  {
                    name: 'start_time',
                    label: 'Start time',
                    type: 'time',
                    required: true,
                  },
                  {
                    name: 'end_time',
                    label: 'End time',
                    type: 'time',
                    required: true,
                  },
                  { name: 'venue', label: 'Venue' },
                ],
                columns: ['day_of_week', 'start_time', 'end_time', 'venue'],
                defaults: {},
                empty: 'Add your weekly lectures to see your timetable here.',
              }}
            />
          </>
        )}
      </div>

      <style jsx>{`
        .flash-tabs {
          display: inline-flex;
          gap: 6px;
          padding: 4px;
          background: rgba(124, 92, 252, 0.08);
          border-radius: 12px;
        }
        .tab {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          border: none;
          background: transparent;
          padding: 8px 14px;
          border-radius: 9px;
          font-size: 13px;
          font-weight: 600;
          color: #5b5670;
          cursor: pointer;
        }
        .tab.active {
          background: #fff;
          color: #4c1d95;
          box-shadow: 0 1px 4px rgba(15, 23, 42, 0.08);
        }
      `}</style>
    </AppShell>
  );
}
