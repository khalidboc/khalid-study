
import {
  BookOpen,
  CalendarCheck2,
  CalendarX2,
  ClipboardList,
  Clock3,
  Flame,
} from "lucide-react";
import type { Metadata } from "next";

import { Card, EmptyState } from "../../../components/ui/card";
import {
  daysUntil,
  formatLongDate,
  greeting,
} from "../../../lib/dates";
import {
  formatHours,
  studyStreak,
  totalStudyMinutes,
  type SessionRow,
} from "../../../lib/dashboard-stats";
import {
  firstName,
  PROFILE_COLUMNS,
  type Profile,
} from "../../../lib/profile";
import { createClient } from "../../../lib/supabase/server";

export const metadata: Metadata = { title: "Dashboard" };

type Stat = {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
};

export default async function DashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select(PROFILE_COLUMNS)
    .eq("id", user.id)
    .single<Profile>();

  if (!profile) {
    return null;
  }

  const tz = profile.timezone;
  const now = new Date();

  const [sessionsRes, examsRes, tasksRes, coursesRes] = await Promise.all([
    supabase
      .from("study_sessions")
      .select("starts_at, ends_at, completed_at")
      .order("starts_at", { ascending: false })
      .limit(1000),

    supabase
      .from("courses")
      .select("id, code, title, exam_at, color")
      .gte("exam_at", now.toISOString())
      .order("exam_at", { ascending: true })
      .limit(5),

    supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .neq("status", "done"),

    supabase
      .from("courses")
      .select("id", { count: "exact", head: true }),
  ]);

  const sessions = (sessionsRes.data ?? []) as SessionRow[];
  const exams = examsRes.data ?? [];
  const courseCount = coursesRes.count ?? 0;
  const completed = sessions.filter((s) => s.completed_at).length;

  const stats: Stat[] = [
    {
      label: "Study time",
      value: formatHours(totalStudyMinutes(sessions)),
      icon: Clock3,
      tone: "bg-sky-soft text-sky",
    },
    {
      label: "Sessions completed",
      value: String(completed),
      icon: CalendarCheck2,
      tone: "bg-mint-soft text-mint",
    },
    {
      label: "Pending tasks",
      value: String(tasksRes.count ?? 0),
      icon: ClipboardList,
      tone: "bg-sun-soft text-sun",
    },
    {
      label: "Day streak",
      value: String(studyStreak(sessions, now, tz)),
      icon: Flame,
      tone: "bg-coral-soft text-coral",
    },
  ];

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <p className="text-sm text-muted">{formatLongDate(now, tz)}</p>

        <h1 className="text-3xl font-semibold text-text">
          {greeting(now, tz)}, {firstName(profile.full_name)}
        </h1>

        <p className="text-muted">
          {profile.level} level · {profile.current_session} session ·{" "}
          {profile.current_semester === 1 ? "First" : "Second"} semester
        </p>
      </header>

      <section
        aria-label="Your numbers"
        className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4"
      >
        {stats.map(({ label, value, icon: Icon, tone }) => (
          <Card key={label} className="space-y-3 p-4 sm:p-5">
            <span
              className={`grid size-9 place-items-center rounded-xl ${tone}`}
            >
              <Icon className="size-4.5" aria-hidden="true" />
            </span>

            <div>
              <p className="text-2xl font-semibold tabular-nums text-text">
                {value}
              </p>
              <p className="text-sm text-muted">{label}</p>
            </div>
          </Card>
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card aria-labelledby="exams-heading">
          <h2
            id="exams-heading"
            className="mb-3 text-lg font-semibold text-text"
          >
            Upcoming examinations
          </h2>

          {exams.length === 0 ? (
            <EmptyState
              icon={<CalendarX2 className="size-5" />}
              title="No exams on the calendar"
            >
              Add an exam date to a course and the countdown will appear here.
            </EmptyState>
          ) : (
            <ul className="divide-y divide-border">
              {exams.map((c) => {
                const days = daysUntil(new Date(c.exam_at!), now, tz);

                return (
                  <li
                    key={c.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="size-3 shrink-0 rounded-full"
                        style={{ background: c.color }}
                        aria-hidden="true"
                      />

                      <div className="min-w-0">
                        <p className="truncate font-medium text-text">
                          {c.code}
                        </p>
                        <p className="truncate text-sm text-muted">
                          {c.title}
                        </p>
                      </div>
                    </div>

                    <p className="shrink-0 text-sm font-medium tabular-nums text-text">
                      {days === 0
                        ? "Today"
                        : days === 1
                          ? "Tomorrow"
                          : `${days} days`}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card aria-labelledby="start-heading">
          <h2
            id="start-heading"
            className="mb-3 text-lg font-semibold text-text"
          >
            Get started
          </h2>

          {courseCount === 0 ? (
            <EmptyState
              icon={<BookOpen className="size-5" />}
              title="Your courses will live here"
            >
              Course management arrives in the next build phase. Today&apos;s
              study plan, subject progress and recommendations will be
              calculated from the courses and sessions you add.
            </EmptyState>
          ) : (
            <p className="text-sm text-muted">
              You have {courseCount}{" "}
              {courseCount === 1 ? "course" : "courses"}. Study planning arrives
              in a later phase.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}
