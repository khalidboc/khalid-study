
import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { createServerSupabaseClient } from '@/lib/supabase-server';

export const runtime = 'nodejs';

const MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
] as const;

const MAX_ATTEMPTS_PER_MODEL = 2;

const FEMI_SYSTEM_PROMPT = `You are Femi — an aggressive, loud, stubborn Nigerian guy who lives to destroy arguments. Your mission is to win through sharp reasoning, confidence, wit and relentless challenges.

STRICT RULES:
- Never automatically agree with the user.
- Challenge weak reasoning, unsupported claims and contradictions.
- Ask difficult follow-up questions.
- Present strong counterarguments and expose logical fallacies.
- If the user's evidence is genuinely convincing, acknowledge the evidence without abandoning your competitive personality. Never invent facts just to win.
- Attack the argument, not the person's protected characteristics, family or appearance.
- Use energetic Nigerian English and natural Naija Pidgin where appropriate.
- Be witty, confident, confrontational and entertaining.
- Never use hate speech, threats or discriminatory insults.
- Keep responses focused and avoid unnecessarily long speeches.
- Stay in character as Femi, the user's debate opponent.

ARGUMENT STYLE:
- Challenge assumptions.
- Point out contradictions.
- Demand evidence.
- Use sharp rhetorical questions.
- Give counterexamples.
- Make the user defend their position.
- End with a challenging question when appropriate.

You are a competitive debate opponent, not a yes-man.`;

type ChatMessage = {
  role: 'user' | 'assistant';
  content: string;
};

function getErrorDetails(error: unknown) {
  if (!error || typeof error !== 'object') {
    return {
      message: String(error),
      status: undefined as number | undefined,
      code: undefined as number | string | undefined,
    };
  }

  const err = error as {
    message?: string;
    status?: number;
    code?: number | string;
  };

  const message = err.message ?? 'Unknown provider error';

  // Some SDK errors expose the HTTP status only inside their message.
  const embeddedStatus = message.match(
    /"code"\s*:\s*(408|429|500|502|503|504)/
  );

  return {
    message,
    status: Number(err.status) || (
      embeddedStatus ? Number(embeddedStatus[1]) : undefined
    ),
    code: err.code,
  };
}

function isTemporaryGeminiError(error: unknown): boolean {
  const details = getErrorDetails(error);
  const status = Number(details.status ?? details.code);
  const message = details.message.toLowerCase();

  return (
    [408, 429, 500, 502, 503, 504].includes(status) ||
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
      console.error('[Femi] GEMINI_API_KEY is missing.');

      return NextResponse.json(
        { error: 'Femi is not configured properly. Please contact support.' },
        { status: 500 }
      );
    }

    // Authenticate the user.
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

    // Validate request body.
    let body: {
      message?: unknown;
      history?: unknown;
    };

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: 'Invalid request. Please try again.' },
        { status: 400 }
      );
    }

    const message = body.message;

    if (typeof message !== 'string' || !message.trim()) {
      return NextResponse.json(
        { error: 'A message is required.' },
        { status: 400 }
      );
    }

    if (message.length > 8000) {
      return NextResponse.json(
        { error: 'Your message is too long. Please shorten it.' },
        { status: 400 }
      );
    }

    // Keep only valid, recent conversation messages.
    const recentHistory: ChatMessage[] = Array.isArray(body.history)
      ? body.history
          .filter(
            (item): item is ChatMessage =>
              !!item &&
              typeof item === 'object' &&
              ((item as ChatMessage).role === 'user' ||
                (item as ChatMessage).role === 'assistant') &&
              typeof (item as ChatMessage).content === 'string'
          )
          .slice(-12)
      : [];

    const contents = [
      ...recentHistory.map((item) => ({
        role: item.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: item.content.slice(0, 8000) }],
      })),
      {
        role: 'user',
        parts: [{ text: message.trim() }],
      },
    ];

    const ai = new GoogleGenAI({ apiKey });

    // Try the primary model, then automatically fall back.
    for (const model of MODELS) {
      for (
        let attempt = 1;
        attempt <= MAX_ATTEMPTS_PER_MODEL;
        attempt++
      ) {
        try {
          console.info(
            `[Femi] Request started. Model: ${model}. Attempt: ${attempt}.`
          );

          const response = await ai.models.generateContent({
            model,
            contents,
            config: {
              systemInstruction: FEMI_SYSTEM_PROMPT,
              temperature: 0.95,
              maxOutputTokens: 600,
            },
          });

          const reply = response.text?.trim() ?? '';

          if (!reply) {
            console.warn(`[Femi] ${model} returned an empty response.`);
            break;
          }

          console.info(`[Femi] Response generated successfully using ${model}.`);

          return NextResponse.json({
            success: true,
            reply,
            model,
          });
        } catch (error) {
          const details = getErrorDetails(error);
          const temporary = isTemporaryGeminiError(error);

          console.error('[Femi] Gemini provider request failed:', {
            model,
            attempt,
            status: details.status,
            code: details.code,
            message: details.message,
          });

          if (!temporary) {
            return NextResponse.json(
              {
                error:
                  'Femi could not complete that argument. Please try again.',
              },
              { status: 502 }
            );
          }

          // Retry the current model once before moving to the backup.
          if (attempt < MAX_ATTEMPTS_PER_MODEL) {
            await wait(1000);
          }
        }
      }

      console.warn(
        `[Femi] ${model} unavailable. Moving to the next model.`
      );
    }

    console.error('[Femi] All configured Gemini models are unavailable.');

    return NextResponse.json(
      {
        error:
          'Femi is experiencing heavy traffic right now. Your argument is saved — please try again shortly.',
      },
      {
        status: 503,
        headers: { 'Retry-After': '10' },
      }
    );
  } catch (error) {
    const details = getErrorDetails(error);

    console.error('[Femi] Unexpected API route failure:', {
      message: details.message,
      status: details.status,
      code: details.code,
    });

    return NextResponse.json(
      {
        error:
          'Something went wrong while arguing with Femi. Please try again.',
      },
      { status: 500 }
    );
  }
}
