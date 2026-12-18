/**
 * The Gemini call for the doubt solver. Plain-text answer, not JSON.
 *
 * Time: the whole step has a 20 s budget (API Gateway gives up at ~29 s).
 * - gemini-3.8-flash first, with at most PRIMARY_MAX_MS of that budget.
 * - If it fails (busy, error, too slow, empty reply), gemini-3.5-flash-lite gets
 *   the time that is left (at least FALLBACK_MIN_MS).
 * - A rejected API key is a setup problem: no fallback (the same key would fail).
 */

const PRIMARY_MODEL = 'gemini-3.8-flash';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';

/** Budget for all Gemini calls of one question. */
export const GEMINI_BUDGET_MS = 20_000;
/** The primary model may use at most this much, so the Lite fallback always has time. */
const PRIMARY_MAX_MS = 8_000; // so Lite gets at least 12 s of the 20 s budget
/** Don't start the fallback with less time than this. */
const FALLBACK_MIN_MS = 3_000;
/** Answers are short; extra room because "thinking" tokens can count toward the limit. */
const MAX_OUTPUT_TOKENS = 2048;

/** An error with a message that is safe to show to the user. */
export class TutorError extends Error {
  constructor(
    message: string,
    readonly statusCode: number,
    readonly userMessage: string,
  ) {
    super(message);
    this.name = 'TutorError';
  }
}

const SETUP_PROBLEM = 'The AI tutor is not set up correctly. Please try again later.';
const UNAVAILABLE = 'The AI tutor is busy right now. Please try again in a minute.';

type GeminiResponse = {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: Record<string, number>;
};

function log(message: string, details: Record<string, unknown> = {}) {
  console.log(JSON.stringify({ message, ...details }));
}

/** One request. Throws TutorError for a rejected key, Error for anything else. */
async function callModel(model: string, prompt: string, timeoutMs: number): Promise<string> {
  // NEVER log apiKey (not even part of it).
  const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  if (!apiKey) throw new TutorError('GEMINI_API_KEY is not set', 500, SETUP_PROBLEM);

  const started = Date.now();
  const logCall = (outcome: string, extra: Record<string, unknown> = {}) =>
    log('Gemini call', { model, outcome, ms: Date.now() - started, timeoutMs, ...extra });

  let data: GeminiResponse;
  try {
    const res = await fetch(`${API_BASE}/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          temperature: 0.3,
          // Less thinking = faster answer. Only the primary model (Lite thinks little anyway).
          ...(model === PRIMARY_MODEL ? { thinkingConfig: { thinkingLevel: 'low' } } : {}),
        },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.status === 401 || res.status === 403) {
      logCall(`HTTP ${res.status}`);
      throw new TutorError(`${model}: HTTP ${res.status} (API key rejected)`, 500, SETUP_PROBLEM);
    }
    if (!res.ok) {
      const body = (await res.text()).slice(0, 500); // error bodies never contain the key
      logCall(`HTTP ${res.status}`, { body });
      throw new Error(`${model}: HTTP ${res.status}`);
    }
    data = (await res.json()) as GeminiResponse;
  } catch (err) {
    if (err instanceof TutorError) throw err;
    if (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
      logCall('timeout');
      throw new Error(`${model}: no reply within ${Math.round(timeoutMs / 1000)} s`);
    }
    if (err instanceof Error && err.message.startsWith(`${model}: HTTP`)) throw err;
    logCall('network error', { error: (err as Error).message });
    throw err;
  }

  const candidate = data.candidates?.[0];
  logCall('ok', {
    finishReason: candidate?.finishReason,
    blockReason: data.promptFeedback?.blockReason,
    usage: data.usageMetadata,
  });
  const text = (candidate?.content?.parts ?? [])
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text)
    .join('')
    .trim();
  if (!text) throw new Error(`${model}: empty reply (finishReason ${candidate?.finishReason})`);
  return text;
}

/** Primary model, then Lite fallback, all within GEMINI_BUDGET_MS. Returns the answer text. */
export async function askGemini(prompt: string): Promise<{ answer: string; model: string }> {
  const deadline = Date.now() + GEMINI_BUDGET_MS;
  try {
    const answer = await callModel(PRIMARY_MODEL, prompt, PRIMARY_MAX_MS);
    return { answer, model: PRIMARY_MODEL };
  } catch (err) {
    if (err instanceof TutorError) throw err;
    log('Primary model failed, using fallback', { error: (err as Error).message });
  }

  const timeLeft = deadline - Date.now();
  if (timeLeft < FALLBACK_MIN_MS) {
    throw new TutorError('No time left for the fallback model', 503, UNAVAILABLE);
  }
  try {
    const answer = await callModel(FALLBACK_MODEL, prompt, timeLeft);
    return { answer, model: FALLBACK_MODEL };
  } catch (err) {
    if (err instanceof TutorError) throw err;
    throw new TutorError((err as Error).message, 503, UNAVAILABLE);
  }
}
