/**
 * padhAI lectures API (REST, API Gateway + Cognito user pool authorizer).
 * Contract: API.md in the project root. Every route needs the Cognito ID token.
 *
 * userId ALWAYS comes from the verified token ("sub" claim), never from the body.
 * A lecture that doesn't exist and one that belongs to someone else both give 404,
 * so nobody can find out which lecture IDs exist.
 */
import type { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
  UpdateCommand,
  type QueryCommandOutput,
} from '@aws-sdk/lib-dynamodb';
import { ConditionalCheckFailedException } from '@aws-sdk/client-dynamodb';
import { DeleteObjectsCommand, GetObjectCommand, HeadObjectCommand, S3Client } from '@aws-sdk/client-s3';
import {
  DeleteTranscriptionJobCommand,
  StartTranscriptionJobCommand,
  TranscribeClient,
  type MediaFormat,
} from '@aws-sdk/client-transcribe';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { CognitoIdentityClient, GetIdCommand } from '@aws-sdk/client-cognito-identity';
import { InvokeCommand, LambdaClient } from '@aws-sdk/client-lambda';
import { ulid, ULID_PATTERN } from './ulid';

// Region comes from the Lambda environment (set by AWS), never hardcoded.
const region = process.env.AWS_REGION;
const TABLE_NAME = process.env.TABLE_NAME!;
const BUCKET_NAME = process.env.BUCKET_NAME!;
const IDENTITY_POOL_ID = process.env.IDENTITY_POOL_ID!;
/** "cognito-idp.<region>.amazonaws.com/<userPoolId>", passed in from CDK */
const USER_POOL_PROVIDER_NAME = process.env.USER_POOL_PROVIDER_NAME!;
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS ?? '').split(',').filter(Boolean);
/** The generate-notes Lambda, invoked by POST /lectures/{id}/retry. */
const GENERATE_NOTES_FUNCTION = process.env.GENERATE_NOTES_FUNCTION!;

const db = DynamoDBDocumentClient.from(new DynamoDBClient({ region }), {
  marshallOptions: { removeUndefinedValues: true },
});
const s3 = new S3Client({ region });
const cognitoIdentity = new CognitoIdentityClient({ region });
const transcribe = new TranscribeClient({ region });
const lambda = new LambdaClient({ region });

const MAX_BYTES = 2147483648; // 2 GB
const MAX_DURATION_SEC = 14400; // 4 hours
const MAX_TITLE_LENGTH = 200;
const MEDIA_URL_SECONDS = 3600; // 1 hour
const PDF_TYPES = ['notes', 'flashcards', 'quiz'] as const;
const PDF_LABELS = { notes: 'Notes', flashcards: 'Flashcards', quiz: 'Quiz' } as const;
const PDF_URL_SECONDS = 300; // 5 minutes

/** File extensions we accept, and the Amazon Transcribe MediaFormat for each. */
const MEDIA_FORMATS: Record<string, MediaFormat> = {
  mp3: 'mp3',
  m4a: 'm4a',
  wav: 'wav',
  mp4: 'mp4',
  webm: 'webm',
};
/** Lectures may be English, Hindi or Hinglish: let Transcribe pick between these. */
const LANGUAGE_OPTIONS = ['en-IN', 'hi-IN'] as const;

type Status = 'uploaded' | 'transcribing' | 'generating' | 'ready' | 'failed';

/** What one item in the Lectures table looks like. */
type LectureItem = {
  userId: string;
  lectureId: string;
  identityId: string;
  title: string;
  fileKey: string;
  fileType: 'audio' | 'video';
  sizeBytes: number;
  durationSec: number | null;
  status: Status;
  createdAt: string;
  notes?: unknown;
  flashcards?: unknown;
  quiz?: unknown;
  pdfKeys?: Partial<Record<(typeof PDF_TYPES)[number], string>>;
  /** Amazon Transcribe job name: lectureId + timestamp */
  transcribeJobName?: string;
  /** S3 key Transcribe writes the transcript JSON to (backend-only processed/ folder) */
  transcriptKey?: string;
  error?: string | null;
};

