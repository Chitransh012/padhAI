import { defineFunction } from '@aws-amplify/backend';

/**
 * Lambda behind the REST API in ../../../API.md (all /lectures routes).
 * Environment variables (TABLE_NAME, BUCKET_NAME, ...) and permissions are
 * added in amplify/backend.ts, because they point at resources made there.
 */
export const lecturesApi = defineFunction({
  name: 'lectures-api',
  entry: './handler.ts',
  runtime: 22,
  timeoutSeconds: 15,
  memoryMB: 512,
  logging: { retention: '1 month' },
});
