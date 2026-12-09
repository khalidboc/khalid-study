
'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase';
import {
  Plus,
  Trash2,
  RefreshCw,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Brain,
  Sparkles,
  X,
  Atom,
  Calculator,
  Code2,
  Dna,
  FlaskConical,
  Globe2,
  BookOpenCheck,
  Trophy,
  Target,
  RotateCw,
  AlertCircle,
  Paperclip,
  Download,
} from 'lucide-react';

type Field = {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  options?: string[];
  placeholder?: string;
};

type Config = {
  table: string;
  title: string;
  description: string;
  fields: Field[];
  columns: string[];
  defaults: Record<string, unknown>;
  empty: string;
};

type StudyMode = 'main' | 'review';

const MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024;
const ALLOWED_ATTACHMENT_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
]);

function getSubjectTheme(courseName: string) {
  const name = courseName.toLowerCase();

  if (/biology|anatomy|physiology|botany|zoology|genetics|microbiology/.test(name)) {
    return {
      label: 'BIOLOGY',
      Icon: Dna,
      background: 'linear-gradient(135deg, #103f3b, #176b58, #143e52)',
      symbols: ['DNA', 'CELLS', 'LIFE'],
    };
  }

  if (/chemistry|chemical|organic|inorganic|biochemistry/.test(name)) {
    return {
      label: 'CHEMISTRY',
      Icon: FlaskConical,
      background: 'linear-gradient(135deg, #50301d, #89502c, #382d54)',
      symbols: ['H₂O', 'NaCl', 'CO₂'],
    };
  }

  if (/math|mathematics|calculus|algebra|statistics|geometry|arithmetic/.test(name)) {
    return {
      label: 'MATHEMATICS',
      Icon: Calculator,
      background: 'linear-gradient(135deg, #30205e, #51408f, #253e72)',
      symbols: ['π', '∑', '√x'],
    };
  }

  if (/computer|software|programming|coding|informatics|information technology|data science/.test(name)) {
    return {
      label: 'COMPUTER SCIENCE',
      Icon: Code2,
      background: 'linear-gradient(135deg, #142d51, #174d70, #28265e)',
      symbols: ['{ }', '</>', '01'],
    };
  }

  if (/physics|mechanics|electricity|electronics|thermodynamics/.test(name)) {
    return {
      label: 'PHYSICS',
      Icon: Atom,
      background: 'linear-gradient(135deg, #38204f, #57336f, #252b61)',
      symbols: ['E=mc²', 'F=ma', 'λ'],
    };
  }

  if (/geography|geology|environment|earth science|climate/.test(name)) {
    return {
      label: 'EARTH SCIENCE',
      Icon: Globe2,
      background: 'linear-gradient(135deg, #163d45, #246b70, #263e68)',
      symbols: ['EARTH', 'MAPS', 'NATURE'],
    };
  }

  return {
    label: 'YOUR STUDY SPACE',
    Icon: BookOpenCheck,
    background: 'linear-gradient(135deg, #30234f, #59447f, #303b70)',
    symbols: ['LEARN', 'RECALL', 'GROW'],
  };
}

function SubjectArtwork({ courseName }: { courseName: string }) {
  const theme = getSubjectTheme(courseName);
  const Icon = theme.Icon;

  return (
    <div className="study-artwork" style={{ background: theme.background }}>
      <div className="art-orbit" />
      <div className="art-glow" />

      <div className="art-icon">
        <Icon size={66} strokeWidth={1.4} />
      </div>

      <span className="art-symbol symbol-one">{theme.symbols[0]}</span>
      <span className="art-symbol symbol-two">{theme.symbols[1]}</span>
      <span className="art-symbol symbol-three">{theme.symbols[2]}</span>

      <div className="art-caption">
        <span className="art-dot" />
        {theme.label}
      </div>
    </div>
  );
}

function getGrade(percentage: number) {
  if (percentage >= 70) return { grade: 'A', label: 'Excellent', message: 'Outstanding performance. Keep it up!' };
  if (percentage >= 60) return { grade: 'B', label: 'Very Good', message: 'A very good result. Review the difficult topics.' };
  if (percentage >= 50) return { grade: 'C', label: 'Good', message: 'Good effort. A little more revision will help.' };
  if (percentage >= 45) return { grade: 'D', label: 'Pass', message: 'You passed, but there is room to improve.' };
  if (percentage >= 40) return { grade: 'E', label: 'Pass', message: 'Keep practising to strengthen your understanding.' };
  return { grade: 'F', label: 'Needs Improvement', message: 'Use the revision round to improve your understanding.' };
}

