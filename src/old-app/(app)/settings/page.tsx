import type { Metadata } from "next";
import { Card } from "@/components/ui/card";
import { PROFILE_COLUMNS, type Profile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: p } = await supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", user!.id).single<Profile>();

  const rows: Array<[string, string]> = [
    ["Full name", p!.full_name],
    ["Email", user!.email ?? ""],
    ["University", p!.university_name ?? ""],
    ["Faculty", p!.faculty ?? ""],
    ["Department", p!.department ?? ""],
    ["Level", `${p!.level} level`],
    ["Academic session", p!.current_session ?? ""],
    ["Semester", p!.current_semester === 1 ? "First" : "Second"],
    ["Time zone", p!.timezone],
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold text-text">Settings</h1>
      <Card>
        <h2 className="mb-3 text-lg font-semibold text-text">Your profile</h2>
        <dl className="divide-y divide-border">
          {rows.map(([k, v]) => (
            <div key={k} className="grid gap-1 py-3 sm:grid-cols-[180px_1fr]">
              <dt className="text-sm text-muted">{k}</dt>
              <dd className="text-sm font-medium text-text">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm text-muted">Editing your profile and deleting your account arrive in the next phase.</p>
      </Card>
    </div>
  );
}
