import { defineFunction, secret } from '@aws-amplify/backend';

/**
 * Runs when an Amazon Transcribe job finishes (EventBridge rule in amplify/backend.ts).
 * COMPLETED: transcript → Gemini → notes, flashcards, quiz saved on the lecture
 *            → Notes/Flashcards/Quiz PDFs (pdfkit + bundled Noto fonts) → "ready".
 * FAILED:    lecture marked "failed".
 *
 * The Gemini key is an Amplify secret, never in code or GitHub. Set it once:
 *   npx ampx sandbox secret set GEMINI_API_KEY
 * (and in the Amplify console → Hosting → Secrets for the live site).
 */
export const generateNotes = defineFunction({
  name: 'generate-notes',
  entry: './handler.ts',
  runtime: 22,
  timeoutSeconds: 600, // 10 minutes: long lectures can need several Gemini calls
  memoryMB: 512,
  logging: { retention: '1 month' },
  environment: {
    GEMINI_API_KEY: secret('GEMINI_API_KEY'),
  },
});
