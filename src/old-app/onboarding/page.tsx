import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { defaultAcademicSession } from "@/lib/dates";
import { firstName, isProfileComplete, PROFILE_COLUMNS, type Profile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import { OnboardingForm } from "./onboarding-form";

export const metadata: Metadata = { title: "Set up your profile" };

export default async function OnboardingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data } = await supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", user.id).single<Profile>();
  // Cast so the type guard does not narrow `data` to `never` below the redirect.
  if (isProfileComplete(data as Profile | null)) redirect("/dashboard");

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-2xl items-center justify-between p-4 sm:p-6">
        <Logo />
        <ThemeToggle />
      </header>
      <main id="main" className="mx-auto max-w-2xl px-5 pb-16 sm:px-6">
        <div className="mb-8 space-y-2">
          <h1 className="text-3xl font-semibold text-text">Welcome{data ? `, ${firstName(data.full_name)}` : ""}</h1>
          <p className="text-muted">
            Tell us where you study so your dashboard, timetable and countdowns fit your semester.
          </p>
        </div>
        <OnboardingForm userId={user.id} defaultSession={defaultAcademicSession(new Date(), "Africa/Lagos")} />
      </main>
    </div>
  );
}
