
import { AppShell } from '@/components/app-shell';
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Plus,
  Target,
  ArrowUpRight,
  Sparkles,
  GraduationCap,
  Layers,
  Flame,
} from 'lucide-react';
import Link from 'next/link';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import { greeting, formatDate } from '@/lib/utils';
import {
  studyStreak,
  totalStudyMinutes,
  formatHours,
  dueLabel,
  streakLabel,
} from '@/lib/study-metrics';

export default async function Dashboard() {
  let name = 'Student';
  let courses: any[] = [];
  let tasks: any[] = [];
  let sessions: any[] = [];
  let configured = true;
  let dueCards = 0;
  let streak = 0;
  let studyHoursLabel = '0 h';
  let timezone = 'Africa/Lagos';

  try {
    const db = await createServerSupabaseClient();
    const {
      data: { user },
    } = await db.auth.getUser();

    if (user) {
      const nowIso = new Date().toISOString();

      const [p, c, t, s, due, history] = await Promise.all([
        db.from('profiles')
          .select('full_name, timezone')
          .eq('id', user.id)
          .maybeSingle(),

        db.from('courses')
          .select('id,title,code,color')
          .order('created_at', { ascending: false })
          .limit(4),

        db.from('tasks')
          .select('id,title,due_at,status,priority')
          .neq('status', 'done')
          .order('due_at', { ascending: true })
          .limit(4),

        db.from('study_sessions')
          .select('id,title,starts_at,ends_at,completed_at')
          .gte('starts_at', nowIso)
          .order('starts_at')
          .limit(3),

        db.from('flashcards')
          .select('id', { count: 'exact', head: true })
          .lte('due_at', nowIso),

        db.from('study_sessions')
          .select('starts_at, ends_at, completed_at')
          .not('completed_at', 'is', null)
          .order('starts_at', { ascending: false })
          .limit(120),
      ]);

      name =
        p.data?.full_name ||
        user.user_metadata?.full_name ||
        'Student';
      timezone = p.data?.timezone || 'Africa/Lagos';

      courses = c.data || [];
      tasks = t.data || [];
      sessions = s.data || [];
      dueCards = due.count || 0;

      const historyRows = history.data || [];
      streak = studyStreak(historyRows, new Date(), timezone);
      studyHoursLabel = formatHours(totalStudyMinutes(historyRows));
    }
  } catch {
    configured = false;
  }


  return (
    <AppShell>
      <div style={{ maxWidth: 1250, margin: '0 auto' }}>

        {/* Welcome section */}
        <section
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 20,
            marginBottom: 28,
          }}
        >
          <div>
            <div className="eyebrow">{formatDate(new Date())}</div>

            <h1
              style={{
                fontSize: 30,
                margin: '9px 0 7px',
                fontWeight: 800,
              }}
            >
              {greeting()}, {name.split(' ')[0]} 👋
            </h1>

            <p
              className="muted"
              style={{ fontSize: 13, margin: 0 }}
            >
              Every great achievement starts with a little progress.
            </p>
          </div>

          <Link href="/planner" className="btn">
            <Plus size={16} />
            Plan a study session
          </Link>
        </section>

        {/* Supabase warning */}
        {!configured && (
          <div
            className="card"
            style={{
              padding: 18,
              marginBottom: 20,
              background: '#fff7e6',
              borderColor: '#f4dfad',
            }}
          >
            <b>Connect your Supabase project</b>
            <p
              className="muted"
              style={{ fontSize: 12, margin: '5px 0 0' }}
            >
              Check your Supabase environment variables and setup.
            </p>
          </div>
        )}

        {/* Welcome banner */}
        <section
          style={{
            background: 'linear-gradient(115deg, #7655e8 0%, #9878f1 100%)',
            borderRadius: 22,
            padding: '25px 27px',
            color: '#fff',
            marginBottom: 23,
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          <div style={{ position: 'relative', zIndex: 1, maxWidth: 520 }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                background: 'rgba(255,255,255,.17)',
                padding: '6px 11px',
                borderRadius: 30,
                fontSize: 10,
                fontWeight: 700,
                marginBottom: 13,
              }}
            >
              <Sparkles size={13} />
              YOUR LEARNING JOURNEY
            </div>

            <h2
              style={{
                fontSize: 23,
                margin: '0 0 8px',
                lineHeight: 1.3,
              }}
            >
              Small steps. Big achievements.
            </h2>

            <p
              style={{
                fontSize: 12,
                lineHeight: 1.7,
                color: 'rgba(255,255,255,.85)',
                margin: '0 0 18px',
              }}
            >
              Stay consistent, keep learning and make every study
              session count. Your future self will thank you.
            </p>

            <Link
              href="/study-library"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                background: '#fff',
                color: '#704bd8',
                padding: '10px 14px',
                borderRadius: 11,
                fontSize: 11,
                fontWeight: 800,
              }}
            >
              Explore AI Study Library
              <ArrowUpRight size={14} />
            </Link>
          </div>

          <div
            style={{
              position: 'absolute',
              right: 35,
              top: -38,
              width: 180,
              height: 180,
              borderRadius: '50%',
              background: 'rgba(255,255,255,.09)',
            }}
          />

          <div
            style={{
              position: 'absolute',
              right: 85,
              bottom: -85,
              width: 180,
              height: 180,
              borderRadius: '50%',
              background: 'rgba(255,255,255,.08)',
            }}
          />

          <GraduationCap
            size={95}
            style={{
              position: 'absolute',
              right: 65,
              bottom: 18,
              opacity: 0.18,
            }}
          />
        </section>

        {/* Statistics */}
        <div className="grid-auto" style={{ marginBottom: 23 }}>
          <Stat
            icon={<Flame size={19} />}
            label="Study streak"
            value={String(streak)}
            note={streakLabel(streak)}
            color="#fff4d6"
          />

          <Stat
            icon={<Layers size={19} />}
            label="Flashcards due"
            value={String(dueCards)}
            note={dueLabel(dueCards)}
            color="#eee9ff"
          />

          <Stat
            icon={<Clock3 size={19} />}
            label="Study time logged"
            value={studyHoursLabel}
            note="Completed sessions"
            color="#e2f6ec"
          />

          <Stat
            icon={<CheckCircle2 size={19} />}
            label="Open tasks"
            value={String(tasks.length)}
            note="Still on your list"
            color="#fff0e8"
          />
        </div>

        {dueCards > 0 && (
          <Link
            href="/learn/flashcards"
            className="card"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
              padding: '16px 18px',
              marginBottom: 20,
              textDecoration: 'none',
              background: 'linear-gradient(90deg, #f5f0ff, #fff)',
              borderColor: 'rgba(124, 92, 252, 0.18)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  background: 'rgba(124, 92, 252, 0.12)',
                  display: 'grid',
                  placeItems: 'center',
                  color: '#6d28d9',
                }}
              >
                <Layers size={18} />
              </span>
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>
                  {dueLabel(dueCards)} for review
                </div>
                <p className="muted" style={{ margin: '3px 0 0', fontSize: 12 }}>
                  Spaced repetition works best when you clear due cards daily.
                </p>
              </div>
            </div>
            <span className="btn secondary" style={{ whiteSpace: 'nowrap' }}>
              Review now <ArrowUpRight size={15} />
            </span>
          </Link>
        )}


        {/* Courses and tasks */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 18,
            alignItems: 'stretch',
            marginBottom: 20,
          }}
        >
          <section
            className="card"
            style={{
              padding: 22,
              flex: '1.25 1 340px',
              minWidth: 0,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 13,
              }}
            >
              <div>
                <h2 className="section-title">Your courses</h2>
                <p className="muted" style={{ fontSize: 11, margin: '5px 0 0' }}>
                  Keep up with your learning
                </p>
              </div>

              <Link
                href="/courses"
                style={{
                  fontSize: 11,
                  color: '#7658df',
                  fontWeight: 700,
                }}
              >
                View all <ArrowUpRight size={13} style={{ display: 'inline' }} />
              </Link>
            </div>

            {courses.length ? (
              courses.map((c) => (
                <div className="table-row" key={c.id}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                    }}
                  >
                    <span
                      style={{
                        width: 42,
                        height: 42,
                        borderRadius: 13,
                        background: c.color || '#eee9ff',
                        display: 'grid',
                        placeItems: 'center',
                        color: '#6c50ce',
                        flexShrink: 0,
                      }}
                    >
                      <BookOpen size={18} />
                    </span>

                    <div style={{ minWidth: 0 }}>
                      <b style={{ fontSize: 13 }}>{c.title}</b>
                      <div className="muted" style={{ fontSize: 11, marginTop: 3 }}>
                        {c.code || 'Course'}
                      </div>
                    </div>
                  </div>

                  <Link
                    href="/courses"
                    style={{ color: '#aaa5bb', fontSize: 19 }}
                    aria-label={`View ${c.title}`}
                  >
                    ›
                  </Link>
                </div>
              ))
            ) : (
              <Empty
                text="Your courses will appear here."
                href="/courses"
                action="Add your first course"
              />
            )}
          </section>

          <section
            className="card"
            style={{
              padding: 22,
              flex: '1 1 300px',
              minWidth: 0,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 13,
              }}
            >
                <div>
                  <h2 className="section-title">Tasks to tackle</h2>
                  <p className="muted" style={{ fontSize: 11, margin: '5px 0 0' }}>
                    One step at a time
                  </p>
                </div>

                <Link
                  href="/tasks"
                  style={{
                    fontSize: 11,
                    color: '#7658df',
                    fontWeight: 700,
                  }}
                >
                  See all
                </Link>
            </div>

            {tasks.length ? (
              tasks.map((t) => (
                <div className="table-row" key={t.id}>
                  <div style={{ minWidth: 0 }}>
                    <b style={{ fontSize: 12 }}>{t.title}</b>
                    <div className="muted" style={{ fontSize: 10, marginTop: 4 }}>
                      {t.due_at
                        ? `Due ${new Date(t.due_at).toLocaleDateString()}`
                        : 'No due date'}
                    </div>
                  </div>

                  <span
                    style={{
                      fontSize: 9,
                      padding: '5px 9px',
                      borderRadius: 20,
                      background:
                        t.priority === 'high' ? '#ffe8e2' : '#f1eff8',
                      color:
                        t.priority === 'high' ? '#bb5942' : '#77748b',
                      textTransform: 'capitalize',
                      flexShrink: 0,
                    }}
                  >
                    {t.priority || 'Normal'}
                  </span>
                </div>
              ))
            ) : (
              <Empty
                text="No pending tasks. Nice work!"
                href="/tasks"
                action="Add a task"
              />
            )}
          </section>
        </div>

        {/* Upcoming sessions */}
        <section className="card" style={{ padding: 22 }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
              marginBottom: 12,
            }}
          >
            <div>
              <h2 className="section-title">Coming up next</h2>
              <p className="muted" style={{ fontSize: 11, margin: '5px 0 0' }}>
                Your upcoming study sessions
              </p>
            </div>

            <Link href="/timetable" className="btn secondary">
              Open timetable
            </Link>
          </div>

          {sessions.length ? (
            sessions.map((s) => (
              <div className="table-row" key={s.id}>
                <div
                  style={{
                    display: 'flex',
                    gap: 12,
                    alignItems: 'center',
                    minWidth: 0,
                  }}
                >
                  <span
                    style={{
                      background: '#f0edff',
                      color: '#7658df',
                      padding: 11,
                      borderRadius: 12,
                      flexShrink: 0,
                    }}
                  >
                    <Clock3 size={18} />
                  </span>

                  <div style={{ minWidth: 0 }}>
                    <b style={{ fontSize: 12 }}>{s.title}</b>
                    <div className="muted" style={{ fontSize: 10, marginTop: 4 }}>
                      {new Date(s.starts_at).toLocaleString()}
                    </div>
                  </div>
                </div>

                <span
                  className="muted"
                  style={{ fontSize: 10, flexShrink: 0 }}
                >
                  {Math.round(
                    (new Date(s.ends_at).getTime() -
                      new Date(s.starts_at).getTime()) /
                      60000
                  )}{' '}
                  min
                </span>
              </div>
            ))
          ) : (
            <Empty
              text="Your study sessions will show here."
              href="/planner"
              action="Create a session"
            />
          )}
        </section>

      </div>
    </AppShell>
  );
}

function Stat({
  icon,
  label,
  value,
  note,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  note: string;
  color: string;
}) {
  return (
    <div className="card" style={{ padding: 19 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <span
          className="muted"
          style={{ fontSize: 11, fontWeight: 700 }}
        >
          {label}
        </span>

        <span
          style={{
            background: color,
            padding: 10,
            borderRadius: 12,
            color: '#6e55c5',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          {icon}
        </span>
      </div>

      <div className="stat-number" style={{ marginTop: 13 }}>
        {value}
      </div>

      <div className="muted" style={{ fontSize: 10, marginTop: 4 }}>
        {note}
      </div>
    </div>
  );
}

function Empty({
  text,
  href,
  action,
}: {
  text: string;
  href: string;
  action: string;
}) {
  return (
    <div style={{ padding: '28px 8px', textAlign: 'center' }}>
      <p className="muted" style={{ fontSize: 12 }}>
        {text}
      </p>

      <Link
        href={href}
        style={{
          fontSize: 11,
          color: '#7658df',
          fontWeight: 700,
        }}
      >
        {action} →
      </Link>
    </div>
  );
}
