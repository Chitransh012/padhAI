import { defineStorage } from '@aws-amplify/backend';

/**
 * padhAI S3 bucket.
 *
 * lectures/{entity_id}/*  – lecture uploads. Each signed-in user can read and
 *                           write ONLY their own folder. {entity_id} is filled in
 *                           by AWS with the user's Cognito identity ID.
 *                           Frontend upload path:
 *                           ({ identityId }) => `lectures/${identityId}/<lectureFile>`
 *
 * processed/*             – transcripts and PDFs. No rule for users here, so
 *                           browsers cannot read, list or write it. Only backend
 *                           Lambdas get access (added with allow.resource(fn) when
 *                           the functions exist). Users get PDFs through
 *                           GET /lectures/{id}/pdf/{type}, which returns a
 *                           short-lived signed URL.
 *                           Suggested keys: processed/{lectureId}/transcript.json,
 *                           processed/{lectureId}/notes.pdf, flashcards.pdf, quiz.pdf
 *
 * Size limit (2 GB): S3/IAM cannot cap a file's size, so it is checked in the
 * frontend before upload and must be checked again in POST /lectures
 * (HeadObject on fileKey: ContentLength <= 2 GB).
 */
export const storage = defineStorage({
  name: 'padhaiMedia',
  access: (allow) => ({
    'lectures/{entity_id}/*': [allow.entity('identity').to(['read', 'write'])],
  }),
});
