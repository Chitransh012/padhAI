import { defineAuth } from '@aws-amplify/backend';

/**
 * padhAI login (Amazon Cognito).
 * - Sign in with email + password only (no phone, no Google/Facebook/Apple login).
 * - After sign-up, Cognito emails a 6-digit code; the user types it on the Verify screen.
 * - "Forgot password" sends a reset code to the user's email.
 * - Password rule (min 8 characters, at least 1 number) is set in ../backend.ts,
 *   because defineAuth has no option for it.
 * @see https://docs.amplify.aws/react/build-a-backend/auth/
 */
export const auth = defineAuth({
  loginWith: {
    email: {
      verificationEmailStyle: 'CODE',
      verificationEmailSubject: 'Your padhAI verification code',
      verificationEmailBody: (createCode) =>
        `Welcome to padhAI! Your verification code is ${createCode()}`,
    },
  },
  accountRecovery: 'EMAIL_ONLY',
});
