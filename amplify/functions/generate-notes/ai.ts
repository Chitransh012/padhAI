/**
 * ALL AI calls live in this file. The rest of the backend only uses
 * generateStudyMaterial(transcript), so we can switch back to Amazon Bedrock
 * later by rewriting this file only.
 *
 * Today: Google Gemini API (REST, no library needed).
 * - Notes, flashcards and quiz are 3 separate calls that run at the SAME time
 *   (Promise.all). Each smaller reply comes back faster than one big reply.
 * - Model gemini-3.8-flash with a low thinking level (faster replies).
 * - Temporary problems (HTTP 429, 500, 502, 503, 504, timeout, network error):
 *   retry gemini-3.8-flash up to 2 times (wait ~5 s, then ~15 s). If it still
 *   fails, use gemini-3.5-flash-lite (same 2 retries). Each part does this
 *   on its own.
 * - Each reply must be valid JSON in the API.md format; if not, we ask once more.
 * - Everything fits in a time budget (default 9 min; the Lambda has 10 min).
 */

// ---------- the shapes from API.md ----------

export type Notes = {
  summary: string;
  sections: { heading: string; points: string[] }[];
  keyTerms: { term: string; meaning: string }[];
};
export type Flashcard = { front: string; back: string };
export type QuizQuestion = {
  question: string;
  options: [string, string, string, string];
  answerIndex: number;
  explanation: string;
};
export type StudyMaterial = {
  notes: Notes;
  flashcards: Flashcard[];
  quiz: QuizQuestion[];
  /** Which model(s) produced it, for logs/debugging. */
  models: string[];
};

/** An error with a short message that is safe to show to the user. */
export class AiError extends Error {
  constructor(
    message: string,
    readonly userMessage: string,
  ) {
    super(message);
    this.name = 'AiError';
  }
}

// ---------- settings ----------

const PRIMARY_MODEL = 'gemini-3.8-flash';
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
/** At least 8192. Extra room because "thinking" tokens can count toward this limit. */
const MAX_OUTPUT_TOKENS = 16384;
/**
 * The attempts for one part, in order. `waitMs` = pause before the attempt
 * (backoff). Only temporary errors move on to the next attempt.
 */
const ATTEMPTS: { model: string; waitMs: number }[] = [
  { model: PRIMARY_MODEL, waitMs: 0 },
  { model: PRIMARY_MODEL, waitMs: 5_000 },
  { model: PRIMARY_MODEL, waitMs: 15_000 },
  { model: FALLBACK_MODEL, waitMs: 0 },
  { model: FALLBACK_MODEL, waitMs: 5_000 },
  { model: FALLBACK_MODEL, waitMs: 15_000 },
];
/** HTTP statuses that mean "busy / try again soon". */
const TEMPORARY_STATUSES = new Set([429, 500, 502, 503, 504]);
/** One Gemini request may not take longer than this (4 minutes). */
const CALL_TIMEOUT_MS = 240_000;
/**
 * Default time for all calls of one lecture (9 min), so the Lambda (10 min)
 * always has time left to save the result or mark the lecture "failed".
 * The handler passes a tighter deadline based on the Lambda's remaining time.
 */
const TOTAL_BUDGET_MS = 540_000;
/** Time kept back from the primary model's attempts, so the lite fallback can still run. */
const FALLBACK_RESERVE_MS = 75_000;
/** Don't start a request with less time than this left. */
const MIN_CALL_MS = 15_000;
/**
 * Less thinking = faster replies. Sent to the primary model only (the lite model
 * thinks very little by default). If the API rejects this setting, we drop it.
 */
const PRIMARY_THINKING_CONFIG = { thinkingLevel: 'low' };

// ---------- prompts (Hamza's prompt, Step 13) ----------

