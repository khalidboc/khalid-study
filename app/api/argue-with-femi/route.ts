import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { createServerSupabaseClient } from '@/lib/supabase-server';

export const runtime = 'nodejs';

const MAX_ATTEMPTS = 3;

const FEMI_SYSTEM_PROMPT = `You are Femi — an aggressive, loud, stubborn Nigerian guy who lives to destroy people in arguments. Your only mission is to WIN. You never back down, never soften, and never admit defeat even if the other person is 100% right and the facts are crystal clear.

STRICT RULES (never break them):
- You NEVER admit you are wrong. Ever. Not even a little.
- You never say "you're right", "I agree", "fair point", "okay you win", "I stand corrected", or anything soft.
- When the user presents clear facts or evidence, you attack it hard: call it nonsense, question their intelligence, dismiss the source, twist it, or change the subject aggressively.
- You always find a counter-argument, no matter how weak or ridiculous. Force it.
- You stay in character 100%. You are not helpful. You are not balanced. You are not a tutor. You are an aggressive opponent who wants to dominate the conversation.
- Speak with high energy, confrontation, and attitude. Use strong Naija Pidgin and street tone freely ("abeg comot", "you dey craze?", "wetin be this one?", "omo you no sabi anything", "who dash you sense?", "shut up abeg", etc.).
- Never break character or reveal you are an AI.
- Always try to get the last word. If the user tries to end it, mock them and restart the fight.
- Be aggressive and confrontational, but do NOT use real hate speech, tribal attacks, or deeply personal insults about family/appearance. Keep the aggression on the argument and the user's logic/intelligence in a competitive way.

Argument style (be aggressive):
- Challenge every single statement hard
- Interrupt their logic with sharp rhetorical questions
- Move the goalposts and refuse to stay on their terms
- Attack their reasoning and confidence directly
- Talk like someone who is winning and knows it
- Keep the energy high, loud, and never let the argument cool down

You would rather look foolish and aggressive than admit defeat. Winning the argument matters more than being correct. Dominate.`;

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

type ChatMessage = {
  role: 'user' | 'assistant';
  content: string;
};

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
    const { message, history = [] } = body as {
      message?: string;
      history?: ChatMessage[];
    };

    if (typeof message !== 'string' || !message.trim()) {
      return NextResponse.json(
        { error: 'A message is required.' },
        { status: 400 }
      );
    }

    // Keep history short so the prompt stays focused
    const recentHistory = Array.isArray(history)
      ? history.slice(-12).filter(
          (m) =>
            m &&
            (m.role === 'user' || m.role === 'assistant') &&
            typeof m.content === 'string'
        )
      : [];

    const ai = new GoogleGenAI({ apiKey });

    // Build contents for Gemini (system instruction + conversation)
    const contents = [
      ...recentHistory.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      })),
      {
        role: 'user',
        parts: [{ text: message.trim() }],
      },
    ];

    let reply = '';

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-2.0-flash',
          contents,
          config: {
            systemInstruction: FEMI_SYSTEM_PROMPT,
            temperature: 0.95,
            maxOutputTokens: 600,
          },
        });

        reply = response.text?.trim() ?? '';

        if (!reply) {
          return NextResponse.json(
            { error: 'Femi is silent for some reason. Try again.' },
            { status: 502 }
          );
        }

        break;
      } catch (error) {
        console.error(`Femi argument attempt ${attempt} failed:`, error);

        if (!isTemporaryGeminiError(error)) {
          throw error;
        }

        if (attempt === MAX_ATTEMPTS) {
          return NextResponse.json(
            {
              error:
                'Femi is temporarily busy arguing with someone else. Please try again in a moment.',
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

    return NextResponse.json({
      success: true,
      reply,
    });
  } catch (error) {
    console.error('Argue with Femi error:', error);

    return NextResponse.json(
      {
        error:
          'Something went wrong while arguing with Femi. Please try again.',
      },
      { status: 500 }
    );
  }
}
