import { defineBackend } from '@aws-amplify/backend';
import { RemovalPolicy, Stack } from 'aws-cdk-lib';
import * as apigateway from 'aws-cdk-lib/aws-apigateway';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as iam from 'aws-cdk-lib/aws-iam';
import { auth } from './auth/resource';
import { storage } from './storage/resource';
import { lecturesApi } from './functions/lectures-api/resource';
import { generateNotes } from './functions/generate-notes/resource';
import { askLecture } from './functions/ask-lecture/resource';
import { allowedOrigins } from './allowed-origins';

/**
 * padhAI backend (owner: Tanish).
 * Region: whatever your AWS profile uses (we use ap-southeast-2). Never hardcode it.
 * Pipeline: upload → lectures-api (Transcribe) → EventBridge → generate-notes (Gemini + PDFs).
 * API contract: see ../API.md
 * @see https://docs.amplify.aws/react/build-a-backend/
 */
const backend = defineBackend({
  auth,
  storage,
  lecturesApi,
  generateNotes,
  askLecture,
});

// ---------------------------------------------------------------------------
// Auth: password rule = at least 8 characters and at least 1 number.
// (Amplify's default also demands uppercase, lowercase and a symbol; we relax that.)
// ---------------------------------------------------------------------------
const { cfnUserPool, cfnIdentityPool } = backend.auth.resources.cfnResources;
cfnUserPool.policies = {
  passwordPolicy: {
    minimumLength: 8,
    requireNumbers: true,
    requireLowercase: false,
    requireUppercase: false,
    requireSymbols: false,
    temporaryPasswordValidityDays: 7,
  },
};

// ---------------------------------------------------------------------------
// Storage: big files (up to 2 GB) are uploaded in parts (multipart upload). If an
// upload is cancelled, the finished parts stay in S3, invisible but still billed.
// This rule deletes unfinished uploads after 1 day.
// ---------------------------------------------------------------------------
const { cfnBucket } = backend.storage.resources.cfnResources;
cfnBucket.lifecycleConfiguration = {
  rules: [
    {
      id: 'abort-incomplete-multipart-uploads',
      status: 'Enabled',
      abortIncompleteMultipartUpload: { daysAfterInitiation: 1 },
    },
  ],
};

// ---------------------------------------------------------------------------
// Lectures API: DynamoDB table + REST API + Lambda.
// Everything goes in the Lambda's own stack, so stacks don't depend on each
// other in a circle. The region is the stack's region (from your AWS profile).
// ---------------------------------------------------------------------------
const apiFunction = backend.lecturesApi.resources.lambda;
const apiStack = Stack.of(apiFunction);
const bucket = backend.storage.resources.bucket;
const { userPool } = backend.auth.resources;

// Websites allowed to call the API from a browser (CORS): see allowed-origins.ts.
const corsOrigins = allowedOrigins();

// DynamoDB table: one item per lecture.
// Partition key userId (Cognito "sub") + sort key lectureId (ULID = time-sortable),
// so "all my lectures, newest first" is a single Query.
const lecturesTable = new dynamodb.Table(apiStack, 'LecturesTable', {
  partitionKey: { name: 'userId', type: dynamodb.AttributeType.STRING },
  sortKey: { name: 'lectureId', type: dynamodb.AttributeType.STRING },
  billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
  pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
  removalPolicy: RemovalPolicy.DESTROY, // hackathon: deleting the backend deletes the data
});
// Find a lecture by lectureId alone (used later by the Transcribe-finished Lambda).
// KEYS_ONLY: it returns userId + lectureId, enough to then read/update the item.
lecturesTable.addGlobalSecondaryIndex({
  indexName: 'byLectureId',
  partitionKey: { name: 'lectureId', type: dynamodb.AttributeType.STRING },
  projectionType: dynamodb.ProjectionType.KEYS_ONLY,
});

// Settings the Lambda reads with process.env.
backend.lecturesApi.addEnvironment('TABLE_NAME', lecturesTable.tableName);
backend.lecturesApi.addEnvironment('BUCKET_NAME', bucket.bucketName);
backend.lecturesApi.addEnvironment('IDENTITY_POOL_ID', cfnIdentityPool.ref);
backend.lecturesApi.addEnvironment('USER_POOL_PROVIDER_NAME', userPool.userPoolProviderName);
backend.lecturesApi.addEnvironment('ALLOWED_ORIGINS', corsOrigins.join(','));