const INTRO = `You are an expert teacher making study material for Indian college students.
Below is a lecture transcript. It may be in English, Hindi or Hinglish and may
contain speech-recognition errors. Fix obvious errors using context. Return ONLY
valid JSON (no markdown code blocks like \`\`\`json, start directly with { and end
with }) with this exact structure:`;

const NOTES_SCHEMA = `  "notes": {
    "summary": "string",
    "sections": [ { "heading": "string", "points": ["string"] } ],
    "keyTerms": [ { "term": "string", "meaning": "string" } ]
  }`;
const FLASHCARDS_SCHEMA = `  "flashcards": [ { "front": "string", "back": "string" } ]`;
const QUIZ_SCHEMA = `  "quiz": [ { "question": "string", "options": ["string", "string", "string", "string"], "answerIndex": 0, "explanation": "string" } ]`;

const NOTES_RULE = 'Notes should be well organized for exam revision.';
const QUIZ_RULE =
  'Quiz options must be plausible, with exactly one correct answer (answerIndex is 0, 1, 2, or 3).';

/** One prompt per part; the 3 calls run at the same time. */
const PART_PROMPTS = {
  notes: `${INTRO}
{
${NOTES_SCHEMA}
}
Write in clear English. ${NOTES_RULE} Cover the whole lecture.
TRANSCRIPT: `,
  flashcards: `${INTRO}
{
${FLASHCARDS_SCHEMA}
}
Include 10 flashcards covering the most important ideas of the whole lecture. Write in clear English.
TRANSCRIPT: `,
  quiz: `${INTRO}
{
${QUIZ_SCHEMA}
}
Include 10 quiz questions covering the whole lecture. Write in clear English. ${QUIZ_RULE}
TRANSCRIPT: `,
} as const;

// ---------- validation ----------

const isText = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Returns clean notes (only the API.md fields) or throws with what is wrong. */
function validateNotes(v: unknown): Notes {
  if (!isObject(v)) throw new Error('notes is not an object');
  if (!isText(v.summary)) throw new Error('notes.summary missing');
  if (!Array.isArray(v.sections) || v.sections.length === 0) throw new Error('notes.sections missing');
  const sections = v.sections.map((s, i) => {
    if (!isObject(s) || !isText(s.heading) || !Array.isArray(s.points) || !s.points.every(isText)) {
      throw new Error(`notes.sections[${i}] invalid`);
    }
    return { heading: s.heading.trim(), points: s.points.map((p) => p.trim()) };
  });
  if (!Array.isArray(v.keyTerms)) throw new Error('notes.keyTerms missing');
  const keyTerms = v.keyTerms.map((k, i) => {
    if (!isObject(k) || !isText(k.term) || !isText(k.meaning)) throw new Error(`notes.keyTerms[${i}] invalid`);
    return { term: k.term.trim(), meaning: k.meaning.trim() };
  });
  return { summary: v.summary.trim(), sections, keyTerms };
}

function validateFlashcards(v: unknown): Flashcard[] {
  if (!Array.isArray(v) || v.length === 0) throw new Error('flashcards missing');
  return v.map((c, i) => {
    if (!isObject(c) || !isText(c.front) || !isText(c.back)) throw new Error(`flashcards[${i}] invalid`);
    return { front: c.front.trim(), back: c.back.trim() };
  });
}

function validateQuiz(v: unknown): QuizQuestion[] {
  if (!Array.isArray(v) || v.length === 0) throw new Error('quiz missing');
  return v.map((q, i) => {
    if (
      !isObject(q) ||
      !isText(q.question) ||
      !Array.isArray(q.options) ||
      q.options.length !== 4 ||
      !q.options.every(isText) ||
      !Number.isInteger(q.answerIndex) ||
      (q.answerIndex as number) < 0 ||
      (q.answerIndex as number) > 3 ||
      !isText(q.explanation)
    ) {
      throw new Error(`quiz[${i}] invalid`);
    }
    return {
      question: q.question.trim(),
      options: q.options.map((o) => o.trim()) as QuizQuestion['options'],
      answerIndex: q.answerIndex as number,
      explanation: q.explanation.trim(),
    };
  });
}

