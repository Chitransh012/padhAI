// "Try again" for a failed lecture, shared by the lecture page and the dashboard cards.
import { ApiError, isUnauthorized, retryLecture } from '../api/lectures.ts'

export type RetryOutcome =
  /** Processing restarted: show the progress screen and keep refreshing. */
  | { kind: 'started'; status: 'generating' | 'transcribing' }
  /** 401: send the user to sign in again. */
  | { kind: 'unauthorized' }
  /** 409: it's no longer "failed" (e.g. retried in another tab). Reload to show the real status. */
  | { kind: 'stale' }
  /** The backend couldn't restart it, or the request failed. Show `message`; reload if `refresh`. */
  | { kind: 'error'; message: string; refresh: boolean }

export async function restartLecture(id: string): Promise<RetryOutcome> {
  try {
    const { status } = await retryLecture(id)
    if (status === 'failed') {
      return {
        kind: 'error',
        message: 'padhAI couldn’t restart processing this time. Please try again in a minute.',
        refresh: true,
      }
    }
    return { kind: 'started', status }
  } catch (err) {
    if (isUnauthorized(err)) return { kind: 'unauthorized' }
    if (err instanceof ApiError && err.status === 409) return { kind: 'stale' }
    if (err instanceof ApiError && err.status === 404) {
      return { kind: 'error', message: 'This lecture no longer exists.', refresh: true }
    }
    return {
      kind: 'error',
      message: 'Couldn’t restart this lecture right now. Check your connection and try again.',
      refresh: false,
    }
  }
}