// Least-privilege permissions for the Lambda.
apiFunction.addToRolePolicy(
  new iam.PolicyStatement({
    sid: 'LecturesTable',
    actions: ['dynamodb:PutItem', 'dynamodb:GetItem', 'dynamodb:Query', 'dynamodb:UpdateItem'],
    resources: [lecturesTable.tableArn, `${lecturesTable.tableArn}/index/*`],
  }),
);
apiFunction.addToRolePolicy(
  new iam.PolicyStatement({
    sid: 'ReadLectureUploads',
    actions: ['s3:GetObject'],
    resources: [bucket.arnForObjects('lectures/*')],
  }),
);
// GET /lectures/{id}/pdf/{type} signs a download link; the signer needs read access.
// Only the 3 PDF names, not transcripts.
const pdfObjectArns = ['notes', 'flashcards', 'quiz'].map((type) =>
  bucket.arnForObjects(`processed/*/${type}.pdf`),
);
apiFunction.addToRolePolicy(
  new iam.PolicyStatement({
    sid: 'ReadLecturePdfs',
    actions: ['s3:GetObject'],
    resources: pdfObjectArns,
  }),
);
// Amazon Transcribe. Transcribe reads the media and writes the transcript using
// the CALLER's permissions (this Lambda's role), so the role needs:
// - start jobs (only transcription jobs in this account + region)
// - read the upload: already covered by ReadLectureUploads above
// - write the transcript to processed/{lectureId}/transcript.json. Transcribe also
//   writes a small ".write_access_check_file.temp" next to it to test access.
apiFunction.addToRolePolicy(
  new iam.PolicyStatement({
    sid: 'StartTranscriptionJobs',
    actions: ['transcribe:StartTranscriptionJob'],
    resources: [
      apiStack.formatArn({ service: 'transcribe', resource: 'transcription-job', resourceName: '*' }),
    ],
  }),
);
apiFunction.addToRolePolicy(
  new iam.PolicyStatement({
    sid: 'WriteTranscripts',
    actions: ['s3:PutObject'],
    resources: [
      bucket.arnForObjects('processed/*/transcript.json'),
      bucket.arnForObjects('processed/*/.write_access_check_file.temp'),
    ],
  }),
);
apiFunction.addToRolePolicy(
  new iam.PolicyStatement({
    sid: 'IdentityPoolGetId',
    actions: ['cognito-identity:GetId'],
    resources: [
      apiStack.formatArn({
        service: 'cognito-identity',
        resource: 'identitypool',
        resourceName: cfnIdentityPool.ref,
      }),
    ],
  }),
);

// REST API. Every real route uses the Cognito user pool authorizer; the OPTIONS
// (CORS preflight) methods created by defaultCorsPreflightOptions have no authorizer.
const api = new apigateway.RestApi(apiStack, 'LecturesRestApi', {
  restApiName: 'padhai-lectures-api',
  description: 'padhAI lectures API (see API.md)',
  deployOptions: {
    stageName: 'prod',
    throttlingRateLimit: 50,
    throttlingBurstLimit: 100,
  },
  defaultCorsPreflightOptions: {
    allowOrigins: corsOrigins,
    allowMethods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
  },
});

// Errors made by API Gateway itself (e.g. 401 from the authorizer, 403, 429, 5XX)
// never reach the Lambda, so they get CORS headers here. Without these, a missing
// or expired token would show up in the browser as a confusing "CORS error".
// The Origin is echoed back: these error bodies contain no user data.
const errorCorsHeaders = {
  'Access-Control-Allow-Origin': 'method.request.header.Origin',
  'Access-Control-Allow-Headers': "'Content-Type,Authorization'",
  'Access-Control-Allow-Methods': "'GET,POST,DELETE,OPTIONS'",
  Vary: "'Origin'",
};
api.addGatewayResponse('Default4xx', {
  type: apigateway.ResponseType.DEFAULT_4XX,
  responseHeaders: errorCorsHeaders,
});
api.addGatewayResponse('Default5xx', {
  type: apigateway.ResponseType.DEFAULT_5XX,
  responseHeaders: errorCorsHeaders,
});

