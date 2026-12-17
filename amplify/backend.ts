import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';

/**
 * padhAI backend (owner: Tanish). Region: ap-southeast-2.
 * Next: storage (S3), API Gateway REST + Lambda, DynamoDB, Transcribe, EventBridge.
 * API contract: see ../API.md
 * @see https://docs.amplify.aws/react/build-a-backend/
 */
const backend = defineBackend({
  auth,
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
