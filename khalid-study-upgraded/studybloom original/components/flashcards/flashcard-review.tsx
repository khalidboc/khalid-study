
'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock3,
  Layers,
  Loader2,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { createClient } from '@/lib/supabase';
import {
  type FlashcardRating,
  type SrsCard,
  scheduleNextReview,
  sortDueCards,
} from '@/lib/srs';

type FlashcardRow = SrsCard & {
  id: string;
  front: string;
  back: string;
  course_id: string;
  options?: unknown;
  correct_answer?: string | null;
  courses?: { title: string; code: string | null }[] | null;
};

type Props = {
  onDone?: () => void;
};

export function FlashcardReview({ onDone }: Props) {
  const [cards, setCards] = useState<FlashcardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [busy, setBusy] = useState(false);
  const [finished, setFinished] = useState(false);
  const [stats, setStats] = useState({ easy: 0, difficult: 0, revise: 0 });

  const loadDue = useCallback(async () => {
    setLoading(true);
    setError('');
    setFinished(false);
    setIndex(0);
    setFlipped(false);
    setStats({ easy: 0, difficult: 0, revise: 0 });

    try {
      const db = createClient();
      const nowIso = new Date().toISOString();

      const { data, error: qError } = await db
        .from('flashcards')
        .select(
          'id, front, back, ease_factor, interval_days, repetitions, due_at, flagged_revision, course_id, options, correct_answer, courses(title, code)'
        )
        .lte('due_at', nowIso)
        .order('due_at', { ascending: true })
        .limit(60);

      if (qError) throw qError;

      const sorted = sortDueCards((data || []) as FlashcardRow[]);
      setCards(sorted);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load due flashcards.'
      );
      setCards([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDue();
  }, [loadDue]);

  const current = cards[index] ?? null;
  const remaining = Math.max(0, cards.length - index);
  const progress = cards.length
    ? Math.round((index / cards.length) * 100)
    : 0;

  const rate = async (rating: FlashcardRating) => {
    if (!current || busy) return;

    setBusy(true);
    setError('');

    try {
      const update = scheduleNextReview(current, rating, new Date());
      const db = createClient();

      const { error: updateError } = await db
        .from('flashcards')
        .update({
          ease_factor: update.ease_factor,
          interval_days: update.interval_days,
          repetitions: update.repetitions,
          due_at: update.due_at,
          flagged_revision: update.flagged_revision,
        })
        .eq('id', current.id);

      if (updateError) throw updateError;

      // Best-effort review log (do not block the flow if this fails).
      await db.from('flashcard_reviews').insert({
        flashcard_id: current.id,
        rating,
      });

      setStats((s) => ({ ...s, [rating]: s[rating] + 1 }));

      const nextIndex = index + 1;

      if (nextIndex >= cards.length) {
        setFinished(true);
      } else {
        setIndex(nextIndex);
        setFlipped(false);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not save rating.'
      );
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="review-shell">
        <div className="review-loading">
          <Loader2 className="spin" size={28} />
          <p>Loading cards that are due…</p>
        </div>
      </div>
    );
  }

  if (error && cards.length === 0) {
    return (
      <div className="review-shell">
        <div className="review-empty">
          <XCircle size={32} />
          <h3>Could not load cards</h3>
          <p className="muted">{error}</p>
          <button className="btn" type="button" onClick={loadDue}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (cards.length === 0 || finished) {
    const total = stats.easy + stats.difficult + stats.revise;

    return (
      <div className="review-shell">
        <div className="review-empty">
          <div className="result-icon">
            <Sparkles size={34} />
          </div>

          <h2>
            {total === 0
              ? 'You are all caught up!'
              : 'Review session complete'}
          </h2>

          <p className="muted">
            {total === 0
              ? 'No flashcards are due right now. Come back later or add new cards.'
              : 'Nice work. Your next review dates have been updated.'}
          </p>

          {total > 0 && (
            <div className="review-stats">
              <div>
                <strong>{stats.easy}</strong>
                <span>Easy</span>
              </div>
              <div>
                <strong>{stats.difficult}</strong>
                <span>Difficult</span>
              </div>
              <div>
                <strong>{stats.revise}</strong>
                <span>Revise</span>
              </div>
            </div>
          )}

          <div className="review-actions">
            <button className="btn" type="button" onClick={loadDue}>
              <RotateCcw size={16} /> Check again
            </button>

            {onDone && (
              <button
                className="btn secondary"
                type="button"
                onClick={onDone}
              >
                Back to cards
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Supabase returns the related course as an array.
  const course = current?.courses?.[0];
  const courseLabel = course?.code || course?.title || 'General';

  return (
    <div className="review-shell">
      <div className="review-header">
        <div className="review-kicker">
          <Layers size={14} /> SPACED REPETITION
        </div>

        <div className="review-progress-meta">
          <span>
            <Clock3 size={14} /> {remaining} left
          </span>
          <span>{progress}%</span>
        </div>
      </div>

      <div className="progress-bar">
        <div
          className="progress-fill"
          style={{ width: `${progress}%` }}
        />
      </div>

      <article className={`review-card ${flipped ? 'is-flipped' : ''}`}>
        <div className="review-card-top">
          <span className="course-chip">{courseLabel}</span>

          {current.flagged_revision && (
            <span className="flag-chip">Needs revision</span>
          )}
        </div>

        <div className="review-face">
          <div className="face-label">
            {flipped ? 'ANSWER' : 'QUESTION'}
          </div>

          <p className="face-text">
            {flipped ? current.back : current.front}
          </p>
        </div>

        {!flipped ? (
          <button
            className="btn secondary reveal-btn"
            type="button"
            onClick={() => setFlipped(true)}
          >
            Reveal answer
          </button>
        ) : (
          <div className="rating-row">
            <button
              className="rate-btn rate-revise"
              type="button"
              disabled={busy}
              onClick={() => rate('revise')}
            >
              <XCircle size={18} />
              Revise
              <small>Again soon</small>
            </button>

            <button
              className="rate-btn rate-hard"
              type="button"
              disabled={busy}
              onClick={() => rate('difficult')}
            >
              <BookOpen size={18} />
              Difficult
              <small>Shorter gap</small>
            </button>

            <button
              className="rate-btn rate-easy"
              type="button"
              disabled={busy}
              onClick={() => rate('easy')}
            >
              <CheckCircle2 size={18} />
              Easy
              <small>Longer gap</small>
            </button>
          </div>
        )}
      </article>

      {error && <p className="review-error">{error}</p>}

      <style jsx>{`
        .review-shell {
          max-width: 640px;
          margin: 0 auto;
          padding: 8px 4px 40px;
        }
        .review-loading,
        .review-empty {
          text-align: center;
          padding: 48px 16px;
          display: grid;
          gap: 12px;
          justify-items: center;
        }
        .review-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 10px;
        }
        .review-kicker {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.06em;
          color: var(--muted, #6b7280);
        }
        .review-progress-meta {
          display: flex;
          gap: 14px;
          font-size: 13px;
          color: var(--muted, #6b7280);
        }
        .review-progress-meta span {
          display: inline-flex;
          align-items: center;
          gap: 4px;
        }
        .progress-bar {
          height: 6px;
          background: rgba(124, 92, 252, 0.12);
          border-radius: 999px;
          overflow: hidden;
          margin-bottom: 20px;
        }
        .progress-fill {
          height: 100%;
          background: linear-gradient(90deg, #7c5cfc, #a78bfa);
          transition: width 0.25s ease;
        }
        .review-card {
          background: var(--card, #fff);
          border: 1px solid rgba(124, 92, 252, 0.12);
          border-radius: 18px;
          padding: 22px 22px 18px;
          box-shadow: 0 10px 30px rgba(15, 23, 42, 0.06);
        }
        .review-card-top {
          display: flex;
          gap: 8px;
          margin-bottom: 16px;
          flex-wrap: wrap;
        }
        .course-chip,
        .flag-chip {
          font-size: 11px;
          font-weight: 700;
          padding: 4px 10px;
          border-radius: 999px;
        }
        .course-chip {
          background: rgba(124, 92, 252, 0.1);
          color: #6d28d9;
        }
        .flag-chip {
          background: rgba(245, 158, 11, 0.12);
          color: #b45309;
        }
        .face-label {
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.08em;
          color: var(--muted, #6b7280);
          margin-bottom: 10px;
        }
        .face-text {
          font-size: 1.25rem;
          line-height: 1.45;
          margin: 0 0 22px;
          white-space: pre-wrap;
          min-height: 4.5em;
        }
        .reveal-btn {
          width: 100%;
        }
        .rating-row {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 10px;
        }
        .rate-btn {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
          padding: 12px 8px;
          border-radius: 14px;
          border: 1px solid transparent;
          font-weight: 700;
          font-size: 13px;
          cursor: pointer;
          background: #f8fafc;
          transition: transform 0.12s ease, background 0.12s ease;
        }
        .rate-btn small {
          font-weight: 500;
          font-size: 10px;
          opacity: 0.75;
        }
        .rate-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        .rate-btn:not(:disabled):hover {
          transform: translateY(-1px);
        }
        .rate-revise {
          background: rgba(239, 68, 68, 0.08);
          color: #b91c1c;
          border-color: rgba(239, 68, 68, 0.15);
        }
        .rate-hard {
          background: rgba(245, 158, 11, 0.1);
          color: #b45309;
          border-color: rgba(245, 158, 11, 0.18);
        }
        .rate-easy {
          background: rgba(16, 185, 129, 0.1);
          color: #047857;
          border-color: rgba(16, 185, 129, 0.18);
        }
        .review-stats {
          display: flex;
          gap: 18px;
          margin: 8px 0 4px;
        }
        .review-stats div {
          display: grid;
          gap: 2px;
          justify-items: center;
        }
        .review-stats strong {
          font-size: 1.4rem;
        }
        .review-stats span {
          font-size: 12px;
          color: var(--muted, #6b7280);
        }
        .review-actions {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
          justify-content: center;
          margin-top: 8px;
        }
        .review-error {
          color: #b91c1c;
          font-size: 13px;
          margin-top: 12px;
          text-align: center;
        }
        .result-icon {
          width: 64px;
          height: 64px;
          border-radius: 999px;
          display: grid;
          place-items: center;
          background: rgba(124, 92, 252, 0.12);
          color: #6d28d9;
          margin-bottom: 4px;
        }
        .spin {
          animation: spin 0.9s linear infinite;
        }
        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }
        @media (max-width: 520px) {
          .rating-row {
            grid-template-columns: 1fr;
          }
          .face-text {
            font-size: 1.1rem;
          }
        }
      `}</style>
    </div>
  );
}
