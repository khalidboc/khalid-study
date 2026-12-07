import { BookOpenCheck, CalendarClock, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";

const points = [
  { icon: CalendarClock, text: "A revision timetable built around your lectures and exam dates" },
  { icon: BookOpenCheck, text: "Flashcards, quizzes and notes, organised per course" },
  { icon: ShieldCheck, text: "Your academic records stay private to your account" },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-surface-2 p-12 lg:flex">
        <Logo />
        <div className="max-w-md space-y-8">
          <div className="space-y-3">
            <h2 className="text-4xl font-semibold leading-tight text-text">Plan smarter. Learn better. Achieve more.</h2>
            <p className="text-muted">Your study timetable, revision tools and exam countdowns in one calm place.</p>
          </div>
          <ul className="space-y-4">
            {points.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3 text-[15px] text-text">
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary">
                  <Icon className="size-4.5" aria-hidden="true" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-muted">&copy; {new Date().getFullYear()} StudyBloom</p>
      </aside>

      <div className="flex flex-col">
        <header className="flex items-center justify-between p-4 sm:p-6">
          <Logo className="lg:invisible" />
          <ThemeToggle />
        </header>
        <main id="main" className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-5 pb-12 sm:px-0">
          {children}
        </main>
      </div>
    </div>
  );
}