class HttpError extends Error {
  constructor(
    readonly statusCode: number,
    message: string,
  ) {
    super(message);
  }
}

// ---------- helpers ----------

function header(event: APIGatewayProxyEvent, name: string): string | undefined {
  const key = Object.keys(event.headers ?? {}).find((k) => k.toLowerCase() === name.toLowerCase());
  return key ? (event.headers[key] ?? undefined) : undefined;
}

function corsHeaders(event: APIGatewayProxyEvent): Record<string, string> {
  const origin = header(event, 'origin');
  const headers: Record<string, string> = { 'Content-Type': 'application/json', Vary: 'Origin' };
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

function json(event: APIGatewayProxyEvent, statusCode: number, body: unknown): APIGatewayProxyResult {
  return { statusCode, headers: corsHeaders(event), body: JSON.stringify(body) };
}

/** The verified user ID. API Gateway's Cognito authorizer already checked the token. */
function callerSub(event: APIGatewayProxyEvent): string {
  const sub = event.requestContext.authorizer?.claims?.sub;
  if (typeof sub !== 'string' || !sub) throw new HttpError(401, 'Unauthorized');
  return sub;
}

/** The raw ID token from "Authorization: <token>" (a "Bearer " prefix is tolerated). */
function callerIdToken(event: APIGatewayProxyEvent): string {
  const raw = header(event, 'authorization') ?? '';
  const token = raw.replace(/^Bearer\s+/i, '').trim();
  if (!token) throw new HttpError(401, 'Unauthorized');
  return token;
}

async function getOwnLecture(userId: string, lectureId: string | undefined): Promise<LectureItem> {
  if (!lectureId || !ULID_PATTERN.test(lectureId)) throw new HttpError(404, 'Lecture not found');
  const { Item } = await db.send(new GetCommand({ TableName: TABLE_NAME, Key: { userId, lectureId } }));
  if (!Item) throw new HttpError(404, 'Lecture not found');
  return Item as LectureItem;
}

// ---------- routes ----------

/** POST /lectures */
async function createLecture(event: APIGatewayProxyEvent) {
  const userId = callerSub(event);

  let body: Record<string, unknown>;
  try {
    body = JSON.parse(event.body ?? '');
  } catch {
    throw new HttpError(400, 'Request body must be valid JSON.');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Request body must be a JSON object.');
  }

  const { title, fileKey, fileType, sizeBytes } = body;
  const durationSec = body.durationSec === undefined ? null : body.durationSec;

  if (typeof title !== 'string' || !title.trim()) {
    throw new HttpError(400, 'title is required.');
  }
  if (title.trim().length > MAX_TITLE_LENGTH) {
    throw new HttpError(400, `title must be at most ${MAX_TITLE_LENGTH} characters.`);
  }
  if (fileType !== 'audio' && fileType !== 'video') {
    throw new HttpError(400, 'fileType must be "audio" or "video".');
  }
  if (typeof sizeBytes !== 'number' || !Number.isInteger(sizeBytes) || sizeBytes <= 0) {
    throw new HttpError(400, 'sizeBytes must be a positive whole number.');
  }
  if (sizeBytes > MAX_BYTES) {
    throw new HttpError(400, 'File is too large. The limit is 2 GB.');
  }
  if (durationSec !== null) {
    if (typeof durationSec !== 'number' || !Number.isFinite(durationSec) || durationSec < 0) {
      throw new HttpError(400, 'durationSec must be a number of seconds or null.');
    }
    if (durationSec > MAX_DURATION_SEC) {
      throw new HttpError(400, 'Lecture is too long. The limit is 4 hours.');
    }
  }
  if (typeof fileKey !== 'string' || !fileKey.startsWith('lectures/')) {
    throw new HttpError(400, 'fileKey must start with "lectures/".');
  }
  // lectures/{identityId}/{file...}
  const [, identityId, ...rest] = fileKey.split('/');
  if (!identityId || rest.length === 0 || !rest.join('/')) {
    throw new HttpError(400, 'fileKey must look like "lectures/{identityId}/{fileName}".');
  }
  const extension = fileKey.split('.').pop()?.toLowerCase() ?? '';
  if (!fileKey.includes('.') || !(extension in MEDIA_FORMATS)) {
    throw new HttpError(400, 'Unsupported file type. Use mp3, m4a, wav, mp4 or webm.');
  }

  // Security: the folder in fileKey must be the caller's own identity ID.
  // GetId turns the caller's (already verified) ID token into their identity ID.
  const { IdentityId } = await cognitoIdentity.send(
    new GetIdCommand({
      IdentityPoolId: IDENTITY_POOL_ID,
      Logins: { [USER_POOL_PROVIDER_NAME]: callerIdToken(event) },
    }),
  );
  if (!IdentityId || IdentityId !== identityId) {
    throw new HttpError(403, 'fileKey does not belong to you.');
  }

  const item: LectureItem = {
    userId,
    lectureId: ulid(),
    identityId,
    title: title.trim(),
    fileKey,
    fileType,
    sizeBytes,
    durationSec: durationSec as number | null,
    status: 'uploaded',
    createdAt: new Date().toISOString(),
    notes: null,
    flashcards: null,
    quiz: null,
    pdfKeys: {},
    error: null,
  };
  await db.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: item,
      ConditionExpression: 'attribute_not_exists(lectureId)',
    }),
  );

  // Processing starts automatically. If Transcribe can't start, the lecture is
  // marked "failed" (with an error) but the record still exists, so we still
  // answer 201: the frontend sees the failure on the dashboard.
  await startTranscription(item, MEDIA_FORMATS[extension], 'uploaded');

  return json(event, 201, { lectureId: item.lectureId });
}

