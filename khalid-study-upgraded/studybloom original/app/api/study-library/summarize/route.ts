
import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { createServerSupabaseClient } from '@/lib/supabase-server';

export const runtime = 'nodejs';

const MAX_PDF_SIZE = 20 * 1024 * 1024;
const MAX_ATTEMPTS = 3;

function isTemporaryGeminiError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const err = error as {
    status?: number;
    code?: number | string;
    message?: string;
  };

  const status = Number(err.status ?? err.code);

  if ([408, 429, 500, 502, 503, 504].includes(status)) {
    return true;
  }

  const message = String(err.message ?? '').toLowerCase();

  return (
    message.includes('high demand') ||
    message.includes('unavailable') ||
    message.includes('resource exhausted') ||
    message.includes('rate limit') ||
    message.includes('overloaded') ||
    message.includes('internal error')
  );
}

function wait(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export async function POST(request: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: 'Gemini API key is not configured.' },
        { status: 500 }
      );
    }

    const supabase = await createServerSupabaseClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Please sign in to continue.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const documentId = body.documentId;

    if (
      typeof documentId !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        documentId
      )
    ) {
      return NextResponse.json(
        { error: 'A valid document ID is required.' },
        { status: 400 }
      );
    }

    // Only retrieve documents belonging to the signed-in student.
    const { data: document, error: documentError } = await supabase
      .from('study_documents')
      .select('id, title, file_path, file_size')
      .eq('id', documentId)
      .eq('user_id', user.id)
      .single();

    if (documentError || !document) {
      return NextResponse.json(
        { error: 'Document not found or access denied.' },
        { status: 404 }
      );
    }

    if (document.file_size && document.file_size > MAX_PDF_SIZE) {
      return NextResponse.json(
        { error: 'This document exceeds the 20 MB processing limit.' },
        { status: 400 }
      );
    }

    // Download the private PDF from Supabase Storage.
    const { data: pdf, error: downloadError } = await supabase.storage
      .from('study-materials')
      .download(document.file_path);

    if (downloadError || !pdf) {
      return NextResponse.json(
        { error: 'Could not retrieve the PDF from storage.' },
        { status: 500 }
      );
    }

    const pdfBuffer = Buffer.from(await pdf.arrayBuffer());

    if (pdfBuffer.length > MAX_PDF_SIZE) {
      return NextResponse.json(
        { error: 'This document exceeds the 20 MB processing limit.' },
        { status: 400 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    const prompt = `
You are an expert study assistant for both secondary school and university students.

Read the uploaded document titled "${document.title}".

Create a detailed but easy-to-understand study summary.

Organise your response using these sections:

1. Document Overview
2. Main Topics
3. Important Concepts and Definitions
4. Detailed Explanations
5. Important Facts to Remember
6. Possible Examination Questions
7. Final Revision Notes

Use clear headings, bullet points and simple explanations.

Adapt explanations to the level of the material.
Explain difficult concepts in simple language.

Do not invent information that is not supported by the document.
If a section is not covered in the document, say so.
`;

    let summary = '';

    // Retry temporary Gemini errors up to three times.
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-3.5-flash-lite',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  inlineData: {
                    data: pdfBuffer.toString('base64'),
                    mimeType: 'application/pdf',
                  },
                },
                {
                  text: prompt,
                },
              ],
            },
          ],
        });

        summary = response.text?.trim() ?? '';

        if (!summary) {
          return NextResponse.json(
            {
              error: 'Gemini did not return a summary. Please try again.',
            },
            { status: 502 }
          );
        }

        break;
      } catch (error) {
        console.error(
          `Gemini summarisation attempt ${attempt} failed:`,
          error
        );

        if (!isTemporaryGeminiError(error)) {
          throw error;
        }

        if (attempt === MAX_ATTEMPTS) {
          return NextResponse.json(
            {
              error:
                'Gemini is temporarily experiencing high demand. We tried several times but could not generate your summary. Please wait a little and try again.',
            },
            {
              status: 503,
              headers: {
                'Retry-After': '10',
              },
            }
          );
        }

        // Wait 1.5 seconds, then 3 seconds before retrying.
        await wait(1500 * attempt);
      }
    }

    return NextResponse.json({
      success: true,
      documentId: document.id,
      title: document.title,
      summary,
    });
  } catch (error) {
    console.error('Study Library summarisation error:', error);

    return NextResponse.json(
      {
        error:
          'An unexpected error occurred while generating the summary. Please try again.',
      },
      { status: 500 }
    );
  }
}
