/**
 * Websites allowed to call the lectures API from a browser (CORS).
 * THE one place to change this list. It is used by API Gateway (preflight) and by
 * the lectures-api Lambda (Access-Control-Allow-Origin on every response).
 *
 * To add the live site: put its exact origin (https://..., no trailing slash) in
 * ALLOWED_ORIGINS below, commit and push.
 */
export const ALLOWED_ORIGINS: string[] = [
  'http://localhost:5173', // npm run dev
  // 'https://main.<appId>.amplifyapp.com', // live Amplify domain: add it here
];

/**
 * The final list for this deploy:
 * - ALLOWED_ORIGINS above
 * - automatically, in an Amplify Hosting build (AWS_APP_ID + AWS_BRANCH are set):
 *   that branch's default domain https://<branch>.<appId>.amplifyapp.com
 * - optional extras without a code change: comma-separated EXTRA_ALLOWED_ORIGINS
 *   environment variable (Amplify console → Hosting → Environment variables)
 */
export function allowedOrigins(env: NodeJS.ProcessEnv = process.env): string[] {
  const origins = [...ALLOWED_ORIGINS];
  if (env.AWS_APP_ID && env.AWS_BRANCH) {
    // Amplify turns characters like "/" in branch names into "-" in the domain.
    const branch = env.AWS_BRANCH.replace(/[^a-zA-Z0-9-]/g, '-');
    origins.push(`https://${branch}.${env.AWS_APP_ID}.amplifyapp.com`);
  }
  for (const origin of (env.EXTRA_ALLOWED_ORIGINS ?? '').split(',')) {
    if (origin.trim()) origins.push(origin.trim());
  }
  // No trailing slashes (browsers send "https://site.com", never "https://site.com/"), no duplicates.
  return [...new Set(origins.map((o) => o.replace(/\/+$/, '')))];
}
