'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Loader2,
  Shield,
  Trophy,
  XCircle,
} from 'lucide-react';
import { createClient } from '@/lib/supabase';

type Question = {
  id: string;
  kind: 'multiple_choice' | 'true_false' | 'short_answer';
  prompt: string;
  options: string[] | null;
  position: number;
};

type QuizMeta = {
  id: string;
  title: string;
  time_limit_seconds: number | null;
  exam_mode: boolean;
  course_id: string;
};

type ResultRow = {
  question_id: string;
  given: string | null;
  correct: boolean;
  correct_answer: string;
  explanation: string | null;
};

type Props = {
  quizId: string;
  onExit: () => void;
};

function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function QuizExam({ quizId, onExit }: Props) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [quiz, setQuiz] = useState<QuizMeta | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [index, setIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [finished, setFinished] = useState(false);
  const [score, setScore] = useState<{ score: number; total: number; results: ResultRow[] } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const db = createClient();

      const { data: quizRow, error: quizError } = await db
        .from('quizzes')
        .select('id, title, time_limit_seconds, exam_mode, course_id')
        .eq('id', quizId)
        .maybeSingle();

      if (quizError) throw quizError;
      if (!quizRow) throw new Error('Quiz not found.');

      // Select only non-answer columns (RLS also blocks answer key columns)
      const { data: qs, error: qError } = await db
        .from('quiz_questions')
        .select('id, kind, prompt, options, position')
        .eq('quiz_id', quizId)
        .order('position', { ascending: true });

      if (qError) throw qError;

      const list = (qs || []).map((q: any) => ({
        id: q.id,
        kind: q.kind,
        prompt: q.prompt,
        options: Array.isArray(q.options) ? (q.options as string[]) : null,
        position: q.position ?? 0,
      })) as Question[];

      if (!list.length) {
        throw new Error('This quiz has no questions yet. Add questions before starting.');
      }

      // Start attempt
      const { data: attempt, error: attemptError } = await db
        .from('quiz_attempts')
        .insert({ quiz_id: quizId })
        .select('id')
        .single();

      if (attemptError) throw attemptError;

      setQuiz(quizRow as QuizMeta);
      setQuestions(list);
      setAttemptId(attempt.id);
      setAnswers({});
      setIndex(0);
      setFinished(false);
      setScore(null);
      setSecondsLeft(
        quizRow.time_limit_seconds && quizRow.time_limit_seconds > 0
          ? quizRow.time_limit_seconds
          : null,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start quiz.');
    } finally {
      setLoading(false);
    }
  }, [quizId]);

  useEffect(() => {
    load();
  }, [load]);

  const submit = useCallback(async () => {
    if (!attemptId || submitting || finished) return;
    setSubmitting(true);
    setError('');

    try {
      const db = createClient();
      const { data, error: rpcError } = await db.rpc('submit_quiz_attempt', {
        p_attempt_id: attemptId,
        p_answers: answers,
      });

      if (rpcError) throw rpcError;

      const payload = data as {
        score: number;
        total: number;
        results: ResultRow[];
      };

      setScore({
        score: payload.score ?? 0,
        total: payload.total ?? questions.length,
        results: payload.results || [],
      });
      setFinished(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit attempt.');
    } finally {
      setSubmitting(false);
    }
  }, [attemptId, answers, submitting, finished, questions.length]);

  // Timer
  useEffect(() => {
    if (secondsLeft === null || finished || loading) return;
    if (secondsLeft <= 0) {
      submit();
      return;
    }
    const t = setTimeout(() => setSecondsLeft((s) => (s === null ? s : s - 1)), 1000);
    return () => clearTimeout(t);
  }, [secondsLeft, finished, loading, submit]);

  const current = questions[index] ?? null;
  const answeredCount = useMemo(
    () => questions.filter((q) => answers[q.id] !== undefined && answers[q.id] !== '').length,
    [questions, answers],
  );

  const setAnswer = (value: string) => {
    if (!current || finished) return;
    setAnswers((prev) => ({ ...prev, [current.id]: value }));
  };

  if (loading) {
    return (
      <div className="exam-shell">
        <div className="exam-center">
          <Loader2 className="spin" size={28} />
          <p>Preparing exam session…</p>
        </div>
      </div>
    );
  }

  if (error && !quiz) {
    return (
      <div className="exam-shell">
        <div className="exam-center">
          <XCircle size={32} />
          <h3>Could not start</h3>
          <p className="muted">{error}</p>
          <button className="btn" type="button" onClick={onExit}>
            Back to quizzes
          </button>
        </div>
      </div>
    );
  }

  if (finished && score) {
    const pct = score.total ? Math.round((score.score / score.total) * 100) : 0;
    return (
      <div className="exam-shell">
        <div className="exam-center result">
          <div className="result-icon">
            <Trophy size={34} />
          </div>
          <h2>{quiz?.exam_mode ? 'Exam submitted' : 'Quiz complete'}</h2>
          <div className="score-circle">
            <strong>{pct}%</strong>
            <span>
              {score.score} / {score.total}
            </span>
          </div>

          {!quiz?.exam_mode && score.results?.length > 0 && (
            <div className="review-list">
              {score.results.map((r, i) => (
                <div key={r.question_id} className={`review-item ${r.correct ? 'ok' : 'bad'}`}>
                  <div className="review-head">
                    {r.correct ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                    <span>Question {i + 1}</span>
                  </div>
                  <p className="muted" style={{ fontSize: 13, margin: '4px 0' }}>
                    Your answer: {r.given || '—'}
                  </p>
                  {!r.correct && (
                    <p style={{ fontSize: 13, margin: 0 }}>
                      Correct: <strong>{r.correct_answer}</strong>
                    </p>
                  )}
                  {r.explanation && (
                    <p className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                      {r.explanation}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {quiz?.exam_mode && (
            <p className="muted" style={{ fontSize: 13, maxWidth: 360 }}>
              Exam mode hides the full answer key on this screen. Your score has been saved.
            </p>
          )}

          <button className="btn" type="button" onClick={onExit}>
            Back to quizzes
          </button>
        </div>
      </div>
    );
  }

  if (!current) return null;

  const timerUrgent = secondsLeft !== null && secondsLeft <= 60;

  return (
    <div className="exam-shell">
      <div className="exam-top">
        <div>
          <div className="exam-kicker">
            {quiz?.exam_mode ? (
              <>
                <Shield size={13} /> EXAM MODE
              </>
            ) : (
              <>PRACTICE QUIZ</>
            )}
          </div>
          <h2 style={{ margin: '4px 0 0', fontSize: 18 }}>{quiz?.title}</h2>
        </div>
        <div className="exam-meta">
          {secondsLeft !== null && (
            <span className={`timer ${timerUrgent ? 'urgent' : ''}`}>
              <Clock3 size={15} />
              {formatTime(secondsLeft)}
            </span>
          )}
          <span className="muted" style={{ fontSize: 13 }}>
            {answeredCount}/{questions.length} answered
          </span>
        </div>
      </div>

      <div className="progress-bar">
        <div
          className="progress-fill"
          style={{ width: `${((index + 1) / questions.length) * 100}%` }}
        />
      </div>

      <article className="exam-card">
        <div className="q-label">
          Question {index + 1} of {questions.length}
          {quiz?.exam_mode && ' · no going back after submit'}
        </div>
        <p className="q-prompt">{current.prompt}</p>

        {current.kind === 'multiple_choice' && current.options && (
          <div className="options">
            {current.options.map((opt) => {
              const selected = answers[current.id] === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  className={`option ${selected ? 'selected' : ''}`}
                  onClick={() => setAnswer(opt)}
                >
                  <span className="option-letter">{opt.slice(0, 1)}</span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>
        )}

        {current.kind === 'true_false' && (
          <div className="options">
            {['True', 'False'].map((opt) => {
              const selected = (answers[current.id] || '').toLowerCase() === opt.toLowerCase();
              return (
                <button
                  key={opt}
                  type="button"
                  className={`option ${selected ? 'selected' : ''}`}
                  onClick={() => setAnswer(opt)}
                >
                  {opt}
                </button>
              );
            })}
          </div>
        )}

        {current.kind === 'short_answer' && (
          <input
            className="short-input"
            value={answers[current.id] || ''}
            onChange={(e) => setAnswer(e.target.value)}
            placeholder="Type your answer"
          />
        )}
      </article>

      {error && <p className="exam-error">{error}</p>}

      <div className="exam-nav">
        <button
          type="button"
          className="btn secondary"
          disabled={index === 0 || Boolean(quiz?.exam_mode)}
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          title={quiz?.exam_mode ? 'Exam mode does not allow going back' : undefined}
        >
          <ChevronLeft size={16} /> Previous
        </button>

        {index < questions.length - 1 ? (
          <button
            type="button"
            className="btn"
            onClick={() => setIndex((i) => Math.min(questions.length - 1, i + 1))}
          >
            Next <ChevronRight size={16} />
          </button>
        ) : (
          <button
            type="button"
            className="btn"
            disabled={submitting}
            onClick={submit}
          >
            {submitting ? (
              <>
                <Loader2 className="spin" size={16} /> Submitting…
              </>
            ) : (
              <>
                <CheckCircle2 size={16} /> Submit
              </>
            )}
          </button>
        )}
      </div>

      <style jsx>{`
        .exam-shell {
          max-width: 720px;
          margin: 0 auto;
          padding: 8px 4px 40px;
        }
        .exam-center {
          text-align: center;
          padding: 48px 16px;
          display: grid;
          gap: 12px;
          justify-items: center;
        }
        .exam-top {
          display: flex;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
          margin-bottom: 10px;
        }
        .exam-kicker {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.06em;
          color: #6d28d9;
        }
        .exam-meta {
          display: flex;
          align-items: center;
          gap: 14px;
        }
        .timer {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
          background: rgba(124, 92, 252, 0.1);
          color: #5b21b6;
          padding: 6px 10px;
          border-radius: 999px;
          font-size: 13px;
        }
        .timer.urgent {
          background: rgba(239, 68, 68, 0.12);
          color: #b91c1c;
        }
        .progress-bar {
          height: 6px;
          background: rgba(124, 92, 252, 0.12);
          border-radius: 999px;
          overflow: hidden;
          margin-bottom: 18px;
        }
        .progress-fill {
          height: 100%;
          background: linear-gradient(90deg, #7c5cfc, #a78bfa);
          transition: width 0.2s ease;
        }
        .exam-card {
          background: var(--card, #fff);
          border: 1px solid rgba(124, 92, 252, 0.12);
          border-radius: 18px;
          padding: 22px;
          box-shadow: 0 10px 30px rgba(15, 23, 42, 0.05);
        }
        .q-label {
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 0.06em;
          color: #6b7280;
          margin-bottom: 10px;
        }
        .q-prompt {
          font-size: 1.15rem;
          line-height: 1.5;
          margin: 0 0 18px;
          white-space: pre-wrap;
        }
        .options {
          display: grid;
          gap: 8px;
        }
        .option {
          display: flex;
          align-items: center;
          gap: 10px;
          text-align: left;
          padding: 12px 14px;
          border-radius: 12px;
          border: 1px solid #e5e7eb;
          background: #fafafa;
          cursor: pointer;
          font-size: 14px;
        }
        .option.selected {
          border-color: #7c5cfc;
          background: rgba(124, 92, 252, 0.08);
        }
        .option-letter {
          width: 26px;
          height: 26px;
          border-radius: 8px;
          background: #fff;
          border: 1px solid #e5e7eb;
          display: grid;
          place-items: center;
          font-weight: 700;
          font-size: 12px;
        }
        .short-input {
          width: 100%;
          padding: 12px 14px;
          border-radius: 12px;
          border: 1px solid #e5e7eb;
          font-size: 15px;
        }
        .exam-nav {
          display: flex;
          justify-content: space-between;
          gap: 10px;
          margin-top: 16px;
        }
        .exam-error {
          color: #b91c1c;
          font-size: 13px;
          margin-top: 10px;
          text-align: center;
        }
        .score-circle {
          width: 120px;
          height: 120px;
          border-radius: 999px;
          background: rgba(124, 92, 252, 0.1);
          display: grid;
          place-content: center;
          text-align: center;
          margin: 8px 0;
        }
        .score-circle strong {
          font-size: 1.8rem;
        }
        .score-circle span {
          font-size: 12px;
          color: #6b7280;
        }
        .result-icon {
          width: 64px;
          height: 64px;
          border-radius: 999px;
          display: grid;
          place-items: center;
          background: rgba(124, 92, 252, 0.12);
          color: #6d28d9;
        }
        .review-list {
          width: 100%;
          max-width: 480px;
          display: grid;
          gap: 8px;
          text-align: left;
          margin: 8px 0 4px;
        }
        .review-item {
          padding: 12px;
          border-radius: 12px;
          border: 1px solid #e5e7eb;
          background: #fafafa;
        }
        .review-item.ok {
          border-color: rgba(16, 185, 129, 0.3);
          background: rgba(16, 185, 129, 0.06);
        }
        .review-item.bad {
          border-color: rgba(239, 68, 68, 0.25);
          background: rgba(239, 68, 68, 0.05);
        }
        .review-head {
          display: flex;
          align-items: center;
          gap: 6px;
          font-weight: 700;
          font-size: 13px;
        }
        .spin {
          animation: spin 0.9s linear infinite;
        }
        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </div>
  );
}