/**
 * Starts an Amazon Transcribe job for a lecture and returns the new status.
 * 1) status `fromStatus` → "transcribing" with the new job name (conditional, so two
 *    requests can't both start a job: the second gets 409)
 * 2) start the job. If that fails: status "failed" with a short error (no throw).
 * Used by POST /lectures (from "uploaded") and POST /lectures/{id}/retry (from "failed").
 */
async function startTranscription(
  item: LectureItem,
  mediaFormat: MediaFormat,
  fromStatus: Status,
): Promise<Status> {
  const key = { userId: item.userId, lectureId: item.lectureId };
  // Job names must be unique in the account+region: lectureId + timestamp.
  const jobName = `${item.lectureId}-${Date.now()}`;
  // Backend-only folder: browsers have no access to processed/ (see storage/resource.ts).
  const transcriptKey = `processed/${item.lectureId}/transcript.json`;

  try {
    await db.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: key,
        UpdateExpression:
          'SET #status = :transcribing, #job = :job, #transcriptKey = :transcriptKey, ' +
          'pdfKeys = :noPdfs, #error = :null',
        ConditionExpression: '#status = :from',
        ExpressionAttributeNames: {
          '#status': 'status',
          '#job': 'transcribeJobName',
          '#transcriptKey': 'transcriptKey',
          '#error': 'error',
        },
        ExpressionAttributeValues: {
          ':transcribing': 'transcribing',
          ':job': jobName,
          ':transcriptKey': transcriptKey,
          ':noPdfs': {},
          ':null': null,
          ':from': fromStatus,
        },
      }),
    );
  } catch (err) {
    if (err instanceof ConditionalCheckFailedException) {
      throw new HttpError(409, 'This lecture is already being processed.');
    }
    throw err;
  }

  try {
    await transcribe.send(
      new StartTranscriptionJobCommand({
        TranscriptionJobName: jobName,
        Media: { MediaFileUri: `s3://${BUCKET_NAME}/${item.fileKey}` },
        MediaFormat: mediaFormat,
        IdentifyLanguage: true,
        LanguageOptions: [...LANGUAGE_OPTIONS],
        OutputBucketName: BUCKET_NAME,
        OutputKey: transcriptKey,
      }),
    );
    return 'transcribing';
  } catch (err) {
    console.error('StartTranscriptionJob failed', { lectureId: item.lectureId, err });
    await markFailed(key, 'Could not start transcription. Please try again.', 'transcribing');
    return 'failed';
  }
}

