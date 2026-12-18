import { defineFunction, secret } from '@aws-amplify/backend';

/**
 * Doubt solver (AI tutor): POST /lectures/{id}/ask (see ../../../API.md).
 * Answers a student's question from the lecture's transcript + notes with Gemini.
 * Its own Lambda (not lectures-api) so only this function and generate-notes hold the
 * Gemini key, and the other routes keep their short 15 s timeout.
 *
 * Timeout 28 s: API Gateway stops waiting at ~29 s. The Gemini step itself has a
 * 20 s budget (see gemini.ts), so there is time left to read data and answer.
 * Uses the same Amplify secret as generate-notes (GEMINI_API_KEY).
 * Environment variables and permissions are added in amplify/backend.ts.
 */
export const askLecture = defineFunction({
  name: 'ask-lecture',
  entry: './handler.ts',
  runtime: 22,
  timeoutSeconds: 28,
  memoryMB: 512,
  logging: { retention: '1 month' },
  environment: {
    GEMINI_API_KEY: secret('GEMINI_API_KEY'),
  },
});
