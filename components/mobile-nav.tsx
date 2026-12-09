'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BookOpen,
  ClipboardList,
  Flame,
  LayoutDashboard,
  Library,
} from 'lucide-react';

const items = [
  { href: '/dashboard', label: 'Home', Icon: LayoutDashboard },
  { href: '/courses', label: 'Courses', Icon: BookOpen },
  { href: '/study-library', label: 'Library', Icon: Library },
  { href: '/argue-with-femi', label: 'Femi', Icon: Flame },
  { href: '/tasks', label: 'Tasks', Icon: ClipboardList },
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
            <Icon size={18} />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