/** Sets status "failed" + error, only if the lecture still exists and is in `onlyIf`. */
async function markFailed(key: { userId: string; lectureId: string }, error: string, onlyIf: Status) {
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
  } catch (err) {
    if (!(err instanceof ConditionalCheckFailedException)) throw err;
  }
}

/** The Transcribe MediaFormat for a stored fileKey (checked when the lecture was created). */
function mediaFormatOf(fileKey: string): MediaFormat {
  const format = MEDIA_FORMATS[fileKey.split('.').pop()?.toLowerCase() ?? ''];
  if (!format) throw new HttpError(409, 'This file type can’t be processed. Please upload it again.');
  return format;
}

/** True if the S3 object exists. Without s3:ListBucket, S3 answers 403 (not 404) for a missing key. */
async function objectExists(key: string): Promise<boolean> {
  try {
    await s3.send(new HeadObjectCommand({ Bucket: BUCKET_NAME, Key: key }));
    return true;
  } catch (err) {
    const status = (err as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
    if (status === 404 || status === 403) return false;
    throw err;
  }
}

/** GET /lectures – newest first (lectureId is a ULID, so sort key order = time order). */
async function listLectures(event: APIGatewayProxyEvent) {
  const userId = callerSub(event);
  const lectures: Record<string, unknown>[] = [];
  let startKey: QueryCommandOutput['LastEvaluatedKey'];
  do {
    const page = await db.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: '#userId = :userId',
        ProjectionExpression: '#lectureId, #title, #createdAt, #status, #fileType',
        ExpressionAttributeNames: {
          '#userId': 'userId',
          '#lectureId': 'lectureId',
          '#title': 'title',
          '#createdAt': 'createdAt',
          '#status': 'status', // "status" is a DynamoDB reserved word
          '#fileType': 'fileType',
        },
        ExpressionAttributeValues: { ':userId': userId },
        ScanIndexForward: false, // newest first
        ExclusiveStartKey: startKey,
      }),
    );
    lectures.push(...(page.Items ?? []));
    startKey = page.LastEvaluatedKey;
  } while (startKey);

  return json(event, 200, lectures);
}

/** GET /lectures/{id} */
async function getLecture(event: APIGatewayProxyEvent) {
  const userId = callerSub(event);
  const lecture = await getOwnLecture(userId, event.pathParameters?.id);

  const mediaUrl = await getSignedUrl(
    s3,
    new GetObjectCommand({ Bucket: BUCKET_NAME, Key: lecture.fileKey }),
    { expiresIn: MEDIA_URL_SECONDS },
  );
  const ready = lecture.status === 'ready';

  return json(event, 200, {
    lectureId: lecture.lectureId,
    title: lecture.title,
    createdAt: lecture.createdAt,
    status: lecture.status,
    fileType: lecture.fileType,
    mediaUrl,
    notes: ready ? (lecture.notes ?? null) : null,
    flashcards: ready ? (lecture.flashcards ?? null) : null,
    quiz: ready ? (lecture.quiz ?? null) : null,
    error: lecture.status === 'failed' ? (lecture.error ?? 'Processing failed.') : null,
  });
}

/** GET /lectures/{id}/pdf/{type} – a 5-minute download link, for the lecture's owner only. */
async function getPdf(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const userId = callerSub(event);
  const type = event.pathParameters?.type as (typeof PDF_TYPES)[number];
  if (!PDF_TYPES.includes(type)) {
    throw new HttpError(400, 'type must be "notes", "flashcards" or "quiz".');
  }
  // getOwnLecture only finds lectures of this user (404 otherwise).
  const lecture = await getOwnLecture(userId, event.pathParameters?.id);
  const key = lecture.pdfKeys?.[type];
  // Only our own PDF keys (backend-only folder) are ever signed.
  if (!key || !key.startsWith(`processed/${lecture.lectureId}/`)) {
    throw new HttpError(404, 'PDF not ready');
  }

  const fileName = `${lecture.title} - ${PDF_LABELS[type]}.pdf`;
  const url = await getSignedUrl(
    s3,
    new GetObjectCommand({
      Bucket: BUCKET_NAME,
      Key: key,
      ResponseContentType: 'application/pdf',
      ResponseContentDisposition: attachmentHeader(fileName),
    }),
    { expiresIn: PDF_URL_SECONDS },
  );
  return json(event, 200, { url });
}

