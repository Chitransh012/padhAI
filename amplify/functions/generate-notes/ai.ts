/**
 * ALL AI calls live in this file. The rest of the backend only uses
 * generateStudyMaterial(transcript), so we can switch back to Amazon Bedrock
 * later by rewriting this file only.
 *
 * Today: Google Gemini API (REST, no library needed).
 * - Model gemini-3.8-flash. If its free daily limit is hit (HTTP 429), we switch
 *   to gemini-3.5-flash-lite for the rest of this lecture.
 * - Each reply must be valid JSON in the API.md format; if not, we ask once more.
 * - Long transcripts: separate calls for notes, flashcards and quiz, so one
 *   reply never has to hold everything.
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
/** Above this many characters (~1 hour of speech) we make 3 separate calls. */
const SPLIT_THRESHOLD_CHARS = 60_000;
/** One Gemini call may not take longer than this. */
const CALL_TIMEOUT_MS = 180_000;
/**
 * All calls for one lecture must finish within this time, so the Lambda (10 min
 * timeout) always has time left to mark the lecture "failed" instead of leaving
 * it stuck on "generating".
 */
const TOTAL_BUDGET_MS = 540_000;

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

/** The full prompt: notes + flashcards + quiz in one reply. */
const FULL_PROMPT = `${INTRO}
{
${NOTES_SCHEMA},
${FLASHCARDS_SCHEMA},
${QUIZ_SCHEMA}
}
Include 10 flashcards and 10 quiz questions. Write in clear English. ${NOTES_RULE} ${QUIZ_RULE}
TRANSCRIPT: `;

/** Split prompts for long transcripts: one part per call. */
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

/** Only for HTTP 429. The ONLY error that switches to the fallback model. */
class QuotaError extends Error {}

const SETUP_PROBLEM =
  'Notes could not be generated because of a server setup problem. Please try again later.';

/** Mutable per lecture: once the primary model hits its limit, stay on the fallback. */
type Session = { model: string; modelsUsed: Set<string>; deadline: number };

function log(message: string, details: Record<string, unknown> = {}) {
  console.log(JSON.stringify({ message, ...details }));
}

async function callModel(model: string, prompt: string, deadline: number): Promise<string> {
  const timeLeft = deadline - Date.now();
  if (timeLeft < 15_000) throw new Error('Out of time for Gemini calls');
  // Trim: a key pasted into the secret prompt may carry spaces or a newline.
  // NEVER log apiKey (not even part of it).
  const apiKey = (process.env.GEMINI_API_KEY ?? '').trim();
  if (!apiKey) {
    throw new AiError('GEMINI_API_KEY is not set', SETUP_PROBLEM);
  }
  const started = Date.now();
  let res: Response;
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
        },
      }),
      signal: AbortSignal.timeout(Math.min(CALL_TIMEOUT_MS, timeLeft)),
    });
  } catch (err) {
    throw new Error(`Gemini request failed: ${(err as Error).name}: ${(err as Error).message}`);
  }

  // Only 429 (rate / free daily limit) leads to the fallback model.
  if (res.status === 429) {
    throw new QuotaError(`${model}: 429 ${(await res.text()).slice(0, 300)}`);
  }
  // 401/403: the key itself is wrong. No fallback and no retry; same key would fail again.
  if (res.status === 401 || res.status === 403) {
    const body = (await res.text()).slice(0, 500);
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
    throw new Error(`${model}: HTTP ${res.status} ${(await res.text()).slice(0, 500)}`);
  }

  const data = (await res.json()) as GeminiResponse;
  const candidate = data.candidates?.[0];
  log('Gemini reply', {
    model,
    ms: Date.now() - started,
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

/** Calls Gemini, falling back to the lite model on 429 (free daily limit). */
async function callWithFallback(session: Session, prompt: string): Promise<string> {
  try {
    const text = await callModel(session.model, prompt, session.deadline);
    session.modelsUsed.add(session.model);
    return text;
  } catch (err) {
    if (!(err instanceof QuotaError)) throw err;
    if (session.model === FALLBACK_MODEL) {
      throw new AiError(
        err.message,
        'The AI service has reached its daily limit. Please try again tomorrow.',
      );
    }
    log('Primary model hit its limit (429), switching to fallback', {
      from: session.model,
      to: FALLBACK_MODEL,
    });
    session.model = FALLBACK_MODEL;
    return callWithFallback(session, prompt);
  }
}

/**
 * Asks Gemini and parses + validates the JSON. If the reply is not valid,
 * asks once more. `parse` throws if the JSON doesn't match API.md.
 */
async function askForJson<T>(
  session: Session,
  label: string,
  prompt: string,
  parse: (json: Record<string, unknown>) => T,
): Promise<T> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const text = await callWithFallback(session, prompt);
    try {
      const json = JSON.parse(stripFences(text));
      if (!isObject(json)) throw new Error('reply is not a JSON object');
      return parse(json);
    } catch (err) {
      log('Invalid JSON from Gemini', {
        part: label,
        attempt,
        error: (err as Error).message,
        replyLength: text.length,
      });
    }
  }
  throw new Error(`Gemini returned invalid ${label} JSON twice`);
}

// ---------- the one public function ----------

/** Turns a lecture transcript into notes, flashcards and quiz (API.md format). */
export async function generateStudyMaterial(transcript: string): Promise<StudyMaterial> {
  const session: Session = {
    model: PRIMARY_MODEL,
    modelsUsed: new Set(),
    deadline: Date.now() + TOTAL_BUDGET_MS,
  };
  const split = transcript.length > SPLIT_THRESHOLD_CHARS;
  log('Generating study material', { transcriptChars: transcript.length, split });

  try {
    if (!split) {
      const result = await askForJson(session, 'notes+flashcards+quiz', FULL_PROMPT + transcript, (j) => ({
        notes: validateNotes(j.notes),
        flashcards: validateFlashcards(j.flashcards),
        quiz: validateQuiz(j.quiz),
      }));
      return { ...result, models: [...session.modelsUsed] };
    }

    // Long lecture: one call per part (one after another, so a 429 switch applies to the rest).
    const notes = await askForJson(session, 'notes', PART_PROMPTS.notes + transcript, (j) =>
      validateNotes(j.notes),
    );
    const flashcards = await askForJson(session, 'flashcards', PART_PROMPTS.flashcards + transcript, (j) =>
      validateFlashcards(j.flashcards),
    );
    const quiz = await askForJson(session, 'quiz', PART_PROMPTS.quiz + transcript, (j) => validateQuiz(j.quiz));
    return { notes, flashcards, quiz, models: [...session.modelsUsed] };
  } catch (err) {
    if (err instanceof AiError) throw err;
    throw new AiError(
      (err as Error).message,
      'We couldn’t generate notes for this lecture. Please try uploading it again.',
    );
  }
}
