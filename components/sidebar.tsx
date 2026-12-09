
'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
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

          {group.items.map(([href, label, Icon]) => (
            <Link
              className={`nav-link ${
                path === href || (href !== '/dashboard' && path.startsWith(`${href}/`))
                  ? 'active'
                  : ''
              }`}
              href={href}
              key={href}
            >
              <Icon size={17} />
              {label}
            </Link>
          ))}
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
          A focused session today is a gift to your future self.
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
    </aside>
  );
}