/** Removes ```json / ``` fences and anything outside the outer { }. */
function stripFences(text: string): string {
  let t = text.trim();
  t = t.replace(/^```(?:json|JSON)?\s*/, '').replace(/\s*```\s*$/, '');
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  return start >= 0 && end > start ? t.slice(start, end + 1) : t;
}

// ---------- Gemini ----------

type GeminiResponse = {
  candidates?: {
    content?: { parts?: { text?: string; thought?: boolean }[] };
    finishReason?: string;
  }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: Record<string, number>;
};

/** Busy / slow / rate-limited: worth trying again after a pause. */
class TemporaryError extends Error {
  constructor(
    message: string,
    readonly kind: 'rate-limit' | 'server' | 'timeout' | 'network',
  ) {
    super(message);
  }
}
/** HTTP 400 about the thinking setting: retry the same call without it. */
class ThinkingConfigError extends Error {}
/** Another part failed for good, so this one was stopped. */
class CancelledError extends Error {}

const SETUP_PROBLEM =
  'Notes could not be generated because of a server setup problem. Please try again later.';
const TOO_SLOW =
  'The AI service is slow right now and didn’t finish in time. Please try again in a few minutes.';
const BUSY = 'The AI service is busy right now. Please try again in a few minutes.';
const DAILY_LIMIT = 'The AI service has reached its daily limit. Please try again tomorrow.';

/** Shared by the 3 parallel parts of one lecture. */
type Session = {
  modelsUsed: Set<string>;
  deadline: number;
  /** Set if the API rejects thinkingConfig, so we stop sending it. */
  thinkingUnsupported: boolean;
  /** Aborted when one part fails for good: the other parts stop too. */
  cancel: AbortController;
};

function log(message: string, details: Record<string, unknown> = {}) {
  console.log(JSON.stringify({ message, ...details }));
}

