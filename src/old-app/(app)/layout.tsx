import { LogOut } from "lucide-react";
import { redirect } from "next/navigation";
import { BottomNav, SidebarNav } from "@/components/app/nav-links";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { isProfileComplete, PROFILE_COLUMNS, type Profile } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "./actions";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", user.id).single<Profile>();
  if (!isProfileComplete(profile)) redirect("/onboarding");

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col justify-between border-r border-border bg-surface p-5 lg:flex">
        <div className="space-y-8">
          <Logo />
          <SidebarNav />
        </div>
        <div className="space-y-3">
          <div className="rounded-xl bg-surface-2 p-3">
            <p className="truncate text-sm font-medium text-text">{profile.full_name}</p>
            <p className="truncate text-xs text-muted">
              {profile.level} level · {profile.department}
            </p>
          </div>
          <div className="flex items-center justify-between">
            <ThemeToggle />
            <form action={signOut}>
              <button
                type="submit"
                className="inline-flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-medium text-muted transition-colors hover:bg-surface-2 hover:text-text"
              >
                <LogOut className="size-4.5" aria-hidden="true" />
                Log out
              </button>
            </form>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="flex items-center justify-between border-b border-border bg-surface px-4 py-3 lg:hidden">
          <Logo />
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <form action={signOut}>
              <button
                type="submit"
                aria-label="Log out"
                className="grid size-10 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-text"
              >
                <LogOut className="size-5" aria-hidden="true" />
              </button>
            </form>
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10">
          {children}
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
