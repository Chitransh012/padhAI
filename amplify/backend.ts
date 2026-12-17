import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';

/**
 * padhAI backend (owner: Tanish). Region: us-east-1.
 * Next: storage (S3), API Gateway REST + Lambda, DynamoDB, Transcribe, EventBridge.
 * API contract: see ../API.md
 * @see https://docs.amplify.aws/react/build-a-backend/
 */
defineBackend({
  auth,
});
