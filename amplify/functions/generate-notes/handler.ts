/**
 * EventBridge → this Lambda, when an Amazon Transcribe job is COMPLETED or FAILED.
 *
 *   COMPLETED: status "generating" → read transcript from S3 → Gemini (ai.ts)
 *              → save notes/flashcards/quiz → status "ready"
 *   FAILED / any error: status "failed" with a short, user-friendly error.
 *
 * Job names are "{lectureId}-{timestamp}" (set in lectures-api), so the lectureId
 * is the part before the first "-". We find the lecture with the byLectureId GSI.
 *
 * Every Transcribe job in this AWS account + region sends an event, including jobs
 * from teammates' sandboxes. A job whose lecture isn't in OUR table is ignored.
 */
import type { EventBridgeEvent } from 'aws-lambda';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  QueryCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { ULID_PATTERN } from '../lectures-api/ulid';
import { AiError, generateStudyMaterial } from './ai';

// Region comes from the Lambda environment (set by AWS), never hardcoded.
const region = process.env.AWS_REGION;
const TABLE_NAME = process.env.TABLE_NAME!;
const BUCKET_NAME = process.env.BUCKET_NAME!;
const LECTURE_ID_INDEX = 'byLectureId';

const db = DynamoDBDocumentClient.from(new DynamoDBClient({ region }), {
  marshallOptions: { removeUndefinedValues: true },
});
const s3 = new S3Client({ region });

type TranscribeEventDetail = {
  TranscriptionJobName: string;
  TranscriptionJobStatus: 'COMPLETED' | 'FAILED' | string;
  FailureReason?: string;
};

type LectureKey = { userId: string; lectureId: string };

const MESSAGES = {
  transcribeFailed:
    'We couldn’t turn the speech in this file into text. Please check the file plays and has clear speech, then upload it again.',
  noSpeech: 'We couldn’t hear any speech in this file. Please upload a lecture with clear speech.',
  generic: 'Something went wrong while making your notes. Please try uploading again.',
};

/** One JSON line per log entry, easy to search in CloudWatch Logs Insights. */
function log(message: string, details: Record<string, unknown> = {}) {
  console.log(JSON.stringify({ message, ...details }));
}

export const handler = async (
  event: EventBridgeEvent<'Transcribe Job State Change', TranscribeEventDetail>,
): Promise<void> => {
  const { TranscriptionJobName: jobName, TranscriptionJobStatus: jobStatus } = event.detail;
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
    log('Ignoring job: lecture not in this table (another sandbox/branch?)', { lectureId, jobName });
    return;
  }
  const key: LectureKey = { userId: keyItem.userId as string, lectureId };
  const { Item: lecture } = await db.send(new GetCommand({ TableName: TABLE_NAME, Key: key }));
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
  // (EventBridge may deliver the same event twice).
  try {
    await setStatus(key, 'generating', 'transcribing');
  } catch (err) {
    if (err instanceof ConditionalCheckFailedException) {
      log('Ignoring event: lecture is no longer "transcribing" (duplicate event?)', {
        lectureId,
        status: lecture.status,
      });
      return;
    }
    throw err;
  }
  log('Status → generating', { lectureId });

  try {
    const transcriptKey =
      (lecture.transcriptKey as string | undefined) ?? `processed/${lectureId}/transcript.json`;
    const transcript = await readTranscript(transcriptKey);
    log('Transcript read', { lectureId, transcriptKey, chars: transcript.length });

    if (transcript.trim().length < 20) {
      await markFailed(key, MESSAGES.noSpeech, 'generating');
      return;
    }

    const started = Date.now();
    const material = await generateStudyMaterial(transcript);
    log('Study material generated', {
      lectureId,
      ms: Date.now() - started,
      models: material.models,
      sections: material.notes.sections.length,
      flashcards: material.flashcards.length,
      quiz: material.quiz.length,
    });

    await db.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: key,
        UpdateExpression:
          'SET #status = :ready, notes = :notes, flashcards = :flashcards, quiz = :quiz, ' +
          'aiModels = :models, generatedAt = :now, #error = :null',
        ConditionExpression: '#status = :generating',
        ExpressionAttributeNames: { '#status': 'status', '#error': 'error' },
        ExpressionAttributeValues: {
          ':ready': 'ready',
          ':generating': 'generating',
          ':notes': material.notes,
          ':flashcards': material.flashcards,
          ':quiz': material.quiz,
          ':models': material.models,
          ':now': new Date().toISOString(),
          ':null': null,
        },
      }),
    );
    log('Status → ready', { lectureId });
  } catch (err) {
    const userMessage = err instanceof AiError ? err.userMessage : MESSAGES.generic;
    console.error(
      JSON.stringify({
        message: 'Generating study material failed',
        lectureId,
        error: (err as Error).message,
        stack: (err as Error).stack,
      }),
    );
    await markFailed(key, userMessage, 'generating');
  }
};

/** Reads Transcribe's output JSON and returns results.transcripts[0].transcript. */
async function readTranscript(key: string): Promise<string> {
  const res = await s3.send(new GetObjectCommand({ Bucket: BUCKET_NAME, Key: key }));
  const body = await res.Body!.transformToString('utf-8');
  const json = JSON.parse(body) as { results?: { transcripts?: { transcript?: string }[] } };
  return json.results?.transcripts?.[0]?.transcript ?? '';
}

async function setStatus(key: LectureKey, status: string, onlyIf: string): Promise<void> {
  await db.send(
    new UpdateCommand({
      TableName: TABLE_NAME,
      Key: key,
      UpdateExpression: 'SET #status = :status',
      ConditionExpression: '#status = :onlyIf',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: { ':status': status, ':onlyIf': onlyIf },
    }),
  );
}

/** Sets status "failed" + error, but only if the lecture is still in `onlyIf`. */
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
      log('Not marking failed: status already changed', { lectureId: key.lectureId });
      return;
    }
    throw err;
  }
}
