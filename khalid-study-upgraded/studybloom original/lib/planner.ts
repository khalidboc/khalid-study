/**
 * Deterministic study planner helpers.
 * No AI required — rule-based scheduling from courses, exams and free windows.
 */

export type CourseLite = {
  id: string;
  title: string;
  code: string | null;
  difficulty?: number | null;
  exam_at?: string | null;
};

export type SuggestedSession = {
  title: string;
  course_id: string;
  kind: 'personal_study' | 'revision' | 'assignment';
  starts_at: string; // ISO
  ends_at: string; // ISO
  priority: 'low' | 'medium' | 'high';
  generated_by_planner: true;
};

function atLocalHour(base: Date, hour: number, minute = 0): Date {
  const d = new Date(base);
  d.setHours(hour, minute, 0, 0);
  return d;
}

function addDays(d: Date, days: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + days);
  return x;
}

function iso(d: Date): string {
  return d.toISOString();
}

/**
 * Suggest focused evening sessions for the next few days.
 * Priority goes to courses with nearer exam dates / higher difficulty.
 */
export function suggestStudySessions(
  courses: CourseLite[],
  options?: {
    days?: number;
    sessionMinutes?: number;
    preferredStartHour?: number; // local hour, default 17
    now?: Date;
  },
): SuggestedSession[] {
  if (!courses.length) return [];

  const days = options?.days ?? 5;
  const sessionMinutes = options?.sessionMinutes ?? 50;
  const startHour = options?.preferredStartHour ?? 17;
  const now = options?.now ?? new Date();

  const ranked = [...courses].sort((a, b) => {
    const aExam = a.exam_at ? new Date(a.exam_at).getTime() : Number.POSITIVE_INFINITY;
    const bExam = b.exam_at ? new Date(b.exam_at).getTime() : Number.POSITIVE_INFINITY;
    if (aExam !== bExam) return aExam - bExam;
    return (b.difficulty || 3) - (a.difficulty || 3);
  });

  const suggestions: SuggestedSession[] = [];
  let courseIndex = 0;

  for (let dayOffset = 0; dayOffset < days; dayOffset++) {
    const day = addDays(now, dayOffset);
    // Skip pure past times on day 0 if evening already passed
    const start = atLocalHour(day, startHour, 0);
    if (start.getTime() <= now.getTime()) {
      // try a later slot same day, else skip
      const later = atLocalHour(day, Math.max(startHour, now.getHours() + 1), 0);
      if (later.getDate() !== day.getDate() || later.getTime() <= now.getTime()) {
        continue;
      }
      start.setTime(later.getTime());
    }

    const course = ranked[courseIndex % ranked.length];
    courseIndex += 1;

    const end = new Date(start.getTime() + sessionMinutes * 60_000);
    const examSoon =
      course.exam_at &&
      new Date(course.exam_at).getTime() - now.getTime() < 14 * 86_400_000;

    suggestions.push({
      title: examSoon
        ? `Revision: ${course.code || course.title}`
        : `Study: ${course.code || course.title}`,
      course_id: course.id,
      kind: examSoon ? 'revision' : 'personal_study',
      starts_at: iso(start),
      ends_at: iso(end),
      priority: examSoon || (course.difficulty || 3) >= 4 ? 'high' : 'medium',
      generated_by_planner: true,
    });
  }

  return suggestions;
}
