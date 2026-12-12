'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BookOpen,
  Layers,
  LayoutDashboard,
  Target,
  CalendarDays,
} from 'lucide-react';

const items = [
  { href: '/dashboard', label: 'Home', Icon: LayoutDashboard },
  { href: '/courses', label: 'Courses', Icon: BookOpen },
  { href: '/learn/flashcards', label: 'Cards', Icon: Layers },
  { href: '/timetable', label: 'Timetable', Icon: CalendarDays },
  { href: '/planner', label: 'Planner', Icon: Target },
];

export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav className="mobile-nav" aria-label="Main navigation">
      {items.map(({ href, label, Icon }) => {
        const active =
          pathname === href ||
          (href !== '/dashboard' && pathname.startsWith(`${href}/`));

        return (
          <Link
            href={href}
            key={href}
            className={active ? 'active' : undefined}
            aria-current={active ? 'page' : undefined}
          >
            <Icon size={20} strokeWidth={active ? 2.4 : 2} />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
