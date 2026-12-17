/**
 * Makes notes, flashcards, quiz and PDFs for a lecture. Started in two ways:
 *
 * 1) EventBridge, when an Amazon Transcribe job is COMPLETED or FAILED.
 *    Job names are "{lectureId}-{timestamp}" (set in lectures-api), so the
 *    lectureId is the part before the first "-". We find the lecture with the
 *    byLectureId GSI. Every Transcribe job in this AWS account + region sends an
 *    event, including jobs from teammates' sandboxes: a job whose lecture isn't in
 *    OUR table is ignored.
 *       COMPLETED: status "generating" → generate (below)
 *       FAILED:    status "failed" with a short, user-friendly error
 *
 * 2) POST /lectures/{id}/retry (lectures-api invokes this Lambda directly with
 *    { action: "regenerate", userId, lectureId } after setting status "generating"),
 *    when the transcript already exists: generate again from the saved transcript.
 *
 * generate: read transcript from S3 → Gemini (ai.ts, 3 parallel calls) → save
 * notes/flashcards/quiz → 3 PDFs in parallel (pdf.ts) → status "ready" (only
 * after the PDFs, or after PDFs failed: notes on screen matter more than PDFs).
 * Any error → status "failed".
 *
 * Deleted while processing (DELETE /lectures/{id}): every write is conditional on
 * the lecture still being "generating", so a deleted lecture is never re-created.
 * We notice, remove any PDFs we just wrote, log it and stop quietly.
 */
import type { Context, EventBridgeEvent } from 'aws-lambda';
import { ConditionalCheckFailedException, DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  QueryCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { ULID_PATTERN } from '../lectures-api/ulid';
import { AiError, generateStudyMaterial, type StudyMaterial } from './ai';
import { buildPdf, PDF_TYPES, type PdfType } from './pdf';

// Region comes from the Lambda environment (set by AWS), never hardcoded.
const region = process.env.AWS_REGION;
const TABLE_NAME = process.env.TABLE_NAME!;
const BUCKET_NAME = process.env.BUCKET_NAME!;
const LECTURE_ID_INDEX = 'byLectureId';

/** Lambda time kept back after the Gemini calls: saving + PDFs + final update. */
const FINISH_RESERVE_MS = 45_000;
/** Don't start a PDF with less Lambda time left than this. */
const PDF_MIN_TIME_LEFT_MS = 20_000;

const db = DynamoDBDocumentClient.from(new DynamoDBClient({ region }), {
  marshallOptions: { removeUndefinedValues: true },
});
const s3 = new S3Client({ region });

type TranscribeEventDetail = {
  TranscriptionJobName: string;
  TranscriptionJobStatus: 'COMPLETED' | 'FAILED' | string;
  FailureReason?: string;
};
type TranscribeEvent = EventBridgeEvent<'Transcribe Job State Change', TranscribeEventDetail>;
/** Sent by lectures-api for POST /lectures/{id}/retry. */
type RegenerateRequest = { action: 'regenerate'; userId: string; lectureId: string };

type LectureKey = { userId: string; lectureId: string };
type Lecture = Record<string, unknown> & LectureKey;

const MESSAGES = {
  transcribeFailed:
    'We couldn’t turn the speech in this file into text. Please check the file plays and has clear speech, then upload it again.',
  noSpeech: 'We couldn’t hear any speech in this file. Please upload a lecture with clear speech.',
  generic: 'Something went wrong while making your notes. Please try again.',
};

/** One JSON line per log entry, easy to search in CloudWatch Logs Insights. */
function log(message: string, details: Record<string, unknown> = {}) {
  console.log(JSON.stringify({ message, ...details }));
}

export const handler = async (event: TranscribeEvent | RegenerateRequest, context: Context): Promise<void> => {
  if ('action' in event && event.action === 'regenerate') {
    await onRegenerate(event, context);
  } else {
    await onTranscribeEvent(event as TranscribeEvent, context);
  }
};

// ---------- 1) Transcribe finished ----------

async function onTranscribeEvent(event: TranscribeEvent, context: Context): Promise<void> {
  const { TranscriptionJobName: jobName, TranscriptionJobStatus: jobStatus } = event.detail ?? {};
  log('Transcribe event received', { jobName, jobStatus, eventId: event.id });

  const lectureId = jobName?.split('-')[0];
  if (!lectureId || !ULID_PATTERN.test(lectureId)) {
    log('Ignoring job: name does not start with a lectureId', { jobName });
    return;
  }

  // GSI (KEYS_ONLY) → userId + lectureId, then read the full item.
  const found = await db.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      IndexName: LECTURE_ID_INDEX,
      KeyConditionExpression: 'lectureId = :id',
      ExpressionAttributeValues: { ':id': lectureId },
      Limit: 1,
    }),
  );
  const keyItem = found.Items?.[0];
  if (!keyItem) {
    log('Ignoring job: lecture not in this table (deleted, or another sandbox/branch)', { lectureId, jobName });
    return;
  }
  const key: LectureKey = { userId: keyItem.userId as string, lectureId };
  const lecture = await getLecture(key);
  if (!lecture) {
    log('Ignoring job: lecture was deleted', { lectureId });
    return;
  }
  if (lecture.transcribeJobName !== jobName) {
    log('Ignoring job: not the current job for this lecture', {
      lectureId,
      jobName,
      currentJob: lecture.transcribeJobName,
    });
    return;
  }

  if (jobStatus === 'FAILED') {
    log('Transcription failed', { lectureId, jobName, reason: event.detail.FailureReason });
    await markFailed(key, MESSAGES.transcribeFailed, 'transcribing');
    return;
  }
  if (jobStatus !== 'COMPLETED') {
    log('Ignoring job status', { lectureId, jobStatus });
    return;
  }

  // transcribing → generating. The condition makes a repeated event harmless
  // (EventBridge may deliver the same event twice), and fails if the lecture was deleted.
  try {
    await db.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: key,
        UpdateExpression: 'SET #status = :generating',
        ConditionExpression: '#status = :transcribing',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: { ':generating': 'generating', ':transcribing': 'transcribing' },
      }),
    );
  } catch (err) {
    if (err instanceof ConditionalCheckFailedException) {
      log('Ignoring event: lecture is no longer "transcribing" (duplicate event, or deleted)', { lectureId });
      return;
    }
    throw err;
  }
  log('Status → generating', { lectureId });

  await generate(key, lecture, context);
}

