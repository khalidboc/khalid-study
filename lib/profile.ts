export type Profile = {
  id: string;
  full_name: string;
  university_name: string | null;
  faculty: string | null;
  department: string | null;
  level: number | null;
  current_session: string | null;
  current_semester: number | null;
  timezone: string;
};

export const PROFILE_COLUMNS =
  "id, full_name, university_name, faculty, department, level, current_session, current_semester, timezone";

/** A profile counts as set up once the academic details collected at onboarding are present. */
export function isProfileComplete(p: Profile | null | undefined): p is Profile {
  return Boolean(
    p && p.university_name && p.faculty && p.department && p.level && p.current_session && p.current_semester,
  );
}

export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? fullName;
}
