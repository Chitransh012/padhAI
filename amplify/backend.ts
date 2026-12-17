import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { storage } from './storage/resource';

/**
 * padhAI backend (owner: Tanish). Region: ap-southeast-2.
 * Next: API Gateway REST + Lambda, DynamoDB, Transcribe, EventBridge.
 * API contract: see ../API.md
 * @see https://docs.amplify.aws/react/build-a-backend/
 */
const backend = defineBackend({
  auth,
  storage,
});

// Password rule: at least 8 characters and at least 1 number.
// (Amplify's default also demands uppercase, lowercase and a symbol; we relax that.)
const { cfnUserPool } = backend.auth.resources.cfnResources;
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

// Big files (up to 2 GB) are uploaded in parts (multipart upload). If an upload
// is cancelled or the tab closes, the finished parts stay in S3, invisible but
// still billed. This rule deletes unfinished uploads after 1 day.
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
