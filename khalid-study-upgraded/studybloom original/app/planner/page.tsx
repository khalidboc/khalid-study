'use client';

import { useEffect, useState } from 'react';
import { AppShell } from '@/components/app-shell';
import { RecordManager } from '@/components/record-manager';
import { createClient } from '@/lib/supabase';
import { suggestStudySessions, type CourseLite } from '@/lib/planner';
import {
  CalendarDays,
  Loader2,
  Sparkles,
  List,
  CheckCircle2,
} from 'lucide-react';

type Tab = 'suggest' | 'manage';

export default function PlannerPage() {
  const [tab, setTab] = useState<Tab>('suggest');
  const [courses, setCourses] = useState<CourseLite[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [preview, setPreview] = useState<ReturnType<typeof suggestStudySessions>>([]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const db = createClient();
        const { data, error: qError } = await db
          .from('courses')
          .select('id, title, code, difficulty, exam_at')
          .order('exam_at', { ascending: true, nullsFirst: false });

        if (qError) throw qError;
        if (!cancelled) {
          const list = (data || []) as CourseLite[];
          setCourses(list);
          setPreview(suggestStudySessions(list, { days: 5, sessionMinutes: 50 }));
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not load courses.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function applySuggestions() {
    if (!preview.length || busy) return;
    setBusy(true);
    setError('');
    setMessage('');

    try {
      const db = createClient();
      const rows = preview.map((s) => ({
        title: s.title,
        course_id: s.course_id,
        kind: s.kind === 'revision' ? 'personal_study' : s.kind,
        starts_at: s.starts_at,
        ends_at: s.ends_at,
        priority: s.priority,
        generated_by_planner: true,
      }));

      const { error: insertError } = await db.from('study_sessions').insert(rows);
      if (insertError) throw insertError;

      setMessage(
        `Added ${rows.length} study session${rows.length === 1 ? '' : 's'} to your planner.`,
      );
      setTab('manage');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save sessions.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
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
              Study planner
            </h1>
            <p className="muted" style={{ margin: 0, fontSize: 14 }}>
              Rule-based suggestions from your courses and exam dates — then edit
              anything by hand.
            </p>
          </div>

          <div className="flash-tabs" role="tablist">
            <button
              type="button"
              className={tab === 'suggest' ? 'tab active' : 'tab'}
              onClick={() => setTab('suggest')}
            >
              <Sparkles size={16} />
              Suggest plan
            </button>
            <button
              type="button"
              className={tab === 'manage' ? 'tab active' : 'tab'}
              onClick={() => setTab('manage')}
            >
              <List size={16} />
              Manage sessions
            </button>
          </div>
        </div>

        {tab === 'suggest' ? (
          <div>
            {loading ? (
              <div className="card" style={{ padding: 28, textAlign: 'center' }}>
                <Loader2 className="spin" size={24} />
                <p className="muted" style={{ marginTop: 10 }}>
                  Building suggestions…
                </p>
              </div>
            ) : courses.length === 0 ? (
              <div className="card" style={{ padding: 28 }}>
                <h3 style={{ marginTop: 0 }}>Add courses first</h3>
                <p className="muted" style={{ fontSize: 14 }}>
                  The planner ranks courses by exam date and difficulty. Create at
                  least one course, then come back for suggestions.
                </p>
                <a href="/courses" className="btn" style={{ marginTop: 8 }}>
                  Go to courses
                </a>
              </div>
            ) : (
              <>
                <div className="card" style={{ padding: 20, marginBottom: 16 }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 12,
                      flexWrap: 'wrap',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700 }}>
                        Suggested sessions (next few evenings)
                      </div>
                      <p className="muted" style={{ margin: '4px 0 0', fontSize: 13 }}>
                        Priority goes to nearer exams and harder courses. You can
                        edit or delete anything after saving.
                      </p>
                    </div>
                    <button
                      className="btn"
                      type="button"
                      disabled={busy || preview.length === 0}
                      onClick={applySuggestions}
                    >
                      {busy ? (
                        <>
                          <Loader2 className="spin" size={16} /> Saving…
                        </>
                      ) : (
                        <>
                          <CheckCircle2 size={16} /> Add to planner
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {error && (
                  <div
                    className="card"
                    style={{
                      padding: 14,
                      marginBottom: 12,
                      background: '#fef2f2',
                      borderColor: '#fecaca',
                      color: '#991b1b',
                      fontSize: 13,
                    }}
                  >
                    {error}
                  </div>
                )}
                {message && (
                  <div
                    className="card"
                    style={{
                      padding: 14,
                      marginBottom: 12,
                      background: '#ecfdf5',
                      borderColor: '#a7f3d0',
                      color: '#065f46',
                      fontSize: 13,
                    }}
                  >
                    {message}
                  </div>
                )}

                <div style={{ display: 'grid', gap: 10 }}>
                  {preview.map((s, i) => (
                    <div
                      key={`${s.course_id}-${s.starts_at}-${i}`}
                      className="card"
                      style={{
                        padding: '14px 16px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 12,
                        flexWrap: 'wrap',
                        alignItems: 'center',
                      }}
                    >
                      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                        <span
                          style={{
                            width: 38,
                            height: 38,
                            borderRadius: 11,
                            background: 'rgba(124, 92, 252, 0.1)',
                            display: 'grid',
                            placeItems: 'center',
                            color: '#6d28d9',
                          }}
                        >
                          <CalendarDays size={17} />
                        </span>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: 14 }}>{s.title}</div>
                          <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
                            {new Date(s.starts_at).toLocaleString(undefined, {
                              weekday: 'short',
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}{' '}
                            · {s.priority} priority
                          </div>
                        </div>
                      </div>
                      <span
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          padding: '4px 10px',
                          borderRadius: 999,
                          background:
                            s.kind === 'revision'
                              ? 'rgba(245, 158, 11, 0.12)'
                              : 'rgba(16, 185, 129, 0.1)',
                          color: s.kind === 'revision' ? '#b45309' : '#047857',
                        }}
                      >
                        {s.kind === 'revision' ? 'Revision' : 'Study'}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        ) : (
          <RecordManager
            config={{
              title: 'Study sessions',
              description:
                'Create focused study sessions and protect time for revision.',
              table: 'study_sessions',
              fields: [
                { name: 'title', label: 'Session title', required: true },
                { name: 'course_id', label: 'Course' },
                {
                  name: 'kind',
                  label: 'Session type',
                  options: [
                    'personal_study',
                    'assignment',
                    'group_study',
                    'examination',
                  ],
                },
                {
                  name: 'starts_at',
                  label: 'Starts',
                  type: 'datetime-local',
                  required: true,
                },
                {
                  name: 'ends_at',
                  label: 'Ends',
                  type: 'datetime-local',
                  required: true,
                },
                {
                  name: 'priority',
                  label: 'Priority',
                  options: ['low', 'medium', 'high'],
                },
              ],
              columns: ['kind', 'starts_at', 'priority'],
              defaults: { kind: 'personal_study', priority: 'medium' },
              empty: 'Schedule your first focused study session.',
            }}
          />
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
        .spin {
          animation: spin 0.9s linear infinite;
        }
        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </AppShell>
  );
}
