'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  ClipboardList,
  Clock3,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  NotebookPen,
  Settings,
  Target,
  Bell,
  Layers,
  FileText,
  MessageCircle,
} from 'lucide-react';

import { createClient } from '@/lib/supabase';

const groups = [
  {
    label: 'WORKSPACE',
    items: [
      ['/dashboard', 'Overview', LayoutDashboard],
      ['/courses', 'My courses', BookOpen],
      ['/timetable', 'Timetable', CalendarDays],
      ['/planner', 'Study planner', Target],
      ['/tasks', 'Tasks & assignments', ClipboardList],
    ],
  },
  {
    label: 'LEARNING',
    items: [
      ['/learn/notes', 'My notes', NotebookPen],
      ['/learn/flashcards', 'Flashcards', Layers],
      ['/learn/quizzes', 'Quizzes', GraduationCap],
      ['/study-library', 'AI Study Library', FileText],
      ['/argue-with-femi', 'Argue with Femi', MessageCircle],
      ['/exams', 'Examinations', Clock3],
    ],
  },
  {
    label: 'INSIGHTS',
    items: [
      ['/analytics', 'My progress', ChartNoAxesCombined],
      ['/notifications', 'Notifications', Bell],
      ['/settings', 'Settings', Settings],
    ],
  },
] as const;

export function Sidebar() {
  const path = usePathname();
  const router = useRouter();
  const [dueCount, setDueCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadDue() {
      try {
        const db = createClient();
        const { count, error } = await db
          .from('flashcards')
          .select('id', { count: 'exact', head: true })
          .lte('due_at', new Date().toISOString());

        if (!cancelled && !error) {
          setDueCount(count || 0);
        }
      } catch {
        // Silent — badge is optional enhancement
      }
    }

    loadDue();
    const timer = setInterval(loadDue, 60_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [path]);

  async function signOut() {
    try {
      await createClient().auth.signOut();
    } finally {
      router.push('/login');
      router.refresh();
    }
  }

  return (
    <aside className="sidebar">
      <Link href="/dashboard" className="brand">
        <span className="brand-mark">✿</span>
        <span>Khalid Study</span>
      </Link>

      {groups.map((group) => (
        <div key={group.label} style={{ marginBottom: 20 }}>
          <div className="nav-label">{group.label}</div>

          {group.items.map(([href, label, Icon]) => {
            const active =
              path === href ||
              (href !== '/dashboard' && path.startsWith(`${href}/`));
            const showBadge = href === '/learn/flashcards' && dueCount > 0;

            return (
              <Link
                className={`nav-link ${active ? 'active' : ''}`}
                href={href}
                key={href}
              >
                <Icon size={17} />
                <span style={{ flex: 1 }}>{label}</span>
                {showBadge && (
                  <span
                    className="nav-badge"
                    title={`${dueCount} flashcard${dueCount === 1 ? '' : 's'} due`}
                  >
                    {dueCount > 99 ? '99+' : dueCount}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      ))}

      <div
        style={{
          marginTop: 'auto',
          padding: '14px 12px',
          background: '#f8f6ff',
          borderRadius: 15,
        }}
      >
        <div style={{ fontWeight: 700, fontSize: 12 }}>
          Little steps add up 🌱
        </div>

        <p
          className="muted"
          style={{
            fontSize: 11,
            lineHeight: 1.5,
            margin: '5px 0 0',
          }}
        >
          {dueCount > 0
            ? `${dueCount} flashcard${dueCount === 1 ? '' : 's'} waiting for review.`
            : 'A focused session today is a gift to your future self.'}
        </p>
      </div>

      <button
        onClick={signOut}
        className="nav-link"
        style={{
          border: 0,
          background: 'transparent',
          cursor: 'pointer',
          marginTop: 12,
        }}
      >
        <LogOut size={17} />
        Sign out
      </button>

      <style jsx>{`
        .nav-badge {
          min-width: 20px;
          height: 20px;
          padding: 0 6px;
          border-radius: 999px;
          background: #7c5cfc;
          color: #fff;
          font-size: 11px;
          font-weight: 700;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          line-height: 1;
        }
      `}</style>
    </aside>
  );
}
