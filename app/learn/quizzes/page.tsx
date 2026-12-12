
'use client';

import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/app-shell';
import { RecordManager } from '@/components/record-manager';
import { QuizExam } from '@/components/quizzes/quiz-exam';
import { createClient } from '@/lib/supabase';
import {
  ClipboardList,
  List,
  Loader2,
  Play,
  Plus,
  Shield,
} from 'lucide-react';

type CourseSummary = {
  title: string;
  code: string | null;
};

type QuizRow = {
  id: string;
  title: string;
  exam_mode: boolean;
  time_limit_seconds: number | null;
  created_at: string;
  course_id: string;
  courses?: CourseSummary[] | null;
  question_count?: number;
};

type Tab = 'take' | 'manage';

export default function QuizzesPage() {
  const [tab, setTab] = useState<Tab>('take');
  const [quizzes, setQuizzes] = useState<QuizRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const db = createClient();

      const { data, error: qError } = await db
        .from('quizzes')
        .select(
          'id, title, exam_mode, time_limit_seconds, created_at, course_id, courses(title, code)'
        )
        .order('created_at', { ascending: false })
        .limit(50);

      if (qError) throw qError;

      const rows = (data ?? []) as QuizRow[];

      const withCounts = await Promise.all(
        rows.map(async (quiz) => {
          const { count, error: countError } = await db
            .from('quiz_questions')
            .select('id', { count: 'exact', head: true })
            .eq('quiz_id', quiz.id);

          if (countError) throw countError;

          return {
            ...quiz,
            question_count: count ?? 0,
          };
        })
      );

      setQuizzes(withCounts);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not load quizzes.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'take' && !activeQuizId) {
      load();
    }
  }, [tab, activeQuizId, load]);

  if (activeQuizId) {
    return (
      <AppShell>
        <QuizExam
          quizId={activeQuizId}
          onExit={() => {
            setActiveQuizId(null);
            load();
          }}
        />
      </AppShell>
    );
  }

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

            <h1
              style={{
                margin: '6px 0 6px',
                fontSize: 28,
                fontWeight: 800,
              }}
            >
              Quizzes
            </h1>

            <p className="muted" style={{ margin: 0, fontSize: 14 }}>
              Practice or run strict exam mode with timer and locked answer key.
            </p>
          </div>

          <div className="flash-tabs" role="tablist">
            <button
              type="button"
              className={tab === 'take' ? 'tab active' : 'tab'}
              onClick={() => setTab('take')}
            >
              <Play size={16} />
              Take quiz
            </button>

            <button
              type="button"
              className={tab === 'manage' ? 'tab active' : 'tab'}
              onClick={() => setTab('manage')}
            >
              <List size={16} />
              Manage quizzes
            </button>
          </div>
        </div>

        {tab === 'take' ? (
          <div>
            {loading ? (
              <div
                className="card"
                style={{ padding: 28, textAlign: 'center' }}
              >
                <Loader2 className="spin" size={24} />

                <p className="muted" style={{ marginTop: 10 }}>
                  Loading quizzes…
                </p>
              </div>
            ) : error ? (
              <div
                className="card"
                style={{ padding: 20, color: '#991b1b' }}
              >
                {error}
                <button
                  type="button"
                  className="btn"
                  style={{ marginTop: 12 }}
                  onClick={load}
                >
                  Try again
                </button>
              </div>
            ) : quizzes.length === 0 ? (
              <div className="card" style={{ padding: 28 }}>
                <h3 style={{ marginTop: 0 }}>No quizzes yet</h3>

                <p className="muted" style={{ fontSize: 14 }}>
                  Create a quiz shell under Manage, add questions in Supabase
                  or via your question workflow, then come back to take it.
                </p>

                <button
                  className="btn"
                  type="button"
                  onClick={() => setTab('manage')}
                >
                  <Plus size={16} />
                  Create quiz
                </button>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                {quizzes.map((quiz) => {
                  const course = quiz.courses?.[0];

                  return (
                    <div
                      key={quiz.id}
                      className="card"
                      style={{
                        padding: '16px 18px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 14,
                        flexWrap: 'wrap',
                        alignItems: 'center',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          gap: 12,
                          alignItems: 'center',
                        }}
                      >
                        <span
                          style={{
                            width: 40,
                            height: 40,
                            borderRadius: 12,
                            background: quiz.exam_mode
                              ? 'rgba(239, 68, 68, 0.1)'
                              : 'rgba(124, 92, 252, 0.1)',
                            color: quiz.exam_mode ? '#b91c1c' : '#6d28d9',
                            display: 'grid',
                            placeItems: 'center',
                          }}
                        >
                          {quiz.exam_mode ? (
                            <Shield size={18} />
                          ) : (
                            <ClipboardList size={18} />
                          )}
                        </span>

                        <div>
                          <div style={{ fontWeight: 700 }}>
                            {quiz.title}
                          </div>

                          <div
                            className="muted"
                            style={{ fontSize: 12, marginTop: 3 }}
                          >
                            {course?.code || course?.title || 'Course'}
                            {' · '}
                            {quiz.question_count || 0} question
                            {(quiz.question_count || 0) === 1 ? '' : 's'}
                            {quiz.time_limit_seconds
                              ? ` · ${Math.round(
                                  quiz.time_limit_seconds / 60
                                )} min`
                              : ''}
                            {quiz.exam_mode ? ' · Exam mode' : ' · Practice'}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        className="btn"
                        disabled={!quiz.question_count}
                        onClick={() => setActiveQuizId(quiz.id)}
                        title={
                          !quiz.question_count
                            ? 'Add questions before starting'
                            : 'Start attempt'
                        }
                      >
                        <Play size={15} />
                        {quiz.exam_mode ? 'Start exam' : 'Start quiz'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <div
              className="card"
              style={{ padding: 18, marginTop: 18 }}
            >
              <div style={{ fontWeight: 700, marginBottom: 6 }}>
                Exam mode rules
              </div>

              <p
                className="muted"
                style={{
                  fontSize: 13,
                  lineHeight: 1.65,
                  margin: 0,
                }}
              >
                When a quiz has <strong>exam mode</strong> on: a countdown
                timer runs if a time limit is set, Previous is disabled,
                and the answer key stays locked until you submit (via the
                database function). Practice quizzes show full feedback
                after submit.
              </p>
            </div>
          </div>
        ) : (
          <RecordManager
            config={{
              title: 'Quizzes',
              description:
                'Create quiz shells. Toggle exam_mode and set a time limit (seconds). Add questions in quiz_questions.',
              table: 'quizzes',
              fields: [
                { name: 'course_id', label: 'Course', required: true },
                { name: 'title', label: 'Quiz title', required: true },
                {
                  name: 'time_limit_seconds',
                  label: 'Time limit (seconds)',
                  type: 'number',
                },
                {
                  name: 'exam_mode',
                  label: 'Exam mode',
                  options: ['false', 'true'],
                },
              ],
              columns: ['time_limit_seconds', 'exam_mode', 'created_at'],
              defaults: { exam_mode: false },
              empty: 'Create a quiz shell for one of your courses.',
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

        .spin {
          animation: spin 0.9s linear infinite;
        }

        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </AppShell>
  );
}