// ---------- 2) Retry from the saved transcript ----------

async function onRegenerate(request: RegenerateRequest, context: Context): Promise<void> {
  const { userId, lectureId } = request;
  log('Regenerate request received', { lectureId });
  if (typeof userId !== 'string' || !userId || typeof lectureId !== 'string' || !ULID_PATTERN.test(lectureId)) {
    log('Ignoring regenerate request: bad userId/lectureId');
    return;
  }
  const key: LectureKey = { userId, lectureId };
  const lecture = await getLecture(key);
  if (!lecture) {
    log('Ignoring regenerate request: lecture was deleted', { lectureId });
    return;
  }
  // lectures-api already moved it failed → generating.
  if (lecture.status !== 'generating') {
    log('Ignoring regenerate request: lecture is not "generating"', { lectureId, status: lecture.status });
    return;
  }
  await generate(key, lecture, context);
}

// ---------- shared: transcript → Gemini → PDFs → ready ----------

async function generate(key: LectureKey, lecture: Lecture, context: Context): Promise<void> {
  const { lectureId } = key;
  const started = Date.now();
  let pdfKeys: Partial<Record<PdfType, string>> = {};

  try {
    const transcriptKey = (lecture.transcriptKey as string | undefined) ?? `processed/${lectureId}/transcript.json`;
    const transcript = await readTranscript(transcriptKey);
    log('Transcript read', { lectureId, transcriptKey, chars: transcript.length });

    if (transcript.trim().length < 20) {
      await markFailed(key, MESSAGES.noSpeech, 'generating');
      return;
    }

    const aiStarted = Date.now();
    const material = await generateStudyMaterial(transcript, {
      deadline: Date.now() + context.getRemainingTimeInMillis() - FINISH_RESERVE_MS,
    });
    log('Study material generated', {
      lectureId,
      ms: Date.now() - aiStarted,
      models: material.models,
      sections: material.notes.sections.length,
      flashcards: material.flashcards.length,
      quiz: material.quiz.length,
    });

    // 1) Save the results. Status stays "generating" until the PDFs are done.
    await db.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: key,
        UpdateExpression:
          'SET notes = :notes, flashcards = :flashcards, quiz = :quiz, ' +
          'aiModels = :models, generatedAt = :now',
        ConditionExpression: '#status = :generating',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: {
          ':generating': 'generating',
          ':notes': material.notes,
          ':flashcards': material.flashcards,
          ':quiz': material.quiz,
          ':models': material.models,
          ':now': new Date().toISOString(),
        },
      }),
    );
    log('Notes, flashcards and quiz saved', { lectureId });

    // 2) PDFs. A failure here never fails the lecture.
    pdfKeys = await makePdfs(lectureId, lecture.title as string, material, context);

    // 3) Done.
    await db.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: key,
        UpdateExpression: 'SET #status = :ready, pdfKeys = :pdfKeys, #error = :null',
        ConditionExpression: '#status = :generating',
        ExpressionAttributeNames: { '#status': 'status', '#error': 'error' },
        ExpressionAttributeValues: {
          ':ready': 'ready',
          ':generating': 'generating',
          ':pdfKeys': pdfKeys,
          ':null': null,
        },
      }),
    );
    log('Status → ready', { lectureId, pdfs: Object.keys(pdfKeys), totalMs: Date.now() - started });
  } catch (err) {
    // Deleted while we were working? Then stop quietly: no error, no "failed" status,
    // and remove PDFs we wrote after the delete cleaned up S3.
    if (!(await getLecture(key))) {
      log('Lecture was deleted while processing; stopping', { lectureId, totalMs: Date.now() - started });
      await removePdfs(lectureId, pdfKeys);
      return;
    }
    if (err instanceof ConditionalCheckFailedException) {
      log('Stopping: lecture is no longer "generating"', { lectureId });
      return;
    }
    const userMessage = err instanceof AiError ? err.userMessage : MESSAGES.generic;
    console.error(
      JSON.stringify({
        message: 'Generating study material failed',
        lectureId,
        totalMs: Date.now() - started,
        error: (err as Error).message,
        stack: (err as Error).stack,
      }),
    );
    await markFailed(key, userMessage, 'generating');
  }
}