export function RecordManager({ config }: { config: Config }) {
  const isFlashcards = config.table === 'flashcards';

  const [rows, setRows] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [attachments, setAttachments] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(true);

  const [activeIndex, setActiveIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const [studyMode, setStudyMode] = useState<StudyMode>('main');
  const [reviewQueue, setReviewQueue] = useState<string[]>([]);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [finished, setFinished] = useState(false);

  async function load() {
    setLoading(true);
    setError('');

    try {
      const db = createClient();

      const { data, error } = await db
        .from(config.table)
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) throw error;

      setRows(data || []);
      setAttachments([]);

      const attachmentForeignKey: Record<string, string> = {
        courses: 'course_id',
        tasks: 'task_id',
        examinations: 'examination_id',
      };

      const foreignKey = attachmentForeignKey[config.table];
      if (foreignKey && data?.length) {
        const { data: attachmentRows, error: attachmentError } = await db
          .from('uploaded_materials')
          .select('id,title,storage_path,mime_type,size_bytes,course_id,task_id,examination_id')
          .in(foreignKey, data.map((row: any) => row.id));

        if (attachmentError) throw attachmentError;
        setAttachments(attachmentRows || []);
      }

      setActiveIndex(0);
      setFlipped(false);
      setSelectedAnswers({});
      setStudyMode('main');
      setReviewQueue([]);
      setFinished(false);

      if (config.fields.some(f => f.name === 'course_id')) {
        const c = await db
          .from('courses')
          .select('id,title,code')
          .order('title');

        if (c.error) throw c.error;

        setCourses(c.data || []);
      }
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'Could not load records. Check Supabase setup.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError('');

    const form = new FormData(e.currentTarget);

    try {
      const db = createClient();

      const {
        data: { user },
      } = await db.auth.getUser();

      if (!user) throw new Error('Please sign in again.');

      const values: any = {
        ...config.defaults,
        user_id: user.id,
      };

      for (const f of config.fields) {
        const raw = form.get(f.name);

        if (raw !== null && raw !== '') {
          values[f.name] =
            f.type === 'number'
              ? Number(raw)
              : f.type === 'datetime-local'
                ? new Date(String(raw)).toISOString()
                : String(raw);
        }
      }

      const attachment = form.get('attachment');
      if (attachment instanceof File && attachment.size > 0) {
        if (!ALLOWED_ATTACHMENT_TYPES.has(attachment.type)) {
          throw new Error('Use a PDF, PNG, JPG, DOCX, or TXT file.');
        }
        if (attachment.size > MAX_ATTACHMENT_SIZE) {
          throw new Error('Attachments must be 10 MB or smaller.');
        }
      }

      const { data: createdRecord, error } = await db
        .from(config.table)
        .insert(values)
        .select('id')
        .single();

      if (error) throw error;

      if (attachment instanceof File && attachment.size > 0) {
        const extension = attachment.name.split('.').pop()?.toLowerCase() || '';
        const storagePath = `${user.id}/${crypto.randomUUID()}.${extension}`;

        const { error: uploadError } = await db.storage
          .from('materials')
          .upload(storagePath, attachment, {
            contentType: attachment.type,
            upsert: false,
          });

        if (uploadError) {
          await db.from(config.table).delete().eq('id', createdRecord.id);
          throw new Error(`The record was not saved because its attachment failed: ${uploadError.message}`);
        }

        const attachmentRecord: Record<string, unknown> = {
          user_id: user.id,
          title: attachment.name,
          storage_path: storagePath,
          mime_type: attachment.type,
          size_bytes: attachment.size,
        };

        if (config.table === 'courses') attachmentRecord.course_id = createdRecord.id;
        if (config.table === 'tasks') attachmentRecord.task_id = createdRecord.id;
        if (config.table === 'examinations') attachmentRecord.examination_id = createdRecord.id;

        const { error: attachmentInsertError } = await db
          .from('uploaded_materials')
          .insert(attachmentRecord);

        if (attachmentInsertError) {
          await db.storage.from('materials').remove([storagePath]);
          await db.from(config.table).delete().eq('id', createdRecord.id);
          throw new Error(`The record was not saved because its attachment could not be linked: ${attachmentInsertError.message}`);
        }
      }

      setShow(false);
      (e.target as HTMLFormElement).reset();

      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save record.');
    } finally {
      setBusy(false);
    }
  }

  async function openAttachment(storagePath: string) {
    const popup = window.open('about:blank', '_blank');
    if (!popup) {
      setError('Please allow pop-ups for Khalid Study so the private attachment can open.');
      return;
    }
    popup.opener = null;

    try {
      const { data, error } = await createClient()
        .storage
        .from('materials')
        .createSignedUrl(storagePath, 60);

      if (error) throw error;
      if (!data?.signedUrl) throw new Error('Could not create a secure download link.');
      popup.location.href = data.signedUrl;
    } catch (e) {
      popup.close();
      setError(e instanceof Error ? e.message : 'Could not open attachment.');
    }
  }

  async function remove(id: string) {
    if (!confirm('Delete this item? This cannot be undone.')) return;

    try {
      const db = createClient();
      const attachmentForeignKey: Record<string, string> = {
        courses: 'course_id',
        tasks: 'task_id',
        examinations: 'examination_id',
      };
      const foreignKey = attachmentForeignKey[config.table];

      if (foreignKey) {
        const { data: linkedFiles, error: filesError } = await db
          .from('uploaded_materials')
          .select('storage_path')
          .eq(foreignKey, id);

        if (filesError) throw filesError;

        const paths = (linkedFiles || []).map(file => file.storage_path);
        if (paths.length) {
          const { error: storageError } = await db.storage
            .from('materials')
            .remove(paths);
          if (storageError) throw storageError;
        }
      }

      const { error } = await db
        .from(config.table)
        .delete()
        .eq('id', id);

      if (error) throw error;

      setAttachments(items =>
        items.filter(item =>
          !(
            (config.table === 'courses' && item.course_id === id) ||
            (config.table === 'tasks' && item.task_id === id) ||
            (config.table === 'examinations' && item.examination_id === id)
          )
        )
      );
      setRows(r => r.filter(x => x.id !== id));
      setActiveIndex(0);
      setFlipped(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Delete failed.');
    }
  }

  const mainRows = rows;

  // IDs missed during the original MCQ assessment.
  // Keep this calculation before activeRows: review mode depends on it.
  const reviewIds = mainRows
    .filter(row => {
      const answer = selectedAnswers[row.id];
      return (
        answer !== undefined &&
        Array.isArray(row.options) &&
        answer.toLowerCase() !== String(row.correct_answer || '').toLowerCase()
      );
    })
    .map(row => row.id);

  const activeRows =
    studyMode === 'review'
      ? mainRows.filter(row => reviewQueue.includes(row.id))
      : mainRows;

  const currentCard = activeRows[activeIndex];

  // Legacy flip-cards remain available, but they are not counted as MCQ marks.
  const assessableRows = activeRows.filter(
    row =>
      Array.isArray(row.options) &&
      row.options.length === 4 &&
      typeof row.correct_answer === 'string'
  );

  const answeredCount = assessableRows.filter(
    row => selectedAnswers[row.id] !== undefined
  ).length;

  const correctCount = assessableRows.filter(
    row =>
      selectedAnswers[row.id] !== undefined &&
      selectedAnswers[row.id].toLowerCase() ===
        String(row.correct_answer || '').toLowerCase()
  ).length;

  const scorePercentage = assessableRows.length
    ? Math.round((correctCount / assessableRows.length) * 100)
    : 0;

  const gradeInfo = getGrade(scorePercentage);

  const currentCourse = courses.find(
    course => course.id === currentCard?.course_id
  );

  const courseName = currentCourse
    ? `${currentCourse.code ? `${currentCourse.code} — ` : ''}${currentCourse.title}`
    : 'Your study material';

  const hasMCQ =
    Array.isArray(currentCard?.options) &&
    currentCard.options.length === 4 &&
    typeof currentCard?.correct_answer === 'string';

  function selectAnswer(option: string) {
    if (!currentCard || selectedAnswers[currentCard.id] !== undefined) return;

    setSelectedAnswers(previous => ({
      ...previous,
      [currentCard.id]: option,
    }));
  }

  function moveCard(direction: number) {
    setFlipped(false);
    setActiveIndex(current =>
      Math.max(0, Math.min(activeRows.length - 1, current + direction))
    );
  }

  function startReview() {
    if (!reviewIds.length) return;

    const missedIds = [...reviewIds];
    setReviewQueue(missedIds);
    setSelectedAnswers(previous => {
      const next = { ...previous };
      missedIds.forEach(id => delete next[id]);
      return next;
    });
    setStudyMode('review');
    setActiveIndex(0);
    setFlipped(false);
    setFinished(false);
  }

  function restartStudy() {
    setSelectedAnswers({});
    setReviewQueue([]);
    setStudyMode('main');
    setActiveIndex(0);
    setFlipped(false);
    setFinished(false);
  }

  function finishStudy() {
    setFinished(true);
  }

  return (
    <>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'start',
          gap: 14,
          marginBottom: 22,
        }}
      >
        <div>
          <div className="eyebrow">YOUR STUDY SPACE</div>
          <h1 style={{ fontSize: 29, margin: '7px 0' }}>
            {config.title}
          </h1>
          <p className="muted" style={{ fontSize: 13, margin: 0 }}>
            {config.description}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            className="btn ghost"
            onClick={load}
            title="Refresh"
            type="button"
          >
            <RefreshCw size={15} />
          </button>

          <button
            className="btn"
            onClick={() => setShow(v => !v)}
            type="button"
          >
            <Plus size={16} /> Add new
          </button>
        </div>
      </div>

      {error && (
        <div
          className="card"
          role="alert"
          style={{
            padding: 14,
            marginBottom: 15,
            color: '#a83d35',
            fontSize: 12,
          }}
        >
          {error}
        </div>
      )}

      {show && (
        <form
          onSubmit={add}
          className="card"
          style={{ padding: 20, marginBottom: 18 }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 16,
            }}
          >
            <h2 className="section-title" style={{ margin: 0 }}>
              Add to {config.title.toLowerCase()}
            </h2>

            <button
              type="button"
              className="btn ghost"
              onClick={() => setShow(false)}
              aria-label="Close form"
            >
              <X size={16} />
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit,minmax(210px,1fr))',
              gap: 14,
            }}
          >
            {config.fields.map(f => (
              <div
                key={f.name}
                style={{
                  gridColumn: f.type === 'textarea' ? '1/-1' : undefined,
                }}
              >
                <label className="label">{f.label}</label>

                {f.type === 'textarea' ? (
                  <textarea
                    className="field"
                    name={f.name}
                    rows={4}
                    required={f.required}
                    placeholder={f.placeholder}
                  />
                ) : f.options ? (
                  <select
                    className="field"
                    name={f.name}
                    required={f.required}
                  >
                    <option value="">
                      Choose {f.label.toLowerCase()}
                    </option>
                    {f.options.map(o => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                ) : f.name === 'course_id' ? (
                  <select
                    className="field"
                    name={f.name}
                    required={f.required}
                  >
                    <option value="">Choose a course</option>
                    {courses.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.code ? `${c.code} — ` : ''}{c.title}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    className="field"
                    type={f.type || 'text'}
                    name={f.name}
                    required={f.required}
                    placeholder={f.placeholder}
                    min={f.type === 'number' ? 0 : undefined}
                  />
                )}
              </div>
            ))}
          </div>

          {['courses', 'tasks', 'examinations'].includes(config.table) && (
            <div style={{ marginTop: 16 }}>
              <label className="label" htmlFor="record-attachment">
                Attach a file (optional)
              </label>
              <input
                id="record-attachment"
                className="field"
                name="attachment"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.docx,.txt"
              />
              <p className="muted" style={{ fontSize: 11, margin: '6px 0 0' }}>
                PDF, PNG, JPG, DOCX or TXT · Maximum 10 MB · Stored privately in your account
              </p>
            </div>
          )}

          <div
            style={{
              display: 'flex',
              justifyContent: 'end',
              gap: 8,
              marginTop: 16,
            }}
          >
            <button
              type="button"
              className="btn ghost"
              onClick={() => setShow(false)}
            >
              Cancel
            </button>

            <button className="btn" disabled={busy}>
              {busy ? 'Saving…' : 'Save item'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="card muted" style={{ padding: 35, textAlign: 'center' }}>
          Loading your records…
        </div>
      ) : rows.length ? (
        isFlashcards ? (
          <div className="flash-study">
            {!finished ? (
              <>
                <div className="flash-top">
                  <div>
                    <div className="flash-kicker">
                      <Sparkles size={14} />
                      {studyMode === 'review' ? 'REVISION ROUND' : 'ACTIVE ASSESSMENT'}
                    </div>

                    <h2>
                      {studyMode === 'review'
                        ? 'Review your missed questions'
                        : 'Test your understanding'}
                    </h2>

                    <p className="muted">
                      {studyMode === 'review'
                        ? 'Try the questions you answered incorrectly again.'
                        : 'Choose the best answer for each question. Your result will be calculated automatically.'}
                    </p>

                    <div className="flash-course">
                      <BookOpen size={13} />
                      {courseName}
                    </div>
                  </div>

                  <div className="flash-count">
                    {activeIndex + 1} / {activeRows.length}
                  </div>
                </div>

                <div className="assessment-stats">
                  <div>
                    <Target size={16} />
                    <span>{answeredCount} answered</span>
                  </div>
                  <div>
                    <CheckCircle2 size={16} />
                    <span>{correctCount} correct</span>
                  </div>
                </div>

                <div className="flash-progress">
                  <div
                    style={{
                      width: `${((activeIndex + 1) / activeRows.length) * 100}%`,
                    }}
                  />
                </div>

                {hasMCQ ? (
                  <div className="question-panel" key={currentCard.id}>
                    <SubjectArtwork courseName={courseName} />

                    <div className="question-content">
                      <div className="question-label">
                        <Brain size={16} /> QUESTION {activeIndex + 1}
                      </div>

                      <h3>{currentCard.front}</h3>

                      <p className="muted question-instruction">
                        Select one answer below.
                      </p>

                      <div className="answer-options">
                        {currentCard.options.map((option: string, index: number) => {
                          const selected = selectedAnswers[currentCard.id];
                          const correct =
                            option.toLowerCase() ===
                            String(currentCard.correct_answer).toLowerCase();

                          let optionClass = '';

                          if (selected !== undefined) {
                            if (correct) optionClass = 'option-correct';
                            else if (selected === option) optionClass = 'option-wrong';
                            else optionClass = 'option-muted';
                          }

                          return (
                            <button
                              type="button"
                              key={`${currentCard.id}-${index}`}
                              className={`answer-option ${optionClass}`}
                              onClick={() => selectAnswer(option)}
                              disabled={selected !== undefined}
                            >
                              <span className="option-letter">
                                {String.fromCharCode(65 + index)}
                              </span>
                              <span className="option-text">{option}</span>

                              {selected !== undefined && correct && (
                                <CheckCircle2 size={19} />
                              )}

                              {selected === option && !correct && (
                                <X size={19} />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {selectedAnswers[currentCard.id] !== undefined && (
                        <div
                          className={`answer-feedback ${
                            selectedAnswers[currentCard.id].toLowerCase() ===
                            String(currentCard.correct_answer).toLowerCase()
                              ? 'feedback-correct'
                              : 'feedback-wrong'
                          }`}
                        >
                          <div className="feedback-heading">
                            {selectedAnswers[currentCard.id].toLowerCase() ===
                            String(currentCard.correct_answer).toLowerCase() ? (
                              <>
                                <CheckCircle2 size={20} />
                                Correct answer!
                              </>
                            ) : (
                              <>
                                <AlertCircle size={20} />
                                Not quite. Keep learning!
                              </>
                            )}
                          </div>

                          <p>
                            <strong>Correct answer:</strong>{' '}
                            {currentCard.correct_answer}
                          </p>

                          {currentCard.explanation && (
                            <p>
                              <strong>Explanation:</strong>{' '}
                              {currentCard.explanation}
                            </p>
                          )}

                          <div className="feedback-mark">
                            {selectedAnswers[currentCard.id].toLowerCase() ===
                            String(currentCard.correct_answer).toLowerCase()
                              ? '1 / 1 mark'
                              : '0 / 1 marks'}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="legacy-card">
                    <SubjectArtwork courseName={courseName} />

                    <div className="question-label">
                      <Brain size={16} /> OLDER FLASHCARD
                    </div>

                    <h3>{currentCard.front}</h3>

                    {flipped ? (
                      <div className="legacy-answer">
                        <strong>Answer</strong>
                        <p>{currentCard.back}</p>
                      </div>
                    ) : (
                      <p className="muted">
                        This older flashcard does not have multiple-choice options.
                      </p>
                    )}

                    <button
                      className="btn secondary"
                      type="button"
                      onClick={() => setFlipped(value => !value)}
                    >
                      <RotateCw size={16} />
                      {flipped ? 'Hide answer' : 'Reveal answer'}
                    </button>

                    <p className="muted legacy-note">
                      Generate a new MCQ set from your study material to practise with four answer options.
                    </p>
                  </div>
                )}

                <div className="flash-controls">
                  <button
                    className="btn ghost"
                    type="button"
                    disabled={activeIndex === 0}
                    onClick={() => moveCard(-1)}
                  >
                    <ChevronLeft size={17} /> Previous
                  </button>

                  {activeIndex < activeRows.length - 1 ? (
                    <button
                      className="btn"
                      type="button"
                      onClick={() => moveCard(1)}
                      disabled={
                        hasMCQ
                          ? selectedAnswers[currentCard.id] === undefined
                          : !flipped
                      }
                    >
                      Next question <ChevronRight size={17} />
                    </button>
                  ) : (
                    <button
                      className="btn"
                      type="button"
                      onClick={finishStudy}
                      disabled={
                        hasMCQ
                          ? selectedAnswers[currentCard.id] === undefined
                          : !flipped
                      }
                    >
                      Finish assessment <CheckCircle2 size={17} />
                    </button>
                  )}
                </div>

                <div className="flash-session">
                  <span>
                    <CheckCircle2 size={15} />
                    {correctCount} correct
                  </span>

                  <span>
                    {answeredCount} of {activeRows.length} answered
                  </span>
                </div>
              </>
            ) : (
              <div className="result-panel">
                <div className="result-icon">
                  <Trophy size={34} />
                </div>

                <div className="flash-kicker" style={{ justifyContent: 'center' }}>
                  <Sparkles size={14} /> ASSESSMENT COMPLETE
                </div>

                <h2>
                  {studyMode === 'review' ? 'Revision completed!' : 'Your results are ready!'}
                </h2>

                <p className="muted">
                  {studyMode === 'review'
                    ? 'Here is your performance in this revision round.'
                    : 'You have completed this study session. Here is your academic performance.'}
                </p>

                {assessableRows.length > 0 ? (
                  <>
                    <div className="score-circle">
                      <strong>{scorePercentage}%</strong>
                      <span>YOUR SCORE</span>
                    </div>

                    <div className="result-grade">
                      <div className="grade-letter">{gradeInfo.grade}</div>
                      <div>
                        <strong>{gradeInfo.label}</strong>
                        <p>{gradeInfo.message}</p>
                      </div>
                    </div>

                    <div className="result-grid">
                      <div>
                        <strong>{correctCount}</strong>
                        <span>Correct</span>
                      </div>
                      <div>
                        <strong>{Math.max(0, assessableRows.length - correctCount)}</strong>
                        <span>Incorrect</span>
                      </div>
                      <div>
                        <strong>{assessableRows.length}</strong>
                        <span>Scored questions</span>
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="muted" style={{ maxWidth: 460, margin: '18px auto' }}>
                    These are older question-and-answer cards, so there is no multiple-choice score to calculate. Generate a new assessment set from your study material to receive marks, a percentage, and a performance grade.
                  </p>
                )}

                {studyMode === 'main' && reviewIds.length > 0 && (
                  <div className="revision-notice">
                    <AlertCircle size={19} />
                    <span>
                      You have {reviewIds.length} question(s) to revise. Try the revision round to strengthen your understanding.
                    </span>
                  </div>
                )}

                <div className="result-actions">
                  {studyMode === 'main' && reviewIds.length > 0 && (
                    <button
                      className="btn secondary"
                      type="button"
                      onClick={startReview}
                    >
                      <RefreshCw size={16} /> Revise missed questions
                    </button>
                  )}

                  <button
                    className="btn"
                    type="button"
                    onClick={restartStudy}
                  >
                    <RotateCw size={16} /> Start again
                  </button>
                </div>
              </div>
            )}

            <div className="flash-manage">
              <span className="muted">Manage your flashcards</span>

              <button
                type="button"
                className="btn ghost"
                onClick={() => remove(currentCard?.id)}
                style={{ color: '#b34b50' }}
                disabled={!currentCard}
              >
                <Trash2 size={15} /> Delete this card
              </button>
            </div>
          </div>
        ) : (
          <div className="card" style={{ padding: '8px 20px' }}>
            {rows.map(row => (
              <div className="table-row" key={row.id}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    minWidth: 0,
                  }}
                >
                  <span
                    style={{
                      width: 36,
                      height: 36,
                      flexShrink: 0,
                      borderRadius: 11,
                      background: '#f0edff',
                      color: '#7658df',
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    <BookOpen size={16} />
                  </span>

                  <div style={{ minWidth: 0 }}>
                    <b
                      style={{
                        fontSize: 13,
                        display: 'block',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {row.title || row.name || row.code || 'Untitled'}
                    </b>

                    <div className="muted" style={{ fontSize: 11, marginTop: 3 }}>
                      {config.columns.map(k =>
                        row[k] !== undefined && row[k] !== null
                          ? `${k.replaceAll('_', ' ')}: ${String(row[k]).slice(0, 90)}`
                          : null
                      ).filter(Boolean).join(' · ')}
                    </div>

                    {attachments
                      .filter(item =>
                        (config.table === 'courses' && item.course_id === row.id) ||
                        (config.table === 'tasks' && item.task_id === row.id) ||
                        (config.table === 'examinations' && item.examination_id === row.id)
                      )
                      .map(item => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => openAttachment(item.storage_path)}
                          className="btn ghost"
                          style={{
                            marginTop: 7,
                            padding: '5px 8px',
                            fontSize: 10,
                            justifyContent: 'flex-start',
                          }}
                        >
                          <Paperclip size={12} />
                          <span style={{ maxWidth: 190, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {item.title}
                          </span>
                          <Download size={12} />
                        </button>
                      ))}
                  </div>
                </div>

                <button
                  onClick={() => remove(row.id)}
                  className="btn ghost"
                  aria-label="Delete item"
                  style={{ padding: 8, color: '#a69fb4' }}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="card" style={{ padding: '44px 12px', textAlign: 'center' }}>
          <div
            style={{
              margin: '0 auto 12px',
              width: 48,
              height: 48,
              borderRadius: 16,
              background: '#e5f6ed',
              display: 'grid',
              placeItems: 'center',
              color: '#3e9a70',
            }}
          >
            <CheckCircle2 size={23} />
          </div>

          <b style={{ fontSize: 14 }}>A fresh start.</b>

          <p className="muted" style={{ fontSize: 12 }}>
            {config.empty}
          </p>

          <button
            className="btn secondary"
            onClick={() => setShow(true)}
          >
            <Plus size={15} /> Add your first item
          </button>
        </div>
      )}

      <p className="muted" style={{ fontSize: 11, marginTop: 12 }}>
        Your records are private to your account and protected by database access policies.
      </p>

      {isFlashcards && (
        <style jsx>{`
          .flash-study {
            max-width: 850px;
            margin: 0 auto;
          }

          .flash-top {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 12px;
            margin-bottom: 17px;
          }

          .flash-kicker {
            display: flex;
            align-items: center;
            gap: 7px;
            color: #8063d8;
            font-size: 11px;
            font-weight: 800;
            letter-spacing: 1px;
          }

          .flash-top h2 {
            font-size: 25px;
            margin: 8px 0 5px;
          }

          .flash-top p {
            font-size: 13px;
            margin: 0;
            line-height: 1.6;
          }

          .flash-course {
            display: flex;
            align-items: center;
            gap: 7px;
            margin-top: 12px;
            font-size: 11px;
            font-weight: 700;
            color: #8063d8;
          }

          .flash-count {
            white-space: nowrap;
            background: #f0edff;
            color: #7055c9;
            border-radius: 12px;
            padding: 9px 13px;
            font-size: 13px;
            font-weight: 800;
          }

          .assessment-stats {
            display: flex;
            gap: 20px;
            flex-wrap: wrap;
            margin-bottom: 13px;
            color: #777184;
            font-size: 12px;
          }

          .assessment-stats div {
            display: flex;
            align-items: center;
            gap: 7px;
          }

          .flash-progress {
            height: 7px;
            background: #eeebf4;
            border-radius: 20px;
            overflow: hidden;
            margin-bottom: 22px;
          }

          .flash-progress div {
            height: 100%;
            background: linear-gradient(90deg, #8063d8, #b18aff);
            border-radius: inherit;
            transition: width .4s ease;
          }

          .question-panel,
          .legacy-card {
            overflow: hidden;
            border-radius: 23px;
            background: white;
            border: 1px solid #eae5f3;
            box-shadow: 0 16px 38px rgba(44,31,78,.09);
            animation: enter .4s ease both;
          }

          .study-artwork {
            position: relative;
            height: 150px;
            display: flex;
            align-items: center;
            justify-content: center;
            overflow: hidden;
            color: white;
            isolation: isolate;
          }

          .art-glow {
            position: absolute;
            width: 150px;
            height: 150px;
            border-radius: 50%;
            background: rgba(255,255,255,.16);
            filter: blur(30px);
          }

          .art-orbit {
            position: absolute;
            width: 230px;
            height: 115px;
            border: 1px solid rgba(255,255,255,.2);
            border-radius: 50%;
            transform: rotate(-25deg);
          }

          .art-icon {
            z-index: 2;
            display: grid;
            place-items: center;
            width: 95px;
            height: 95px;
            border-radius: 30px;
            background: rgba(255,255,255,.12);
            border: 1px solid rgba(255,255,255,.25);
          }

          .art-symbol {
            position: absolute;
            z-index: 2;
            color: rgba(255,255,255,.9);
            font-size: 11px;
            font-weight: 800;
            letter-spacing: 1px;
            padding: 8px 10px;
            border: 1px solid rgba(255,255,255,.22);
            background: rgba(255,255,255,.09);
            border-radius: 10px;
          }

          .symbol-one { top: 20px; left: 10%; }
          .symbol-two { right: 10%; top: 27px; }
          .symbol-three { bottom: 20px; right: 17%; }

          .art-caption {
            position: absolute;
            z-index: 3;
            left: 20px;
            bottom: 13px;
            display: flex;
            align-items: center;
            gap: 7px;
            color: rgba(255,255,255,.8);
            font-size: 9px;
            font-weight: 800;
            letter-spacing: 1.5px;
          }

          .art-dot {
            width: 6px;
            height: 6px;
            background: #8df0c6;
            border-radius: 50%;
          }

          .question-content {
            padding: 25px 28px 28px;
          }

          .question-label {
            display: flex;
            align-items: center;
            gap: 8px;
            color: #8063d8;
            font-size: 10px;
            font-weight: 850;
            letter-spacing: 1.5px;
          }

          .question-content h3,
          .legacy-card h3 {
            font-size: clamp(19px, 3vw, 25px);
            line-height: 1.5;
            margin: 13px 0 7px;
            color: #29233b;
          }

          .question-instruction {
            font-size: 12px;
            margin-bottom: 20px;
          }

          .answer-options {
            display: grid;
            gap: 11px;
          }

          .answer-option {
            display: flex;
            align-items: center;
            gap: 13px;
            width: 100%;
            padding: 14px 15px;
            border: 1px solid #e7e2ef;
            border-radius: 13px;
            background: #fff;
            color: #373044;
            text-align: left;
            font-size: 13px;
            line-height: 1.5;
            cursor: pointer;
            transition: border .2s, background .2s, transform .2s;
          }

          .answer-option:not(:disabled):hover {
            border-color: #9879ec;
            background: #f8f5ff;
            transform: translateY(-1px);
          }

          .answer-option:disabled {
            cursor: default;
          }

          .option-letter {
            display: grid;
            place-items: center;
            flex-shrink: 0;
            width: 29px;
            height: 29px;
            border-radius: 9px;
            background: #f0edff;
            color: #7055c9;
            font-weight: 800;
            font-size: 12px;
          }

          .option-text {
            flex: 1;
          }

          .option-correct {
            border-color: #63bd8a;
            background: #edf9f1;
            color: #216a42;
          }

          .option-correct .option-letter {
            background: #d5f0df;
            color: #216a42;
          }

          .option-wrong {
            border-color: #e39a9a;
            background: #fff0f0;
            color: #a83d45;
          }

          .option-wrong .option-letter {
            background: #f8dddd;
            color: #a83d45;
          }

          .option-muted {
            opacity: .55;
          }

          .answer-feedback {
            margin-top: 20px;
            padding: 17px;
            border-radius: 14px;
            font-size: 12px;
            line-height: 1.7;
            animation: enter .3s ease both;
          }

          .feedback-correct {
            background: #edf9f1;
            border: 1px solid #cdebd8;
            color: #245d3b;
          }

          .feedback-wrong {
            background: #fff3ed;
            border: 1px solid #f1d7c9;
            color: #8d4c32;
          }

          .feedback-heading {
            display: flex;
            align-items: center;
            gap: 8px;
            font-weight: 800;
            font-size: 14px;
          }

          .answer-feedback p {
            margin: 10px 0 0;
          }

          .feedback-mark {
            margin-top: 12px;
            font-weight: 800;
          }

          .legacy-card {
            text-align: center;
            padding-bottom: 25px;
          }

          .legacy-card .question-label {
            justify-content: center;
            margin-top: 22px;
          }

          .legacy-card h3 {
            padding: 0 25px;
          }

          .legacy-answer {
            margin: 15px 22px;
            padding: 15px;
            background: #f2effa;
            border-radius: 12px;
            color: #40345c;
          }

          .legacy-answer p {
            line-height: 1.6;
          }

          .legacy-note {
            font-size: 11px;
            padding: 0 20px;
            margin-top: 18px;
          }

          .flash-controls {
            display: flex;
            justify-content: center;
            gap: 10px;
            flex-wrap: wrap;
            margin-top: 22px;
          }

          .flash-session {
            display: flex;
            justify-content: space-between;
            gap: 12px;
            flex-wrap: wrap;
            font-size: 12px;
            color: #777184;
            margin-top: 18px;
          }

          .flash-session span {
            display: flex;
            align-items: center;
            gap: 6px;
          }

          .flash-controls button:disabled {
            opacity: .45;
            cursor: not-allowed;
          }

          .result-panel {
            padding: 32px 25px;
            text-align: center;
            border-radius: 22px;
            background: white;
            border: 1px solid #eae5f3;
            box-shadow: 0 15px 35px rgba(44,31,78,.08);
            animation: enter .4s ease both;
          }

          .result-icon {
            width: 65px;
            height: 65px;
            margin: 0 auto 15px;
            display: grid;
            place-items: center;
            border-radius: 20px;
            background: #f0edff;
            color: #8063d8;
          }

          .result-panel h2 {
            font-size: 24px;
            margin: 10px 0 5px;
          }

          .result-panel > p {
            font-size: 12px;
            line-height: 1.6;
          }

          .score-circle {
            width: 155px;
            height: 155px;
            border-radius: 50%;
            border: 9px solid #e8e0ff;
            margin: 25px auto;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            color: #7055c9;
          }

          .score-circle strong {
            font-size: 38px;
            line-height: 1.2;
          }

          .score-circle span {
            font-size: 9px;
            font-weight: 800;
            letter-spacing: 1px;
          }

          .result-grade {
            display: flex;
            justify-content: center;
            align-items: center;
            gap: 13px;
            margin: 20px auto;
            text-align: left;
          }

          .grade-letter {
            width: 55px;
            height: 55px;
            display: grid;
            place-items: center;
            border-radius: 15px;
            background: #f0edff;
            color: #7055c9;
            font-size: 27px;
            font-weight: 900;
          }

          .result-grade strong {
            font-size: 14px;
          }

          .result-grade p {
            font-size: 11px;
            color: #777184;
            margin: 4px 0 0;
          }

          .result-grid {
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            gap: 10px;
            margin: 23px 0;
          }

          .result-grid div {
            padding: 15px 7px;
            border-radius: 13px;
            background: #f7f5fb;
            display: flex;
            flex-direction: column;
            gap: 5px;
          }

          .result-grid strong {
            font-size: 22px;
            color: #40345c;
          }

          .result-grid span {
            font-size: 10px;
            color: #777184;
          }

          .revision-notice {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 14px;
            border-radius: 12px;
            background: #fff5e9;
            color: #895c2e;
            text-align: left;
            font-size: 12px;
            line-height: 1.5;
            margin: 18px 0;
          }

          .revision-notice svg {
            flex-shrink: 0;
          }

          .result-actions {
            display: flex;
            justify-content: center;
            gap: 10px;
            flex-wrap: wrap;
            margin-top: 22px;
          }

          .flash-manage {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 10px;
            flex-wrap: wrap;
            border-top: 1px solid #eeeaf4;
            margin-top: 25px;
            padding-top: 16px;
            font-size: 12px;
          }

          @keyframes enter {
            from { opacity: 0; transform: translateY(12px); }
            to { opacity: 1; transform: translateY(0); }
          }

          @media (max-width: 600px) {
            .flash-top h2 { font-size: 20px; }
            .question-content { padding: 20px 16px; }
            .study-artwork { height: 125px; }
            .art-icon { width: 80px; height: 80px; }
            .art-icon :global(svg) { width: 53px; height: 53px; }
            .answer-option { padding: 11px; font-size: 12px; }
            .flash-controls { gap: 7px; }
            .flash-controls button { font-size: 12px; padding: 9px; }
            .result-panel { padding: 25px 15px; }
            .result-grid { gap: 6px; }
            .result-grid strong { font-size: 19px; }
          }

          @media (prefers-reduced-motion: reduce) {
            .question-panel,
            .result-panel,
            .answer-feedback {
              animation: none;
            }
          }
        `}</style>
      )}
    </>
  );
}