const authorizer = new apigateway.CognitoUserPoolsAuthorizer(apiStack, 'LecturesAuthorizer', {
  cognitoUserPools: [userPool],
  identitySource: apigateway.IdentitySource.header('Authorization'),
});
const withAuth: apigateway.MethodOptions = {
  authorizer,
  authorizationType: apigateway.AuthorizationType.COGNITO,
};
const integration = new apigateway.LambdaIntegration(apiFunction);

// /lectures
const lectures = api.root.addResource('lectures');
lectures.addMethod('POST', integration, withAuth);
lectures.addMethod('GET', integration, withAuth);
// /lectures/{id}
const lecture = lectures.addResource('{id}');
lecture.addMethod('GET', integration, withAuth);
lecture.addMethod('DELETE', integration, withAuth);
// /lectures/{id}/retry
lecture.addResource('retry').addMethod('POST', integration, withAuth);
// /lectures/{id}/pdf/{type}
lecture.addResource('pdf').addResource('{type}').addMethod('GET', integration, withAuth);
// /lectures/{id}/ask – doubt solver, its own Lambda (set up further down)
const askResource = lecture.addResource('ask');

// Put the API URL in amplify_outputs.json → custom.API.padhaiApi.endpoint
// (the frontend reads it from there; see src/api/lectures.ts).
// api.url is https://<id>.execute-api.<region>.amazonaws.com/prod/
backend.addOutput({
  custom: {
    API: {
      padhaiApi: {
        endpoint: api.url,
        region: apiStack.region,
        apiName: 'padhaiApi',
      },
    },
  },
});

// ---------------------------------------------------------------------------
// Notes generation: EventBridge rule "Transcribe Job State Change" (COMPLETED or
// FAILED) → generate-notes Lambda → Gemini → notes/flashcards/quiz on the lecture.
// Same stack as the table (both functions are in Amplify's function stack).
// ---------------------------------------------------------------------------
const notesFunction = backend.generateNotes.resources.lambda;
const notesStack = Stack.of(notesFunction);

backend.generateNotes.addEnvironment('TABLE_NAME', lecturesTable.tableName);
backend.generateNotes.addEnvironment('BUCKET_NAME', bucket.bucketName);

// Least privilege: find the lecture by lectureId (GSI), read it, update it,
// write its 3 PDFs,
// and read transcripts only (not the user uploads).
notesFunction.addToRolePolicy(
  new iam.PolicyStatement({
    sid: 'FindLectureByLectureId',
    actions: ['dynamodb:Query'],
    resources: [`${lecturesTable.tableArn}/index/byLectureId`],
  }),
);
notesFunction.addToRolePolicy(
  new iam.PolicyStatement({
    sid: 'ReadAndUpdateLecture',
    actions: ['dynamodb:GetItem', 'dynamodb:UpdateItem'],
    resources: [lecturesTable.tableArn],
  }),
);
notesFunction.addToRolePolicy(
  new iam.PolicyStatement({
    sid: 'ReadTranscripts',
    actions: ['s3:GetObject'],
    resources: [bucket.arnForObjects('processed/*/transcript.json')],
  }),
);
notesFunction.addToRolePolicy(
  new iam.PolicyStatement({
    sid: 'WriteLecturePdfs',
    actions: ['s3:PutObject'],
    resources: pdfObjectArns,
  }),
);
// If the lecture is deleted while PDFs are being made, generate-notes removes
// the PDFs it just wrote (the delete route may already have cleaned up S3).
notesFunction.addToRolePolicy(
  new iam.PolicyStatement({
    sid: 'DeletePdfsOfDeletedLecture',
    actions: ['s3:DeleteObject'],
    resources: pdfObjectArns,
  }),
);