/** Waits `ms`, but stops early (with CancelledError) if the session is cancelled. */
function sleep(session: Session, ms: number): Promise<void> {
  return new Promise((resolve, reject) => {
    if (session.cancel.signal.aborted) return reject(new CancelledError('cancelled'));
    const onAbort = () => {
      clearTimeout(timer);
      reject(new CancelledError('cancelled'));
    };
    const timer = setTimeout(() => {
      session.cancel.signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    session.cancel.signal.addEventListener('abort', onAbort, { once: true });
  });
}

/** One HTTP request to Gemini. Logs how long it took, whatever the outcome. */
async function callModel(
  session: Session,
  model: string,
  prompt: string,
  timeoutMs: number,
  part: string,
  attempt: number,
): Promise<string> {
  // Trim: a key pasted into the secret prompt may carry spaces or a newline.
  // NEVER log apiKey (not even part of it).
  const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  if (!apiKey) {
    throw new AiError('GEMINI_API_KEY is not set', SETUP_PROBLEM);
  }
  const useThinkingConfig = model === PRIMARY_MODEL && !session.thinkingUnsupported;
  const started = Date.now();
  const logCall = (outcome: string, extra: Record<string, unknown> = {}) =>
    log('Gemini call', { part, model, attempt, outcome, ms: Date.now() - started, timeoutMs, ...extra });

  let res: Response;
  let data: GeminiResponse;
  try {
    res = await fetch(`${API_BASE}/${model}:generateContent`, {
      method: 'POST',
      // The key goes ONLY in x-goog-api-key. Never "Authorization: Bearer": Gemini
      // treats that as an OAuth token and rejects API keys there.
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          temperature: 0.4,
          ...(useThinkingConfig ? { thinkingConfig: PRIMARY_THINKING_CONFIG } : {}),
        },
      }),
      signal: AbortSignal.any([AbortSignal.timeout(timeoutMs), session.cancel.signal]),
    });

    // 401/403: the key itself is wrong. No retry, no fallback: the same key would fail again.
    if (res.status === 401 || res.status === 403) {
      const body = (await res.text()).slice(0, 500);
      logCall(`HTTP ${res.status}`);
      console.error(
        JSON.stringify({
          message:
            'Gemini rejected the API key. GEMINI_API_KEY must be a Gemini API key from ' +
            'aistudio.google.com/apikey (it starts with "AIza"), not an access token. ' +
            'Fix: npx ampx sandbox secret set GEMINI_API_KEY',
          model,
          status: res.status,
          keyHasStandardPrefix: apiKey.startsWith('AIza'),
          response: body,
        }),
      );
      throw new AiError(`${model}: HTTP ${res.status} (API key rejected)`, SETUP_PROBLEM);
    }
    if (!res.ok) {
      // Error bodies never contain the key; keep only the start.
      const body = (await res.text()).slice(0, 500);
      logCall(`HTTP ${res.status}`);
      if (TEMPORARY_STATUSES.has(res.status)) {
        throw new TemporaryError(
          `${model}: HTTP ${res.status} ${body}`,
          res.status === 429 ? 'rate-limit' : 'server',
        );
      }
      if (res.status === 400 && useThinkingConfig && /thinking/i.test(body)) {
        throw new ThinkingConfigError(`${model}: thinkingConfig rejected: ${body}`);
      }
      throw new Error(`${model}: HTTP ${res.status} ${body}`);
    }
    data = (await res.json()) as GeminiResponse;
  } catch (err) {
    if (session.cancel.signal.aborted) {
      logCall('cancelled');
      throw new CancelledError(`${part}: cancelled because another part failed`);
    }
    if (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
      logCall('timeout');
      throw new TemporaryError(`${model}: no reply within ${Math.round(timeoutMs / 1000)} s`, 'timeout');
    }
    if (err instanceof TemporaryError || err instanceof AiError || err instanceof ThinkingConfigError) throw err;
    if (err instanceof Error && err.message.startsWith(`${model}: HTTP`)) throw err;
    logCall('network error', { error: (err as Error).message });
    throw new TemporaryError(`Gemini request failed: ${(err as Error).name}: ${(err as Error).message}`, 'network');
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
    .join('');
  if (!text) throw new Error(`${model}: empty reply (finishReason ${candidate?.finishReason})`);
  return text;
}

/**
 * Gets one reply for one part, going through ATTEMPTS:
 * gemini-3.8-flash, retry after ~5 s, retry after ~15 s, then gemini-3.5-flash-lite
 * (same 2 retries). Only temporary errors (429/5xx/timeout/network) move to the next
 * attempt; anything else fails at once. Everything stays inside the time budget.
 */
async function callWithRetries(session: Session, prompt: string, part: string): Promise<string> {
  let lastError: TemporaryError | undefined;
  let i = 0;
  while (i < ATTEMPTS.length) {
    const { model, waitMs } = ATTEMPTS[i];
    const isPrimary = model === PRIMARY_MODEL;
    // The primary model may not use the last part of the budget: that is kept for the fallback.
    const reserve = isPrimary ? FALLBACK_RESERVE_MS : 0;
    const timeoutMs = Math.min(CALL_TIMEOUT_MS, session.deadline - Date.now() - waitMs - reserve);
    if (timeoutMs < MIN_CALL_MS) {
      if (isPrimary) {
        log('Not enough time left for the primary model, using fallback', { part });
        i = ATTEMPTS.findIndex((a) => a.model === FALLBACK_MODEL);
        continue;
      }
      break; // out of time
    }
    if (waitMs > 0) {
      log('Waiting before retry', { part, model, waitMs, lastError: lastError?.message.slice(0, 200) });
      await sleep(session, waitMs);
    }

    try {
      const text = await callModel(session, model, prompt, timeoutMs, part, i + 1);
      session.modelsUsed.add(model);
      return text;
    } catch (err) {
      if (err instanceof ThinkingConfigError) {
        log('Gemini rejected thinkingConfig; retrying without it', { part, model });
        session.thinkingUnsupported = true;
        continue; // same attempt again, without thinkingConfig
      }
      if (!(err instanceof TemporaryError)) throw err;
      lastError = err;
      const next = ATTEMPTS[i + 1];
      log('Temporary Gemini error', {
        part,
        model,
        kind: err.kind,
        next: next ? (next.model === model ? `retry ${model}` : `fall back to ${next.model}`) : 'give up',
      });
      i++;
    }
  }

  const message = lastError?.message ?? `Out of time for Gemini calls (${part})`;
  if (!lastError || lastError.kind === 'timeout') throw new AiError(message, TOO_SLOW);
  if (lastError.kind === 'rate-limit') throw new AiError(message, DAILY_LIMIT);
  throw new AiError(message, BUSY);
}

