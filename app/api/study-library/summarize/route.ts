
import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { createServerSupabaseClient } from '@/lib/supabase-server';

export const runtime = 'nodejs';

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
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(documentId)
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

    if (document.file_size && document.file_size > 20 * 1024 * 1024) {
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

    if (pdfBuffer.length > 20 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'This document exceeds the 20 MB processing limit.' },
        { status: 400 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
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
              text: `
You are an expert university study assistant.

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

Do not invent information that is not supported by the document.
If a section is not covered in the document, say so.
              `,
            },
          ],
        },
      ],
    });

    const summary = response.text?.trim();

    if (!summary) {
      return NextResponse.json(
        { error: 'Gemini did not return a summary. Please try again.' },
        { status: 502 }
      );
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
          error instanceof Error
            ? error.message
            : 'An unexpected error occurred while generating the summary.',
      },
      { status: 500 }
    );
  }
}
