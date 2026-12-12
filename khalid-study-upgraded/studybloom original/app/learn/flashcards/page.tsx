'use client';

import { useState } from 'react';
import { AppShell } from '@/components/app-shell';
import { RecordManager } from '@/components/record-manager';
import { FlashcardReview } from '@/components/flashcards/flashcard-review';
import { List, Sparkles } from 'lucide-react';

type Tab = 'review' | 'manage';

export default function FlashcardsPage() {
  const [tab, setTab] = useState<Tab>('review');

  return (
    <AppShell>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 16,
            flexWrap: 'wrap',
            marginBottom: 20,
          }}
        >
          <div>
            <div className="eyebrow">LEARNING</div>
            <h1 style={{ margin: '6px 0 6px', fontSize: 28, fontWeight: 800 }}>
              Flashcards
            </h1>
            <p className="muted" style={{ margin: 0, fontSize: 14 }}>
              Active recall with spaced repetition. Review what is due, then manage your deck.
            </p>
          </div>

          <div className="flash-tabs" role="tablist" aria-label="Flashcard modes">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'review'}
              className={tab === 'review' ? 'tab active' : 'tab'}
              onClick={() => setTab('review')}
            >
              <Sparkles size={16} />
              Review due
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'manage'}
              className={tab === 'manage' ? 'tab active' : 'tab'}
              onClick={() => setTab('manage')}
            >
              <List size={16} />
              Manage cards
            </button>
          </div>
        </div>

        {tab === 'review' ? (
          <FlashcardReview onDone={() => setTab('manage')} />
        ) : (
          <RecordManager
            config={{
              title: 'Flashcards',
              description: 'Create question-and-answer cards for active recall.',
              table: 'flashcards',
              fields: [
                { name: 'course_id', label: 'Course', required: true },
                {
                  name: 'front',
                  label: 'Question / front',
                  required: true,
                  type: 'textarea',
                },
                {
                  name: 'back',
                  label: 'Answer / back',
                  required: true,
                  type: 'textarea',
                },
              ],
              columns: ['front', 'due_at', 'repetitions'],
              defaults: {
                ease_factor: 2.5,
                interval_days: 0,
                repetitions: 0,
                flagged_revision: false,
              },
              empty: 'Build your first flashcard set to practise active recall.',
            }}
          />
        )}
      </div>

      <style jsx>{`
        .flash-tabs {
          display: inline-flex;
          gap: 6px;
          padding: 4px;
          background: rgba(124, 92, 252, 0.08);
          border-radius: 12px;
        }
        .tab {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          border: none;
          background: transparent;
          padding: 8px 14px;
          border-radius: 9px;
          font-size: 13px;
          font-weight: 600;
          color: #5b5670;
          cursor: pointer;
        }
        .tab.active {
          background: #fff;
          color: #4c1d95;
          box-shadow: 0 1px 4px rgba(15, 23, 42, 0.08);
        }
      `}</style>
    </AppShell>
  );
}