/**
 * Asks Gemini and parses + validates the JSON. If the reply is not valid,
 * asks once more. `parse` throws if the JSON doesn't match API.md.
 */
async function askForJson<T>(
  session: Session,
  part: string,
  prompt: string,
  parse: (json: Record<string, unknown>) => T,
): Promise<T> {
  const started = Date.now();
  for (let attempt = 1; attempt <= 2; attempt++) {
    const text = await callWithRetries(session, prompt, part);
    try {
      const json = JSON.parse(stripFences(text));
      if (!isObject(json)) throw new Error('reply is not a JSON object');
      const result = parse(json);
      log('Part done', { part, ms: Date.now() - started });
      return result;
    } catch (err) {
      log('Invalid JSON from Gemini', {
        part,
        attempt,
        error: (err as Error).message,
        replyLength: text.length,
      });
    }
  }
  throw new Error(`Gemini returned invalid ${part} JSON twice`);
}

// ---------- the one public function ----------

/**
 * Turns a lecture transcript into notes, flashcards and quiz (API.md format).
 * `deadline` (ms timestamp): all Gemini calls must be finished by then.
 */
export async function generateStudyMaterial(
  transcript: string,
  options: { deadline?: number } = {},
): Promise<StudyMaterial> {
  const started = Date.now();
  const session: Session = {
    modelsUsed: new Set(),
    deadline: Math.min(options.deadline ?? Infinity, started + TOTAL_BUDGET_MS),
    thinkingUnsupported: false,
    cancel: new AbortController(),
  };
  log('Generating study material', {
    transcriptChars: transcript.length,
    budgetMs: session.deadline - started,
  });

  // If one part fails for good, stop the others (no point waiting for them).
  const run = <T>(p: Promise<T>) =>
    p.catch((err) => {
      session.cancel.abort();
      throw err;
    });

  try {
    // 3 smaller calls at the same time: total time ≈ the slowest one.
    const [notes, flashcards, quiz] = await Promise.all([
      run(askForJson(session, 'notes', PART_PROMPTS.notes + transcript, (j) => validateNotes(j.notes))),
      run(
        askForJson(session, 'flashcards', PART_PROMPTS.flashcards + transcript, (j) =>
          validateFlashcards(j.flashcards),
        ),
      ),
      run(askForJson(session, 'quiz', PART_PROMPTS.quiz + transcript, (j) => validateQuiz(j.quiz))),
    ]);
    log('All Gemini calls done', { totalMs: Date.now() - started, models: [...session.modelsUsed] });
    return { notes, flashcards, quiz, models: [...session.modelsUsed] };
  } catch (err) {
    log('Gemini calls failed', { totalMs: Date.now() - started, error: (err as Error).message });
    if (err instanceof AiError) throw err;
    throw new AiError(
      (err as Error).message,
      'We couldn’t generate notes for this lecture. Please try again.',
    );
  }
}
