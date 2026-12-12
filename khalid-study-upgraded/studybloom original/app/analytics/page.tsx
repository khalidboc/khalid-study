import { AppShell } from '@/components/app-shell';
import {
  BookOpen,
  CalendarDays,
  ClipboardCheck,
  Clock3,
  Flame,
  Layers,
  Target,
} from 'lucide-react';
import Link from 'next/link';
import { createServerSupabaseClient } from '@/lib/supabase-server';
import {
  studyStreak,
  totalStudyMinutes,
  formatHours,
  dueLabel,
  streakLabel,
} from '@/lib/study-metrics';

export default async function AnalyticsPage() {
  let available = true;
  let courseCount = 0;
  let tasksDone = 0;
  let flashcardCount = 0;
  let dueCards = 0;
  let sessionsCompleted = 0;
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

      const [profile, courses, tasks, cards, due, history] = await Promise.all([
        db.from('profiles').select('timezone').eq('id', user.id).maybeSingle(),
        db.from('courses').select('id', { count: 'exact', head: true }),
        db
          .from('tasks')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'done'),
        db.from('flashcards').select('id', { count: 'exact', head: true }),
        db
          .from('flashcards')
          .select('id', { count: 'exact', head: true })
          .lte('due_at', nowIso),
        db
          .from('study_sessions')
          .select('starts_at, ends_at, completed_at')
          .not('completed_at', 'is', null)
          .order('starts_at', { ascending: false })
          .limit(200),
      ]);

      timezone = profile.data?.timezone || 'Africa/Lagos';
      courseCount = courses.count || 0;
      tasksDone = tasks.count || 0;
      flashcardCount = cards.count || 0;
      dueCards = due.count || 0;

      const rows = history.data || [];
      sessionsCompleted = rows.length;
      streak = studyStreak(rows, new Date(), timezone);
      studyHoursLabel = formatHours(totalStudyMinutes(rows));
    }
  } catch {
    available = false;
  }

  const items = [
    {
      label: 'Study streak',
      value: String(streak),
      note: streakLabel(streak),
      Icon: Flame,
      color: '#fff4d6',
    },
    {
      label: 'Study time',
      value: studyHoursLabel,
      note: 'From completed sessions',
      Icon: Clock3,
      color: '#e2f6ec',
    },
    {
      label: 'Flashcards due',
      value: String(dueCards),
      note: dueLabel(dueCards),
      Icon: Layers,
      color: '#eee9ff',
    },
    {
      label: 'Cards in deck',
      value: String(flashcardCount),
      note: 'Total flashcards created',
      Icon: Target,
      color: '#fff0e8',
    },
    {
      label: 'Courses',
      value: String(courseCount),
      note: 'Active learning spaces',
      Icon: BookOpen,
      color: '#e8f1ff',
    },
    {
      label: 'Tasks completed',
      value: String(tasksDone),
      note: 'Assignments finished',
      Icon: ClipboardCheck,
      color: '#f0fdf4',
    },
    {
      label: 'Sessions completed',
      value: String(sessionsCompleted),
      note: 'Marked as done',
      Icon: CalendarDays,
      color: '#fdf2f8',
    },
  ] as const;

  return (
    <AppShell>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <div className="eyebrow">YOUR LEARNING JOURNEY</div>
        <h1 style={{ fontSize: 29, margin: '7px 0' }}>Progress & insights</h1>
        <p className="muted" style={{ fontSize: 13, marginBottom: 22 }}>
          A snapshot of the work you have recorded in Khalid Study. Numbers come
          from your real activity — no fake sample data.
        </p>

        {!available && (
          <div className="card" style={{ padding: 15, marginBottom: 16, fontSize: 12 }}>
            Connect Supabase to load your real progress data.
          </div>
        )}

        <div className="grid-auto">
          {items.map(({ label, value, note, Icon, color }) => (
            <div className="card" key={label} style={{ padding: 20 }}>
              <span
                style={{
                  display: 'inline-grid',
                  placeItems: 'center',
                  padding: 10,
                  borderRadius: 12,
                  background: color,
                }}
              >
                <Icon size={18} />
              </span>
              <div className="stat-number" style={{ marginTop: 13 }}>
                {value}
              </div>
              <div style={{ fontWeight: 700, fontSize: 13, marginTop: 4 }}>
                {label}
              </div>
              <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
                {note}
              </div>
            </div>
          ))}
        </div>

        {dueCards > 0 && (
          <div className="card" style={{ padding: 22, marginTop: 20 }}>
            <h2 className="section-title">Keep your streak healthy</h2>
            <p className="muted" style={{ fontSize: 13, lineHeight: 1.7 }}>
              You currently have <strong>{dueLabel(dueCards).toLowerCase()}</strong>.
              Clearing due cards is one of the fastest ways to protect your study
              streak and lock knowledge in long-term memory.
            </p>
            <Link href="/learn/flashcards" className="btn" style={{ marginTop: 12 }}>
              Review flashcards
            </Link>
          </div>
        )}

        <div className="card" style={{ padding: 22, marginTop: 20 }}>
          <h2 className="section-title">How these numbers are calculated</h2>
          <p className="muted" style={{ fontSize: 13, lineHeight: 1.7 }}>
            Streak counts consecutive calendar days (in your profile timezone)
            with at least one completed study session. Study time only includes
            sessions you marked complete. Flashcards due uses the spaced
            repetition schedule updated when you rate cards.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
