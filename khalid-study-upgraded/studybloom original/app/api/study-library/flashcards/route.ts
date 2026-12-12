
import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { createServerSupabaseClient } from '@/lib/supabase-server';

export const runtime = 'nodejs';

const MAX_PDF_SIZE = 20 * 1024 * 1024;
const MAX_ATTEMPTS = 3;

type GeneratedCard = {
  front: string;
  back: string;
  options: string[];
  correct_answer: string;
  explanation: string;
};

function isTemporaryGeminiError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;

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

function parseCards(text: string): GeneratedCard[] {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');

  const parsed = JSON.parse(cleaned);
  const cards = Array.isArray(parsed) ? parsed : parsed.cards;

  if (!Array.isArray(cards)) {
    throw new Error('Invalid flashcard response.');
  }

  return cards
    .filter((card: unknown) => {
      if (!card || typeof card !== 'object') return false;

      const item = card as Record<string, unknown>;

      return (
        typeof item.front === 'string' &&
        typeof item.back === 'string' &&
        Array.isArray(item.options) &&
        item.options.length === 4 &&
        item.options.every(
          (option: unknown) =>
            typeof option === 'string' && option.trim().length > 0
        ) &&
        typeof item.correct_answer === 'string' &&
        typeof item.explanation === 'string'
      );
    })
    .map((card: Record<string, unknown>) => {
      const options = (card.options as string[]).map((option) =>
        option.trim()
      );

      const correctAnswer = String(card.correct_answer).trim();

      const matchingOption = options.find(
        (option) =>
          option.toLowerCase() === correctAnswer.toLowerCase()
      );

      return {
        front: String(card.front).trim(),
        back: matchingOption ?? correctAnswer,
        options,
        correct_answer: matchingOption ?? correctAnswer,
        explanation: String(card.explanation).trim(),
      };
    })
    .filter((card) => {
      const uniqueOptions = new Set(
        card.options.map((option) => option.toLowerCase())
      );

      return (
        card.front.length > 0 &&
        card.front.length <= 400 &&
        card.back.length > 0 &&
        card.back.length <= 400 &&
        card.options.length === 4 &&
        uniqueOptions.size === 4 &&
        card.options.every((option) => option.length <= 300) &&
        card.options.some(
          (option) =>
            option.toLowerCase() === card.correct_answer.toLowerCase()
        ) &&
        card.explanation.length > 0 &&
        card.explanation.length <= 1000
      );
    })
    .slice(0, 20);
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
    const courseId = body.courseId;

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

    if (
      typeof courseId !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        courseId
      )
    ) {
      return NextResponse.json(
        { error: 'Please select a valid course for these flashcards.' },
        { status: 400 }
      );
    }

    // Confirm that the selected course belongs to the signed-in student.
    const { data: course, error: courseError } = await supabase
      .from('courses')
      .select('id')
      .eq('id', courseId)
      .eq('user_id', user.id)
      .single();

    if (courseError || !course) {
      return NextResponse.json(
        { error: 'Course not found or access denied.' },
        { status: 404 }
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
You are an expert educational assessment designer.

Read the uploaded study document titled "${document.title}".

Create exactly 15 high-quality multiple-choice assessment questions
based ONLY on information contained in the uploaded document.

STUDENT LEVEL:
- Support both secondary school students and university students.
- Match the difficulty to the academic material in the document.
- Use clear, age-appropriate and academically correct language.
- Avoid unnecessarily complicated wording.

QUESTION REQUIREMENTS:
- Create 15 distinct questions.
- Each question must test an important concept, definition, principle,
  fact, application or understanding from the document.
- Ask one clear question per item.
- Avoid duplicate or nearly identical questions.
- Include a sensible mixture of recall, understanding and application
  questions where the material allows.
- Do not invent facts or use outside information.

ANSWER OPTIONS:
- Every question MUST have exactly four answer options.
- The four options must be distinct.
- There must be exactly ONE correct answer.
- The incorrect options must be plausible but clearly incorrect
  according to the document.
- Do not use "All of the above" or "None of the above".
- The correct_answer field MUST contain the complete text of one
  of the four options, not its letter.

EXPLANATIONS:
- Give a short but meaningful academic explanation.
- Explain why the correct answer is correct.
- Keep the explanation understandable and useful for learning.
- Base explanations only on the uploaded document.

Return ONLY valid JSON. Do not include markdown fences,
introductions or commentary.

Use this exact structure:

{
  "cards": [
    {
      "front": "Question goes here",
      "back": "The complete correct answer goes here",
      "options": [
        "First answer option",
        "Second answer option",
        "Third answer option",
        "Fourth answer option"
      ],
      "correct_answer": "The complete correct answer goes here",
      "explanation": "Explain why this answer is correct."
    }
  ]
}
`;

    let cards: GeneratedCard[] = [];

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
                { text: prompt },
              ],
            },
          ],
        });

        const resultText = response.text?.trim() ?? '';

        if (!resultText) {
          throw new Error('Gemini returned an empty response.');
        }

        cards = parseCards(resultText);

        if (cards.length < 5) {
          throw new Error(
            'Gemini generated too few valid multiple-choice questions.'
          );
        }

        break;
      } catch (error) {
        console.error(
          `Gemini flashcard attempt ${attempt} failed:`,
          error
        );

        if (!isTemporaryGeminiError(error)) {
          throw error;
        }

        if (attempt === MAX_ATTEMPTS) {
          return NextResponse.json(
            {
              error:
                'Gemini is temporarily experiencing high demand. Please wait a little and try again.',
            },
            {
              status: 503,
              headers: { 'Retry-After': '10' },
            }
          );
        }

        await wait(1500 * attempt);
      }
    }

    if (!cards.length) {
      return NextResponse.json(
        {
          error:
            'No valid multiple-choice questions were generated. Please try again.',
        },
        { status: 502 }
      );
    }

    // Save all assessment information to the signed-in student's account.
    const records = cards.map((card) => ({
      user_id: user.id,
      course_id: courseId,
      front: card.front,
      back: card.back,
      options: card.options,
      correct_answer: card.correct_answer,
      explanation: card.explanation,
      ease_factor: 2.5,
      interval_days: 0,
      repetitions: 0,
      flagged_revision: false,
    }));

    const { error: insertError } = await supabase
      .from('flashcards')
      .insert(records);

    if (insertError) {
      console.error('Flashcard database insert error:', insertError);

      return NextResponse.json(
        {
          error:
            'The questions were generated but could not be saved. Please try again.',
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      documentId: document.id,
      title: document.title,
      courseId,
      savedCount: records.length,
    });
  } catch (error) {
    console.error('Study Library flashcard generation error:', error);

    return NextResponse.json(
      {
        error:
          'An unexpected error occurred while generating flashcards. Please try again.',
      },
      { status: 500 }
    );
  }
}
