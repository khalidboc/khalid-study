
'use client';

import { useEffect, useState } from 'react';
import {
  Upload,
  FileText,
  Trash2,
  Download,
  BookOpen,
  Loader2,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';

import { createClient } from '@/lib/supabase';

type StudyDocument = {
  id: string;
  title: string;
  file_name: string;
  file_path: string;
  file_size: number | null;
  processing_status: string;
  created_at: string;
  course_id: string | null;
};

type Course = {
  id: string;
  title: string;
  code: string;
};

const MAX_FILE_SIZE = 20 * 1024 * 1024;

export function StudyLibraryClient() {
  const [documents, setDocuments] = useState<StudyDocument[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [title, setTitle] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [summarizingId, setSummarizingId] = useState<string | null>(null);

  const [summaries, setSummaries] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const supabase = createClient();

  async function loadDocuments() {
    setLoading(true);
    setError('');

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError) throw authError;
      if (!authData.user) throw new Error('Please sign in.');

      const [documentResult, courseResult] = await Promise.all([
        supabase
          .from('study_documents')
          .select('*')
          .eq('user_id', authData.user.id)
          .order('created_at', { ascending: false }),

        supabase
          .from('courses')
          .select('id, title, code')
          .order('title', { ascending: true }),
      ]);

      if (documentResult.error) throw documentResult.error;
      if (courseResult.error) throw courseResult.error;

      setDocuments(documentResult.data || []);
      setCourses(courseResult.data || []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not load your library.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDocuments();
  }, []);

  async function handleUpload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage('');
    setError('');

    if (!selectedFile) {
      setError('Please select a PDF file.');
      return;
    }

    if (
      selectedFile.type !== 'application/pdf' &&
      !selectedFile.name.toLowerCase().endsWith('.pdf')
    ) {
      setError('Only PDF files are allowed.');
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      setError('Maximum file size is 20 MB.');
      return;
    }

    setUploading(true);
    let uploadedPath = '';

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError) throw authError;
      if (!authData.user) throw new Error('Please sign in first.');

      const user = authData.user;
      const safeName = selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');

      uploadedPath = `${user.id}/${crypto.randomUUID()}-${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from('study-materials')
        .upload(uploadedPath, selectedFile, {
          contentType: 'application/pdf',
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { error: insertError } = await supabase
        .from('study_documents')
        .insert({
          user_id: user.id,
          course_id: selectedCourse || null,
          title: title.trim() || selectedFile.name.replace(/\.pdf$/i, ''),
          file_name: selectedFile.name,
          file_path: uploadedPath,
          file_size: selectedFile.size,
          mime_type: 'application/pdf',
          processing_status: 'pending',
        });

      if (insertError) {
        await supabase.storage.from('study-materials').remove([uploadedPath]);
        throw insertError;
      }

      setMessage('Your document was uploaded successfully!');
      setTitle('');
      setSelectedCourse('');
      setSelectedFile(null);

      const fileInput = document.getElementById(
        'study-pdf'
      ) as HTMLInputElement | null;

      if (fileInput) fileInput.value = '';

      await loadDocuments();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Upload failed.'
      );
    } finally {
      setUploading(false);
    }
  }

  async function generateSummary(document: StudyDocument) {
    setError('');
    setMessage('');
    setSummarizingId(document.id);

    try {
      const response = await fetch('/api/study-library/summarize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          documentId: document.id,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Could not generate summary.');
      }

      if (!result.summary) {
        throw new Error('Gemini returned an empty summary.');
      }

      setSummaries((previous) => ({
        ...previous,
        [document.id]: result.summary,
      }));

      setMessage(`AI summary generated for ${document.title}!`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'AI summarisation failed.'
      );
    } finally {
      setSummarizingId(null);
    }
  }

  async function openDocument(document: StudyDocument) {
    setError('');

    try {
      const { data, error: urlError } = await supabase.storage
        .from('study-materials')
        .createSignedUrl(document.file_path, 60);

      if (urlError) throw urlError;

      window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not open document.'
      );
    }
  }

  async function deleteDocument(document: StudyDocument) {
    if (!window.confirm(`Delete "${document.title}"?`)) return;

    setError('');
    setMessage('');

    try {
      const { error: storageError } = await supabase.storage
        .from('study-materials')
        .remove([document.file_path]);

      if (storageError) throw storageError;

      const { error: deleteError } = await supabase
        .from('study_documents')
        .delete()
        .eq('id', document.id);

      if (deleteError) {
        throw new Error('The document record could not be deleted.');
      }

      setSummaries((previous) => {
        const updated = { ...previous };
        delete updated[document.id];
        return updated;
      });

      setMessage('Document deleted successfully.');
      await loadDocuments();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not delete document.'
      );
    }
  }

  function formatFileSize(bytes: number | null) {
    if (!bytes) return 'Unknown size';

    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '10px 0 40px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 15,
          marginBottom: 25,
        }}
      >
        <div>
          <p className="eyebrow">YOUR LEARNING SPACE</p>
          <h1 className="section-title">AI Study Library</h1>
          <p className="muted">
            Your lecture notes, past questions and AI-powered study assistant.
          </p>
        </div>

        <button
          type="button"
          className="btn"
          onClick={loadDocuments}
          disabled={loading}
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {message && (
        <div
          style={{
            padding: 13,
            borderRadius: 10,
            background: '#e8f8ed',
            color: '#176b36',
            marginBottom: 18,
          }}
        >
          {message}
        </div>
      )}

      {error && (
        <div
          style={{
            padding: 13,
            borderRadius: 10,
            background: '#fff0f0',
            color: '#b42318',
            marginBottom: 18,
          }}
        >
          {error}
        </div>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
          gap: 20,
          marginBottom: 30,
        }}
      >
        <section className="card" style={{ padding: 22, borderRadius: 16 }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <Upload size={21} />
            <h2 style={{ fontSize: 18, fontWeight: 700 }}>
              Upload study material
            </h2>
          </div>

          <p className="muted" style={{ margin: '10px 0 20px' }}>
            Upload lecture notes, textbooks or past questions in PDF format.
          </p>

          <form onSubmit={handleUpload}>
            <label htmlFor="study-title">Document title</label>
            <input
              id="study-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Introduction to Biology"
              style={{
                width: '100%',
                padding: 12,
                border: '1px solid #ddd',
                borderRadius: 9,
                margin: '7px 0 15px',
              }}
            />

            <label htmlFor="study-course">Associate with a course</label>
            <select
              id="study-course"
              value={selectedCourse}
              onChange={(event) => setSelectedCourse(event.target.value)}
              style={{
                width: '100%',
                padding: 12,
                border: '1px solid #ddd',
                borderRadius: 9,
                margin: '7px 0 15px',
                background: 'white',
              }}
            >
              <option value="">No course selected</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.code} - {course.title}
                </option>
              ))}
            </select>

            <label htmlFor="study-pdf">Select PDF file</label>
            <input
              id="study-pdf"
              type="file"
              accept=".pdf,application/pdf"
              onChange={(event) =>
                setSelectedFile(event.target.files?.[0] || null)
              }
              style={{
                width: '100%',
                padding: 12,
                border: '1px dashed #aaa',
                borderRadius: 9,
                margin: '7px 0 15px',
              }}
            />

            {selectedFile && (
              <p className="muted" style={{ fontSize: 13, marginBottom: 12 }}>
                {selectedFile.name} ({formatFileSize(selectedFile.size)})
              </p>
            )}

            <button
              type="submit"
              className="btn"
              disabled={uploading || !selectedFile}
              style={{
                width: '100%',
                justifyContent: 'center',
                opacity: uploading || !selectedFile ? 0.6 : 1,
              }}
            >
              {uploading ? (
                <>
                  <Loader2 size={17} /> Uploading...
                </>
              ) : (
                <>
                  <Upload size={17} /> Upload document
                </>
              )}
            </button>

            <p className="muted" style={{ fontSize: 12, marginTop: 12 }}>
              PDF only · Maximum 20 MB
            </p>
          </form>
        </section>

        <section
          className="card"
          style={{
            padding: 22,
            borderRadius: 16,
            background: '#f8f6ff',
          }}
        >
          <Sparkles size={28} style={{ marginBottom: 12 }} />

          <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 10 }}>
            Your AI learning assistant
          </h2>

          <p className="muted" style={{ lineHeight: 1.7 }}>
            Gemini can read your uploaded study materials and help you
            understand them.
          </p>

          <div style={{ marginTop: 20, display: 'grid', gap: 12 }}>
            {[
              'Generate lecture summaries',
              'Create questions and answers',
              'Build practice quizzes',
              'Explain difficult topics',
            ].map((feature) => (
              <div
                key={feature}
                style={{ display: 'flex', gap: 9, alignItems: 'center' }}
              >
                <span style={{ color: '#7354c7' }}>✦</span>
                <span style={{ fontSize: 14 }}>{feature}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="card" style={{ padding: 22, borderRadius: 16 }}>
        <div style={{ marginBottom: 20 }}>
          <h2 style={{ fontSize: 19, fontWeight: 700 }}>
            My study materials
          </h2>
          <p className="muted" style={{ fontSize: 13 }}>
            {documents.length} document(s) uploaded
          </p>
        </div>

        {loading ? (
          <div style={{ padding: 35, textAlign: 'center' }}>
            <Loader2 size={25} />
            <p className="muted" style={{ marginTop: 10 }}>
              Loading documents...
            </p>
          </div>
        ) : documents.length === 0 ? (
          <div style={{ padding: 35, textAlign: 'center' }}>
            <FileText size={40} style={{ marginBottom: 12, opacity: 0.5 }} />
            <h3 style={{ fontWeight: 700 }}>Your library is empty</h3>
            <p className="muted" style={{ marginTop: 8 }}>
              Upload your first PDF to get started.
            </p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 16 }}>
            {documents.map((document) => (
              <div
                key={document.id}
                style={{
                  padding: 16,
                  border: '1px solid #eee',
                  borderRadius: 12,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 15,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 13,
                      minWidth: 0,
                    }}
                  >
                    <FileText size={27} style={{ flexShrink: 0 }} />

                    <div style={{ minWidth: 0 }}>
                      <h3 style={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
                        {document.title}
                      </h3>
                      <p className="muted" style={{ fontSize: 12 }}>
                        {document.file_name} · {formatFileSize(document.file_size)}
                      </p>
                      <p className="muted" style={{ fontSize: 12 }}>
                        Uploaded{' '}
                        {new Date(document.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => openDocument(document)}
                    >
                      <Download size={16} /> Open
                    </button>

                    <button
                      type="button"
                      onClick={() => generateSummary(document)}
                      disabled={summarizingId !== null}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 7,
                        border: 0,
                        background: '#7354c7',
                        color: 'white',
                        padding: '9px 12px',
                        borderRadius: 9,
                        cursor: summarizingId !== null ? 'not-allowed' : 'pointer',
                        opacity: summarizingId !== null ? 0.6 : 1,
                      }}
                    >
                      {summarizingId === document.id ? (
                        <>
                          <Loader2 size={16} /> Generating...
                        </>
                      ) : (
                        <>
                          <Sparkles size={16} /> Generate AI Summary
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteDocument(document)}
                      title="Delete document"
                      style={{
                        border: '1px solid #f0caca',
                        background: '#fff5f5',
                        color: '#c53030',
                        padding: '9px 12px',
                        borderRadius: 9,
                        cursor: 'pointer',
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>

                {summaries[document.id] && (
                  <div
                    style={{
                      marginTop: 20,
                      padding: 18,
                      background: '#f8f6ff',
                      borderRadius: 12,
                      border: '1px solid #e9e1ff',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: 14,
                      }}
                    >
                      <h3
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          fontWeight: 700,
                        }}
                      >
                        <Sparkles size={18} />
                        AI Generated Summary
                      </h3>

                      <button
                        type="button"
                        onClick={() =>
                          setSummaries((previous) => {
                            const updated = { ...previous };
                            delete updated[document.id];
                            return updated;
                          })
                        }
                        style={{
                          border: 0,
                          background: 'transparent',
                          cursor: 'pointer',
                        }}
                        title="Close summary"
                      >
                        <X size={18} />
                      </button>
                    </div>

                    <div
                      style={{
                        whiteSpace: 'pre-wrap',
                        lineHeight: 1.8,
                        fontSize: 14,
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {summaries[document.id]}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
