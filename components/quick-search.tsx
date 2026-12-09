
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X } from 'lucide-react';

const searchItems = [
  { title: 'Dashboard', href: '/dashboard', keywords: 'home overview' },
  { title: 'Courses', href: '/courses', keywords: 'subjects classes' },
  { title: 'Study Library', href: '/study-library', keywords: 'documents pdf materials' },
  { title: 'Flashcards', href: '/learn/flashcards', keywords: 'cards revision memory' },
  { title: 'Quizzes', href: '/learn/quizzes', keywords: 'tests questions assessment' },
  { title: 'Notes', href: '/learn/notes', keywords: 'study notes' },
  { title: 'Exams', href: '/exams', keywords: 'examination' },
  { title: 'Tasks', href: '/tasks', keywords: 'assignments to do' },
  { title: 'Planner', href: '/planner', keywords: 'planning schedule' },
  { title: 'Timetable', href: '/timetable', keywords: 'calendar lessons' },
  { title: 'Analytics', href: '/analytics', keywords: 'performance progress scores' },
  { title: 'Notifications', href: '/notifications', keywords: 'alerts updates' },
  { title: 'Settings', href: '/settings', keywords: 'account profile preferences' },
];

export function QuickSearch() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    function shortcut(event: globalThis.KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((current) => !current);
      }

      if (event.key === 'Escape') {
        setOpen(false);
      }
    }

    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);

  const filteredItems = searchItems.filter((item) => {
    const searchText = `${item.title} ${item.keywords}`.toLowerCase();
    return searchText.includes(query.toLowerCase().trim());
  });

  function navigate(href: string) {
    setOpen(false);
    setQuery('');
    router.push(href);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-500 transition hover:border-gray-300 hover:bg-gray-50"
        aria-label="Open quick search"
      >
        <Search size={17} />
        <span>Search</span>
        <kbd className="hidden rounded border bg-gray-50 px-1.5 py-0.5 text-xs sm:inline">
          Ctrl K
        </kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-start justify-center bg-black/50 px-4 pt-[15vh]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Quick search"
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b px-4">
              <Search size={20} className="text-gray-400" />
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search pages and features..."
                className="min-w-0 flex-1 py-4 text-sm outline-none"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
                aria-label="Close search"
              >
                <X size={18} />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              {filteredItems.length > 0 ? (
                filteredItems.map((item) => (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => navigate(item.href)}
                    className="flex w-full items-center rounded-xl px-4 py-3 text-left text-sm transition hover:bg-gray-100"
                  >
                    <span className="font-medium text-gray-800">{item.title}</span>
                    <span className="ml-auto text-xs text-gray-400">Open</span>
                  </button>
                ))
              ) : (
                <p className="px-4 py-8 text-center text-sm text-gray-500">
                  No matching pages found.
                </p>
              )}
            </div>

            <div className="border-t bg-gray-50 px-4 py-3 text-xs text-gray-500">
              Press Escape to close
            </div>
          </div>
        </div>
      )}
    </>
  );
}
