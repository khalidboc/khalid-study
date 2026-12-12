
import Link from 'next/link';
import { Bell } from 'lucide-react';
import { Sidebar } from './sidebar';
import { QuickSearch } from './quick-search';
import { MobileNav } from './mobile-nav';

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-shell">
      <Sidebar />

      <main className="main-area">
        <div className="mobile-head">
          <Link href="/dashboard" className="brand" style={{ padding: 0 }}>
            <span className="brand-mark">✿</span>
            <span>Khalid Study</span>
          </Link>

          <Link
            href="/notifications"
            className="btn secondary"
            aria-label="Notifications"
          >
            <Bell size={17} />
          </Link>
        </div>

        <header className="topbar">
          <div>
            <div className="eyebrow">YOUR PERSONAL STUDY SPACE</div>
            <div
              style={{
                fontSize: 13,
                color: '#8b879e',
                marginTop: 6,
              }}
            >
              Learn smarter. Grow every day.
            </div>
          </div>

          <div
            className="desktop-only"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
            }}
          >
<QuickSearch />

            <Link
              href="/notifications"
              className="btn ghost"
              aria-label="Notifications"
            >
              <Bell size={17} />
            </Link>
          </div>
        </header>

        {children}

        <MobileNav />
      </main>
    </div>
  );
}
