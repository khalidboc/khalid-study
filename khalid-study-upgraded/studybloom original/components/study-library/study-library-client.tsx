
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Upload,
  FileText,
  Trash2,
  Download,
  Loader2,
  RefreshCw,
  Sparkles,
  X,
  BookOpen,
  FolderOpen,
  FileUp,
  CheckCircle2,
  Library,
  GraduationCap,
  Clock3,
  FileDown,
  Layers,
  ClipboardList,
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
  code: string | null;
};

const MAX_FILE_SIZE = 20 * 1024 * 1024;

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function StudyLibraryClient() {
  const [documents, setDocuments] = useState<StudyDocument[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [title, setTitle] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [summarizingId, setSummarizingId] = useState<string | null>(null);
  const [generatingFlashcardsId, setGeneratingFlashcardsId] = useState<string | null>(null);

  const [coursePickerDocument, setCoursePickerDocument] = useState<StudyDocument | null>(null);
  const [flashcardCourseId, setFlashcardCourseId] = useState('');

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
      setError(err instanceof Error ? err.message : 'Upload failed.');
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
        body: JSON.stringify({ documentId: document.id }),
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

  function startFlashcardGeneration(document: StudyDocument) {
    setError('');
    setMessage('');

    if (courses.length === 0) {
      setError(
        'You need to create a course first. Visit the Courses page, create a course, then return here to generate flashcards.'
      );
      return;
    }

    if (document.course_id) {
      generateFlashcards(document, document.course_id);
      return;
    }

    setFlashcardCourseId('');
    setCoursePickerDocument(document);
  }

  async function generateFlashcards(
    document: StudyDocument,
    courseId: string
  ) {
    if (!courseId) {
      setError('Please select a course for these flashcards.');
      return;
    }

    setError('');
    setMessage('');
    setGeneratingFlashcardsId(document.id);
    setCoursePickerDocument(null);

    try {
      const response = await fetch('/api/study-library/flashcards', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          documentId: document.id,
          courseId,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || 'Could not generate flashcards.'
        );
      }

      const count = Number(result.savedCount) || 0;

      setMessage(
        `${count} flashcards generated and saved for "${document.title}"!`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Flashcard generation failed. Please try again.'
      );
    } finally {
      setGeneratingFlashcardsId(null);
    }
  }

  function confirmFlashcardCourse() {
    if (!coursePickerDocument) return;

    if (!flashcardCourseId) {
      setError('Please select a course before continuing.');
      return;
    }

    generateFlashcards(coursePickerDocument, flashcardCourseId);
  }

  function closeCoursePicker() {
    setCoursePickerDocument(null);
    setFlashcardCourseId('');
  }

  function downloadSummaryPDF(document: StudyDocument) {
    const summary = summaries[document.id];

    if (!summary) {
      setError('Generate a summary before saving it.');
      return;
    }

    const printWindow = window.open('', '_blank');

    if (!printWindow) {
      setError(
        'Your browser blocked the PDF window. Please allow pop-ups for Khalid Study and try again.'
      );
      return;
    }

    const safeTitle = escapeHtml(document.title);
    const safeSummary = escapeHtml(summary);

    printWindow.document.open();
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>${safeTitle} - Khalid Study Summary</title>
          <style>
            * { box-sizing: border-box; }

            body {
              font-family: Arial, Helvetica, sans-serif;
              color: #29243d;
              max-width: 850px;
              margin: 0 auto;
              padding: 45px;
              line-height: 1.8;
            }

            .brand {
              color: #7857e8;
              font-size: 13px;
              font-weight: bold;
              letter-spacing: 1.5px;
              text-transform: uppercase;
            }

            h1 {
              font-size: 27px;
              margin: 12px 0 5px;
              color: #24213a;
            }

            .subtitle {
              color: #888399;
              font-size: 12px;
              padding-bottom: 20px;
              border-bottom: 2px solid #eee9ff;
              margin-bottom: 25px;
            }

            .summary {
              font-size: 13px;
              white-space: pre-wrap;
              overflow-wrap: anywhere;
              line-height: 1.9;
            }

            .footer {
              border-top: 1px solid #eee9ff;
              margin-top: 35px;
              padding-top: 14px;
              color: #888399;
              font-size: 10px;
              text-align: center;
            }

            @page {
              size: A4;
              margin: 18mm;
            }

            @media print {
              body {
                padding: 0;
                max-width: none;
              }

              .summary {
                font-size: 11pt;
              }
            }
          </style>
        </head>
        <body>
          <div class="brand">Khalid Study</div>
          <h1>${safeTitle}</h1>
          <div class="subtitle">AI-Generated Study Summary</div>
          <div class="summary">${safeSummary}</div>
          <div class="footer">
            Generated with Khalid Study · Learn smarter. Grow every day.
          </div>
          <script>
            window.onload = function() {
              window.focus();
              window.print();
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();

    setMessage('Your summary is ready to save as a PDF!');
    setError('');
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

  const totalSize = documents.reduce(
    (total, document) => total + (document.file_size || 0),
    0
  );

  return (
    <div className="library-page">
      <style jsx>{`
        .library-page {
          max-width: 1120px;
          margin: 0 auto;
          padding: 8px 0 45px;
        }

        .library-heading {
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          flex-wrap: wrap;
          gap: 18px;
          margin-bottom: 28px;
        }

        .library-heading h1 {
          font-size: clamp(25px, 3vw, 32px);
          font-weight: 800;
          margin: 7px 0;
          letter-spacing: -1.2px;
        }

        .library-heading p {
          margin: 0;
          font-size: 13px;
          line-height: 1.7;
        }

        .refresh-button {
          display: flex;
          align-items: center;
          gap: 8px;
          border: 1px solid #e9e5f2;
          background: white;
          color: #625c78;
          padding: 11px 15px;
          border-radius: 12px;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
        }

        .refresh-button:disabled {
          opacity: .55;
          cursor: not-allowed;
        }

        .library-stats {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 14px;
          margin-bottom: 24px;
        }

        .stat-card {
          background: white;
          border: 1px solid #eeedf4;
          border-radius: 17px;
          padding: 17px;
          display: flex;
          align-items: center;
          gap: 13px;
        }

        .stat-icon {
          width: 43px;
          height: 43px;
          display: grid;
          place-items: center;
          background: #f0edff;
          color: #7857e8;
          border-radius: 13px;
          flex-shrink: 0;
        }

        .stat-value {
          font-size: 21px;
          font-weight: 800;
          color: #24213a;
          font-family: Manrope, sans-serif;
        }

        .stat-label {
          color: #8b879e;
          font-size: 11px;
          margin-top: 3px;
        }

        .library-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.1fr) minmax(280px, .9fr);
          gap: 18px;
          margin-bottom: 25px;
          align-items: stretch;
        }

        .panel {
          background: white;
          border: 1px solid #eeedf4;
          border-radius: 19px;
          padding: 22px;
          min-width: 0;
        }

        .panel-heading {
          display: flex;
          align-items: center;
          gap: 11px;
          margin-bottom: 7px;
        }

        .panel-heading h2 {
          font-size: 17px;
          font-weight: 800;
          margin: 0;
        }

        .panel-description {
          color: #8b879e;
          font-size: 12px;
          line-height: 1.7;
          margin: 0 0 21px;
        }

        .form-label {
          display: block;
          font-size: 12px;
          font-weight: 700;
          color: #514d66;
          margin: 0 0 7px;
        }

        .form-field {
          width: 100%;
          min-width: 0;
          padding: 12px 13px;
          border: 1px solid #e8e6ef;
          border-radius: 11px;
          background: white;
          color: #24213a;
          outline: none;
          margin-bottom: 16px;
          font-size: 13px;
        }

        .form-field:focus {
          border-color: #9c88ef;
          box-shadow: 0 0 0 3px #f0edff;
        }

        .file-drop {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 15px;
          border: 1px dashed #c9bdf2;
          background: #faf9ff;
          border-radius: 13px;
          margin-bottom: 17px;
          cursor: pointer;
          transition: .2s;
        }

        .file-drop:hover {
          background: #f4f0ff;
          border-color: #967be8;
        }

        .file-drop input {
          display: none;
        }

        .file-drop-icon {
          width: 40px;
          height: 40px;
          display: grid;
          place-items: center;
          border-radius: 11px;
          color: #7857e8;
          background: #eee9ff;
          flex-shrink: 0;
        }

        .file-drop strong {
          display: block;
          font-size: 12px;
          color: #514d66;
          overflow-wrap: anywhere;
        }

        .file-drop small {
          display: block;
          font-size: 11px;
          color: #9692a8;
          margin-top: 4px;
        }

        .upload-button {
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 9px;
          width: 100%;
          padding: 13px;
          background: #7857e8;
          border: 0;
          color: white;
          border-radius: 12px;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          transition: .2s;
        }

        .upload-button:hover:not(:disabled) {
          background: #6846d7;
        }

        .upload-button:disabled {
          opacity: .55;
          cursor: not-allowed;
        }

        .ai-panel {
          background: linear-gradient(145deg, #f3efff, #fbfaff);
          border: 1px solid #e8e0ff;
          position: relative;
          overflow: hidden;
        }

        .ai-icon {
          width: 49px;
          height: 49px;
          display: grid;
          place-items: center;
          border-radius: 15px;
          background: white;
          color: #7857e8;
          box-shadow: 0 5px 15px rgba(65, 43, 130, .07);
          margin-bottom: 20px;
        }

        .ai-panel h2 {
          font-size: 19px;
          font-weight: 800;
          margin: 0 0 9px;
        }

        .ai-panel > p {
          color: #77718f;
          font-size: 12px;
          line-height: 1.8;
          margin: 0;
        }

        .feature-list {
          display: grid;
          gap: 14px;
          margin-top: 23px;
        }

        .feature-item {
          display: flex;
          align-items: center;
          gap: 10px;
          font-size: 12px;
          font-weight: 600;
          color: #514d66;
        }

        .feature-check {
          width: 23px;
          height: 23px;
          display: grid;
          place-items: center;
          background: white;
          color: #7857e8;
          border-radius: 8px;
          flex-shrink: 0;
        }

        .documents-panel {
          background: white;
          border: 1px solid #eeedf4;
          border-radius: 19px;
          padding: 22px;
        }

        .documents-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 12px;
          margin-bottom: 20px;
          flex-wrap: wrap;
        }

        .documents-header h2 {
          font-size: 18px;
          font-weight: 800;
          margin: 0 0 5px;
        }

        .documents-header p {
          color: #9692a8;
          font-size: 12px;
          margin: 0;
        }

        .document-card {
          padding: 17px;
          border: 1px solid #eeedf4;
          border-radius: 15px;
          transition: .2s;
          min-width: 0;
        }

        .document-card:hover {
          border-color: #d9cff8;
          box-shadow: 0 7px 22px rgba(48, 38, 91, .045);
        }

        .document-top {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 14px;
          flex-wrap: wrap;
        }

        .document-info {
          display: flex;
          align-items: center;
          gap: 13px;
          min-width: 0;
          flex: 1;
        }

        .document-icon {
          width: 45px;
          height: 45px;
          display: grid;
          place-items: center;
          color: #7857e8;
          background: #f0edff;
          border-radius: 12px;
          flex-shrink: 0;
        }

        .document-title {
          font-size: 13px;
          font-weight: 800;
          margin: 0 0 5px;
          overflow-wrap: anywhere;
        }

        .document-meta {
          font-size: 11px;
          color: #9692a8;
          line-height: 1.7;
          overflow-wrap: anywhere;
        }

        .document-actions {
          display: flex;
          align-items: center;
          gap: 7px;
          flex-wrap: wrap;
        }

        .action-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          padding: 9px 11px;
          border-radius: 10px;
          border: 1px solid #e9e5f2;
          background: white;
          color: #625c78;
          font-size: 11px;
          font-weight: 700;
          cursor: pointer;
          transition: .2s;
        }

        .action-button:hover:not(:disabled) {
          background: #f8f6ff;
          border-color: #d7cdf7;
        }

        .action-button.ai {
          background: #7857e8;
          border-color: #7857e8;
          color: white;
        }

        .action-button.ai:hover:not(:disabled) {
          background: #6846d7;
        }

        .action-button:disabled {
          opacity: .55;
          cursor: not-allowed;
        }

        .action-button.delete {
          color: #c53030;
          border-color: #f3dada;
          background: #fffafa;
        }

        .action-button.flashcard {
          color: #6846d7;
          border-color: #dcd2ff;
          background: #f5f2ff;
        }

        .action-button.flashcard:hover:not(:disabled) {
          background: #ece6ff;
        }

        .summary-box {
          margin-top: 18px;
          padding: 18px;
          background: #faf9ff;
          border: 1px solid #e9e1ff;
          border-radius: 13px;
        }

        .summary-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 10px;
          margin-bottom: 13px;
          flex-wrap: wrap;
        }

        .summary-header h3 {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 13px;
          font-weight: 800;
          margin: 0;
          color: #59449c;
        }

        .summary-actions {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .save-pdf-button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          padding: 9px 12px;
          border: 0;
          border-radius: 9px;
          background: #7857e8;
          color: white;
          font-size: 11px;
          font-weight: 700;
          cursor: pointer;
        }

        .save-pdf-button:hover {
          background: #6846d7;
        }

        .close-summary {
          display: grid;
          place-items: center;
          border: 0;
          background: transparent;
          color: #89839c;
          cursor: pointer;
          padding: 5px;
        }

        .summary-content {
          white-space: pre-wrap;
          line-height: 1.85;
          font-size: 13px;
          color: #514d66;
          overflow-wrap: anywhere;
        }

        .empty-state {
          text-align: center;
          padding: 48px 15px;
        }

        .empty-icon {
          width: 65px;
          height: 65px;
          display: grid;
          place-items: center;
          background: #f3f0ff;
          color: #7857e8;
          border-radius: 20px;
          margin: 0 auto 17px;
        }

        .empty-state h3 {
          font-size: 15px;
          font-weight: 800;
          margin: 0 0 7px;
        }

        .empty-state p {
          font-size: 12px;
          color: #9692a8;
          margin: 0;
        }

        .notice {
          padding: 13px 15px;
          border-radius: 12px;
          margin-bottom: 16px;
          font-size: 13px;
          line-height: 1.6;
        }

        .notice.success {
          background: #eaf8ef;
          color: #176b36;
          border: 1px solid #d5f0df;
        }

        .notice.error {
          background: #fff0f0;
          color: #b42318;
          border: 1px solid #f8dada;
        }

        .success-link {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          margin-left: 8px;
          color: #176b36;
          font-weight: 800;
          text-decoration: underline;
        }

        .course-modal-backdrop {
          position: fixed;
          inset: 0;
          z-index: 1000;
          display: grid;
          place-items: center;
          padding: 20px;
          background: rgba(25, 20, 45, .55);
          backdrop-filter: blur(4px);
        }

        .course-modal {
          width: 100%;
          max-width: 440px;
          background: white;
          border-radius: 20px;
          padding: 25px;
          box-shadow: 0 20px 70px rgba(20, 15, 45, .2);
        }

        .course-modal-top {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 15px;
          margin-bottom: 18px;
        }

        .course-modal-icon {
          width: 46px;
          height: 46px;
          display: grid;
          place-items: center;
          background: #f0edff;
          color: #7857e8;
          border-radius: 14px;
          margin-bottom: 13px;
        }

        .course-modal h2 {
          margin: 0 0 7px;
          color: #24213a;
          font-size: 19px;
          font-weight: 800;
        }

        .course-modal p {
          margin: 0;
          color: #89839c;
          font-size: 12px;
          line-height: 1.7;
        }

        .modal-close {
          display: grid;
          place-items: center;
          padding: 6px;
          border: 0;
          background: #f5f3fa;
          color: #77718f;
          border-radius: 9px;
          cursor: pointer;
        }

        .modal-label {
          display: block;
          margin-bottom: 8px;
          color: #514d66;
          font-size: 12px;
          font-weight: 700;
        }

        .modal-select {
          width: 100%;
          padding: 13px;
          border: 1px solid #e8e6ef;
          border-radius: 11px;
          background: white;
          color: #24213a;
          font-size: 13px;
          outline: none;
        }

        .modal-select:focus {
          border-color: #9c88ef;
          box-shadow: 0 0 0 3px #f0edff;
        }

        .modal-actions {
          display: flex;
          justify-content: flex-end;
          gap: 9px;
          margin-top: 22px;
        }

        .modal-cancel,
        .modal-submit {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          padding: 11px 15px;
          border-radius: 10px;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }

        .modal-cancel {
          border: 1px solid #e9e5f2;
          background: white;
          color: #625c78;
        }

        .modal-submit {
          border: 0;
          background: #7857e8;
          color: white;
        }

        .modal-submit:disabled {
          opacity: .5;
          cursor: not-allowed;
        }

        .spin {
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }

        @media (max-width: 760px) {
          .library-grid {
            grid-template-columns: 1fr;
          }

          .library-stats {
            gap: 9px;
          }

          .stat-card {
            padding: 12px;
            gap: 8px;
          }

          .stat-icon {
            width: 36px;
            height: 36px;
          }

          .stat-value {
            font-size: 18px;
          }

          .stat-label {
            font-size: 10px;
          }
        }

        @media (max-width: 480px) {
          .library-stats {
            grid-template-columns: 1fr;
          }

          .stat-card {
            padding: 13px;
          }

          .panel,
          .documents-panel {
            padding: 17px;
            border-radius: 16px;
          }

          .document-actions {
            width: 100%;
          }

          .action-button {
            flex: 1;
          }

          .action-button.delete {
            flex: 0 0 auto;
          }

          .document-top {
            gap: 13px;
          }

          .summary-actions {
            width: 100%;
            justify-content: flex-end;
          }

          .course-modal {
            padding: 20px;
          }

          .modal-actions {
            flex-direction: column-reverse;
          }

          .modal-cancel,
          .modal-submit {
            width: 100%;
          }
        }
      `}</style>

      <div className="library-heading">
        <div>
          <div className="eyebrow">YOUR LEARNING SPACE</div>
          <h1>AI Study Library</h1>
          <p className="muted">
            Keep your study materials organised and let AI help you learn smarter.
          </p>
        </div>

        <button
          type="button"
          className="refresh-button"
          onClick={loadDocuments}
          disabled={loading}
        >
          <RefreshCw size={15} className={loading ? 'spin' : ''} />
          Refresh library
        </button>
      </div>

      {message && (
        <div className="notice success">
          <CheckCircle2
            size={16}
            style={{ verticalAlign: 'middle', marginRight: 7 }}
          />
          {message}
          {message.includes('flashcards generated and saved') && (
            <Link href="/learn/flashcards" className="success-link">
              View flashcards <ClipboardList size={14} />
            </Link>
          )}
        </div>
      )}

      {error && <div className="notice error">{error}</div>}

      <div className="library-stats">
        <div className="stat-card">
          <div className="stat-icon">
            <FileText size={20} />
          </div>
          <div>
            <div className="stat-value">{documents.length}</div>
            <div className="stat-label">Uploaded documents</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">
            <GraduationCap size={21} />
          </div>
          <div>
            <div className="stat-value">{courses.length}</div>
            <div className="stat-label">Available courses</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon">
            <Library size={20} />
          </div>
          <div>
            <div className="stat-value">
              {totalSize >= 1024 * 1024
                ? `${(totalSize / (1024 * 1024)).toFixed(1)} MB`
                : `${(totalSize / 1024).toFixed(0)} KB`}
            </div>
            <div className="stat-label">Library storage used</div>
          </div>
        </div>
      </div>

      <div className="library-grid">
        <section className="panel">
          <div className="panel-heading">
            <div className="stat-icon">
              <FileUp size={20} />
            </div>
            <h2>Upload study material</h2>
          </div>

          <p className="panel-description">
            Add your lecture notes, textbooks, handouts or past questions.
          </p>

          <form onSubmit={handleUpload}>
            <label className="form-label" htmlFor="study-title">
              Document title
            </label>
            <input
              id="study-title"
              className="form-field"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Introduction to Biology"
            />

            <label className="form-label" htmlFor="study-course">
              Associate with a course
            </label>
            <select
              id="study-course"
              className="form-field"
              value={selectedCourse}
              onChange={(event) => setSelectedCourse(event.target.value)}
            >
              <option value="">No course selected</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.code} - {course.title}
                </option>
              ))}
            </select>

            <label className="form-label">Select your PDF</label>
            <label className="file-drop" htmlFor="study-pdf">
              <span className="file-drop-icon">
                <Upload size={20} />
              </span>
              <span style={{ minWidth: 0 }}>
                <strong>
                  {selectedFile ? selectedFile.name : 'Choose a PDF file'}
                </strong>
                <small>
                  {selectedFile
                    ? formatFileSize(selectedFile.size)
                    : 'Click here to browse your device · Maximum 20 MB'}
                </small>
              </span>
              <input
                id="study-pdf"
                type="file"
                accept=".pdf,application/pdf"
                onChange={(event) =>
                  setSelectedFile(event.target.files?.[0] || null)
                }
              />
            </label>

            <button
              type="submit"
              className="upload-button"
              disabled={uploading || !selectedFile}
            >
              {uploading ? (
                <>
                  <Loader2 size={17} className="spin" />
                  Uploading your document...
                </>
              ) : (
                <>
                  <Upload size={17} />
                  Upload document
                </>
              )}
            </button>

            <p
              className="muted"
              style={{ fontSize: 11, textAlign: 'center', margin: '12px 0 0' }}
            >
              PDF files only · Maximum file size: 20 MB
            </p>
          </form>
        </section>

        <section className="panel ai-panel">
          <div className="ai-icon">
            <Sparkles size={25} />
          </div>

          <h2>Your AI learning assistant</h2>
          <p>
            Turn your study materials into easier-to-understand learning
            resources with the help of Gemini AI.
          </p>

          <div className="feature-list">
            {[
              'Generate detailed study summaries',
              'Create question-and-answer flashcards',
              'Prepare for exams and tests',
              'Understand difficult topics',
            ].map((feature) => (
              <div className="feature-item" key={feature}>
                <span className="feature-check">
                  <CheckCircle2 size={15} />
                </span>
                {feature}
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="documents-panel">
        <div className="documents-header">
          <div>
            <h2>My study materials</h2>
            <p>
              {documents.length}{' '}
              {documents.length === 1 ? 'document' : 'documents'} in your library
            </p>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              color: '#9692a8',
              fontSize: 11,
            }}
          >
            <BookOpen size={15} />
            Your personal collection
          </div>
        </div>

        {loading ? (
          <div className="empty-state">
            <Loader2 size={27} className="spin" />
            <p style={{ marginTop: 12 }}>Loading your study materials...</p>
          </div>
        ) : documents.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <FolderOpen size={30} />
            </div>
            <h3>Your library is waiting!</h3>
            <p>
              Upload your first PDF and start building your study collection.
            </p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 13 }}>
            {documents.map((document) => (
              <article className="document-card" key={document.id}>
                <div className="document-top">
                  <div className="document-info">
                    <div className="document-icon">
                      <FileText size={22} />
                    </div>

                    <div style={{ minWidth: 0 }}>
                      <h3 className="document-title">{document.title}</h3>
                      <div className="document-meta">
                        {document.file_name} · {formatFileSize(document.file_size)}
                      </div>
                      <div className="document-meta">
                        <Clock3
                          size={11}
                          style={{ verticalAlign: 'middle', marginRight: 4 }}
                        />
                        Uploaded {new Date(document.created_at).toLocaleDateString()}
                      </div>
                    </div>
                  </div>

                  <div className="document-actions">
                    <button
                      type="button"
                      className="action-button"
                      onClick={() => openDocument(document)}
                    >
                      <Download size={14} />
                      Open
                    </button>

                    <button
                      type="button"
                      className="action-button ai"
                      onClick={() => generateSummary(document)}
                      disabled={
                        summarizingId !== null ||
                        generatingFlashcardsId !== null
                      }
                    >
                      {summarizingId === document.id ? (
                        <>
                          <Loader2 size={14} className="spin" />
                          Generating...
                        </>
                      ) : (
                        <>
                          <Sparkles size={14} />
                          AI Summary
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      className="action-button flashcard"
                      onClick={() => startFlashcardGeneration(document)}
                      disabled={
                        generatingFlashcardsId !== null ||
                        summarizingId !== null
                      }
                    >
                      {generatingFlashcardsId === document.id ? (
                        <>
                          <Loader2 size={14} className="spin" />
                          Creating...
                        </>
                      ) : (
                        <>
                          <Layers size={14} />
                          Generate Flashcards
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      className="action-button delete"
                      onClick={() => deleteDocument(document)}
                      title="Delete document"
                      aria-label={`Delete ${document.title}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                {summaries[document.id] && (
                  <div className="summary-box">
                    <div className="summary-header">
                      <h3>
                        <Sparkles size={17} />
                        AI Generated Summary
                      </h3>

                      <div className="summary-actions">
                        <button
                          type="button"
                          className="save-pdf-button"
                          onClick={() => downloadSummaryPDF(document)}
                        >
                          <FileDown size={15} />
                          Save as PDF
                        </button>

                        <button
                          type="button"
                          className="close-summary"
                          onClick={() =>
                            setSummaries((previous) => {
                              const updated = { ...previous };
                              delete updated[document.id];
                              return updated;
                            })
                          }
                          title="Close summary"
                          aria-label="Close summary"
                        >
                          <X size={18} />
                        </button>
                      </div>
                    </div>

                    <div className="summary-content">
                      {summaries[document.id]}
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {coursePickerDocument && (
        <div
          className="course-modal-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              closeCoursePicker();
            }
          }}
        >
          <div
            className="course-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="course-modal-title"
          >
            <div className="course-modal-top">
              <div>
                <div className="course-modal-icon">
                  <Layers size={23} />
                </div>
                <h2 id="course-modal-title">Choose a course</h2>
                <p>
                  Which course should these flashcards belong to?
                  Your PDF, <strong>{coursePickerDocument.title}</strong>, will
                  be used to create them.
                </p>
              </div>

              <button
                type="button"
                className="modal-close"
                onClick={closeCoursePicker}
                aria-label="Close course selection"
              >
                <X size={18} />
              </button>
            </div>

            <label className="modal-label" htmlFor="flashcard-course">
              Select course
            </label>

            <select
              id="flashcard-course"
              className="modal-select"
              value={flashcardCourseId}
              onChange={(event) => setFlashcardCourseId(event.target.value)}
            >
              <option value="">Choose a course...</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.code} - {course.title}
                </option>
              ))}
            </select>

            <div className="modal-actions">
              <button
                type="button"
                className="modal-cancel"
                onClick={closeCoursePicker}
              >
                Cancel
              </button>

              <button
                type="button"
                className="modal-submit"
                onClick={confirmFlashcardCourse}
                disabled={!flashcardCourseId}
              >
                <Sparkles size={15} />
                Generate flashcards
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