/**
 * Makes Notes/Flashcards/Quiz PDFs at the same time and saves them to
 * processed/{lectureId}/{type}.pdf (backend-only folder). Each PDF is independent:
 * if one fails it is logged and skipped. Returns the S3 keys of the PDFs saved.
 */
async function makePdfs(
  lectureId: string,
  title: string,
  material: StudyMaterial,
  context: Context,
): Promise<Partial<Record<PdfType, string>>> {
  const started = Date.now();
  const pdfKeys: Partial<Record<PdfType, string>> = {};
  if (context.getRemainingTimeInMillis() < PDF_MIN_TIME_LEFT_MS) {
    console.error(JSON.stringify({ message: 'PDFs skipped: Lambda almost out of time', lectureId }));
    return pdfKeys;
  }
  await Promise.all(
    PDF_TYPES.map(async (type) => {
      const pdfStarted = Date.now();
      try {
        const pdf = await buildPdf(type, title, material);
        const key = `processed/${lectureId}/${type}.pdf`;
        await s3.send(
          new PutObjectCommand({ Bucket: BUCKET_NAME, Key: key, Body: pdf, ContentType: 'application/pdf' }),
        );
        pdfKeys[type] = key;
        log('PDF saved', { lectureId, type, key, bytes: pdf.length, ms: Date.now() - pdfStarted });
      } catch (err) {
        console.error(
          JSON.stringify({
            message: 'PDF failed (lecture will still be ready)',
            lectureId,
            type,
            ms: Date.now() - pdfStarted,
            error: (err as Error).message,
            stack: (err as Error).stack,
          }),
        );
      }
    }),
  );
  log('All PDFs done', { lectureId, saved: Object.keys(pdfKeys), ms: Date.now() - started });
  return pdfKeys;
}

/** Removes PDFs written for a lecture that was deleted meanwhile. Errors are only logged. */
async function removePdfs(lectureId: string, pdfKeys: Partial<Record<PdfType, string>>): Promise<void> {
  await Promise.all(
    Object.values(pdfKeys).map(async (key) => {
      try {
        await s3.send(new DeleteObjectCommand({ Bucket: BUCKET_NAME, Key: key }));
        log('Removed PDF of deleted lecture', { lectureId, key });
      } catch (err) {
        console.error(JSON.stringify({ message: 'Could not remove PDF', lectureId, key, error: (err as Error).message }));
      }
    }),
  );
}

async function getLecture(key: LectureKey): Promise<Lecture | undefined> {
  const { Item } = await db.send(new GetCommand({ TableName: TABLE_NAME, Key: key, ConsistentRead: true }));
  return Item as Lecture | undefined;
}

/** Reads Transcribe's output JSON and returns results.transcripts[0].transcript. */
async function readTranscript(key: string): Promise<string> {
  const res = await s3.send(new GetObjectCommand({ Bucket: BUCKET_NAME, Key: key }));
  const body = await res.Body!.transformToString('utf-8');
  const json = JSON.parse(body) as { results?: { transcripts?: { transcript?: string }[] } };
  return json.results?.transcripts?.[0]?.transcript ?? '';
}

/** Sets status "failed" + error, but only if the lecture is still in `onlyIf` (never re-creates it). */
async function markFailed(key: LectureKey, error: string, onlyIf: string): Promise<void> {
  try {
    await db.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: key,
        UpdateExpression: 'SET #status = :failed, #error = :error',
        ConditionExpression: '#status = :onlyIf',
        ExpressionAttributeNames: { '#status': 'status', '#error': 'error' },
        ExpressionAttributeValues: { ':failed': 'failed', ':error': error, ':onlyIf': onlyIf },
      }),
    );
    log('Status → failed', { lectureId: key.lectureId, error });
  } catch (err) {
    if (err instanceof ConditionalCheckFailedException) {
      log('Not marking failed: status already changed or lecture deleted', { lectureId: key.lectureId });
      return;
    }
    throw err;
  }
}