/**
 * Content-Disposition for a download with a nice file name, e.g.
 * "DSA Lecture 7 - Notes.pdf". filename= is a plain-ASCII fallback for old
 * browsers; filename*= carries the real name (Hindi too) as UTF-8 (RFC 6266).
 */
function attachmentHeader(fileName: string): string {
  const clean = fileName
    .replace(/[\u0000-\u001f\u007f"\\/:*?<>|]+/g, ' ') // not allowed in file names / headers
    .replace(/\s+/g, ' ')
    .trim();
  const ascii = clean.normalize('NFKD').replace(/[^\x20-\x7e]/g, '').replace(/\s+/g, ' ').trim() || 'lecture.pdf';
  const utf8 = encodeURIComponent(clean).replace(/['()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
  return `attachment; filename="${ascii}"; filename*=UTF-8''${utf8}`;
}

/**
 * POST /lectures/{id}/retry – only for a "failed" lecture (409 otherwise).
 * - Transcript already saved: status "generating", and the generate-notes Lambda
 *   is started (async) to make notes + PDFs again from that transcript.
 * - No transcript yet: a new Transcribe job (status "transcribing"); the normal
 *   flow continues from there.
 * Answers { status } with the new status ("failed" again if restarting failed).
 */
async function retryLecture(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const userId = callerSub(event);
  const lecture = await getOwnLecture(userId, event.pathParameters?.id);
  if (lecture.status !== 'failed') {
    throw new HttpError(409, `Only a failed lecture can be retried. This lecture is "${lecture.status}".`);
  }
  const key = { userId, lectureId: lecture.lectureId };
  const transcriptKey = lecture.transcriptKey ?? `processed/${lecture.lectureId}/transcript.json`;

  if (!(await objectExists(transcriptKey))) {
    const status = await startTranscription(lecture, mediaFormatOf(lecture.fileKey), 'failed');
    console.log(JSON.stringify({ message: 'Retry: transcription restarted', lectureId: lecture.lectureId, status }));
    return json(event, 200, { status });
  }

  // failed → generating (conditional: a second click at the same time gets 409).
  try {
    await db.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: key,
        UpdateExpression: 'SET #status = :generating, pdfKeys = :noPdfs, #error = :null',
        ConditionExpression: '#status = :failed',
        ExpressionAttributeNames: { '#status': 'status', '#error': 'error' },
        ExpressionAttributeValues: { ':generating': 'generating', ':failed': 'failed', ':noPdfs': {}, ':null': null },
      }),
    );
  } catch (err) {
    if (err instanceof ConditionalCheckFailedException) {
      throw new HttpError(409, 'This lecture is already being processed.');
    }
    throw err;
  }

  try {
    // "Event" = run in the background; we don't wait the minutes Gemini takes.
    await lambda.send(
      new InvokeCommand({
        FunctionName: GENERATE_NOTES_FUNCTION,
        InvocationType: 'Event',
        Payload: Buffer.from(
          JSON.stringify({ action: 'regenerate', userId, lectureId: lecture.lectureId }),
        ),
      }),
    );
  } catch (err) {
    console.error('Invoking generate-notes failed', { lectureId: lecture.lectureId, err });
    await markFailed(key, 'Could not restart processing. Please try again.', 'generating');
    return json(event, 200, { status: 'failed' });
  }
  console.log(JSON.stringify({ message: 'Retry: generation restarted', lectureId: lecture.lectureId }));
  return json(event, 200, { status: 'generating' });
}

/**
 * DELETE /lectures/{id} – deletes the record and all its files. 204 No Content.
 * Order: stop the Transcribe job → delete the record (from then on generate-notes
 * stops quietly if it is still running) → delete the files in S3.
 */
async function deleteLecture(event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> {
  const userId = callerSub(event);
  const lecture = await getOwnLecture(userId, event.pathParameters?.id);
  const { lectureId } = lecture;

  // 1) Transcribe job: delete it (stops it if still running). A finished or
  //    already-deleted job just gives an error, which we ignore.
  if (lecture.transcribeJobName) {
    try {
      await transcribe.send(new DeleteTranscriptionJobCommand({ TranscriptionJobName: lecture.transcribeJobName }));
    } catch (err) {
      console.log(
        JSON.stringify({
          message: 'Transcribe job not deleted (ignored)',
          lectureId,
          job: lecture.transcribeJobName,
          error: (err as Error).name,
        }),
      );
    }
  }

  // 2) The record.
  try {
    await db.send(
      new DeleteCommand({
        TableName: TABLE_NAME,
        Key: { userId, lectureId },
        ConditionExpression: 'attribute_exists(lectureId)',
      }),
    );
  } catch (err) {
    if (err instanceof ConditionalCheckFailedException) throw new HttpError(404, 'Lecture not found');
    throw err;
  }

  // 3) Files: original upload, transcript, 3 PDFs. Only keys in our own folders.
  const keys = new Set<string>([
    `processed/${lectureId}/transcript.json`,
    ...PDF_TYPES.map((type) => `processed/${lectureId}/${type}.pdf`),
  ]);
  if (lecture.fileKey?.startsWith('lectures/')) keys.add(lecture.fileKey);
  if (lecture.transcriptKey?.startsWith(`processed/${lectureId}/`)) keys.add(lecture.transcriptKey);
  for (const key of Object.values(lecture.pdfKeys ?? {})) {
    if (key?.startsWith(`processed/${lectureId}/`)) keys.add(key);
  }
  try {
    const result = await s3.send(
      new DeleteObjectsCommand({
        Bucket: BUCKET_NAME,
        Delete: { Objects: [...keys].map((Key) => ({ Key })), Quiet: true },
      }),
    );
    if (result.Errors?.length) {
      console.error(JSON.stringify({ message: 'Some files were not deleted', lectureId, errors: result.Errors }));
    }
  } catch (err) {
    // The lecture is already gone for the user; log the leftover files for cleanup.
    console.error(JSON.stringify({ message: 'Deleting files failed', lectureId, keys: [...keys], error: (err as Error).message }));
  }
  console.log(JSON.stringify({ message: 'Lecture deleted', lectureId }));

  const headers = corsHeaders(event);
  delete headers['Content-Type'];
  return { statusCode: 204, headers, body: '' };
}

// ---------- router ----------

export const handler = async (event: APIGatewayProxyEvent): Promise<APIGatewayProxyResult> => {
  try {
    const route = `${event.httpMethod} ${event.resource}`;
    switch (route) {
      case 'POST /lectures':
        return await createLecture(event);
      case 'GET /lectures':
        return await listLectures(event);
      case 'GET /lectures/{id}':
        return await getLecture(event);
      case 'GET /lectures/{id}/pdf/{type}':
        return await getPdf(event);
      case 'POST /lectures/{id}/retry':
        return await retryLecture(event);
      case 'DELETE /lectures/{id}':
        return await deleteLecture(event);
      default:
        return json(event, 404, { message: 'Not found' });
    }
  } catch (err) {
    if (err instanceof HttpError) {
      return json(event, err.statusCode, { message: err.message });
    }
    // A token Cognito Identity rejects (wrong pool/client) -> treat as forbidden.
    if (err instanceof Error && err.name === 'NotAuthorizedException') {
      return json(event, 403, { message: 'fileKey does not belong to you.' });
    }
    console.error('Unhandled error', err);
    return json(event, 500, { message: 'Something went wrong. Please try again.' });
  }
};