// ---------------------------------------------------------------------------
// Retry + delete (lectures-api): POST /lectures/{id}/retry, DELETE /lectures/{id}
// ---------------------------------------------------------------------------
// Retry with a saved transcript starts generate-notes directly (async invoke).
backend.lecturesApi.addEnvironment('GENERATE_NOTES_FUNCTION', notesFunction.functionName);
apiFunction.addToRolePolicy(
  new iam.PolicyStatement({
    sid: 'InvokeGenerateNotes',
    actions: ['lambda:InvokeFunction'],
    resources: [notesFunction.functionArn],
  }),
);
// Retry checks whether the transcript exists (HeadObject needs s3:GetObject).
apiFunction.addToRolePolicy(
  new iam.PolicyStatement({
    sid: 'CheckTranscriptExists',
    actions: ['s3:GetObject'],
    resources: [bucket.arnForObjects('processed/*/transcript.json')],
  }),
);
// Delete: the record, its files (upload, transcript, 3 PDFs) and its Transcribe job.
apiFunction.addToRolePolicy(
  new iam.PolicyStatement({
    sid: 'DeleteLectureRecord',
    actions: ['dynamodb:DeleteItem'],
    resources: [lecturesTable.tableArn],
  }),
);
apiFunction.addToRolePolicy(
  new iam.PolicyStatement({
    sid: 'DeleteLectureFiles',
    actions: ['s3:DeleteObject'],
    resources: [
      bucket.arnForObjects('lectures/*'),
      bucket.arnForObjects('processed/*/transcript.json'),
      ...pdfObjectArns,
    ],
  }),
);
apiFunction.addToRolePolicy(
  new iam.PolicyStatement({
    sid: 'DeleteTranscriptionJobs',
    actions: ['transcribe:DeleteTranscriptionJob'],
    resources: [
      apiStack.formatArn({ service: 'transcribe', resource: 'transcription-job', resourceName: '*' }),
    ],
  }),
);

new events.Rule(notesStack, 'TranscribeJobFinishedRule', {
  description: 'padhAI: Transcribe job COMPLETED/FAILED → generate-notes Lambda',
  eventPattern: {
    source: ['aws.transcribe'],
    detailType: ['Transcribe Job State Change'],
    detail: { TranscriptionJobStatus: ['COMPLETED', 'FAILED'] },
  },
  targets: [new targets.LambdaFunction(notesFunction, { retryAttempts: 2 })],
});

// ---------------------------------------------------------------------------
// Doubt solver (AI tutor): POST /lectures/{id}/ask → ask-lecture Lambda → Gemini.
// Same Cognito authorizer and CORS as the other routes.
// ---------------------------------------------------------------------------
const askFunction = backend.askLecture.resources.lambda;

// Daily question counter: one item per user per day (India time), e.g.
// { userId, day: "2026-12-18", count: 3, expiresAt }. expiresAt (TTL) lets
// DynamoDB delete old days by itself.
const askUsageTable = new dynamodb.Table(apiStack, 'AskUsageTable', {
  partitionKey: { name: 'userId', type: dynamodb.AttributeType.STRING },
  sortKey: { name: 'day', type: dynamodb.AttributeType.STRING },
  billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
  timeToLiveAttribute: 'expiresAt',
  removalPolicy: RemovalPolicy.DESTROY,
});

backend.askLecture.addEnvironment('TABLE_NAME', lecturesTable.tableName);
backend.askLecture.addEnvironment('USAGE_TABLE_NAME', askUsageTable.tableName);
backend.askLecture.addEnvironment('BUCKET_NAME', bucket.bucketName);
backend.askLecture.addEnvironment('ALLOWED_ORIGINS', corsOrigins.join(','));
backend.askLecture.addEnvironment('ASK_DAILY_LIMIT', '30');

// Least privilege: read the caller's lecture, read its transcript, count questions.
askFunction.addToRolePolicy(
  new iam.PolicyStatement({
    sid: 'ReadLecture',
    actions: ['dynamodb:GetItem'],
    resources: [lecturesTable.tableArn],
  }),
);
askFunction.addToRolePolicy(
  new iam.PolicyStatement({
    sid: 'ReadTranscripts',
    actions: ['s3:GetObject'],
    resources: [bucket.arnForObjects('processed/*/transcript.json')],
  }),
);
askFunction.addToRolePolicy(
  new iam.PolicyStatement({
    sid: 'CountQuestions',
    actions: ['dynamodb:UpdateItem'],
    resources: [askUsageTable.tableArn],
  }),
);

askResource.addMethod('POST', new apigateway.LambdaIntegration(askFunction), withAuth);
