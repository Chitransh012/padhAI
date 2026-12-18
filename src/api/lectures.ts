// Lecture API calls (see API.md). Talks to Tanish's API Gateway with the Cognito ID token.
// If amplify_outputs.json has no API URL yet, falls back to mock data so the app still works.
import { fetchAuthSession } from 'aws-amplify/auth'
import outputs from '../../amplify_outputs.json'
import type { CreateLectureBody, LectureDetail, LectureStatus, LectureSummary } from '../types/lecture.ts'
import { mockLectureDetails } from '../mock/lectures.ts'

export type PdfType = 'notes' | 'flashcards' | 'quiz'

/** A non-2xx response (or no login token → 401). */
export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export const isUnauthorized = (err: unknown) => err instanceof ApiError && err.status === 401

// ---------------------------------------------------------------------------
// API URL from amplify_outputs.json
// Expected (Tanish, amplify/backend.ts):
//   backend.addOutput({ custom: { API: { padhaiApi: { endpoint: api.url, region, apiName } } } })
// Also accepted: any entry under custom.API with an `endpoint`, or custom.apiUrl.
// ---------------------------------------------------------------------------
type CustomOutputs = {
  API?: Record<string, { endpoint?: unknown } | undefined>
  apiUrl?: unknown
}

function readApiUrl(): string | null {
  const custom = (outputs as { custom?: CustomOutputs }).custom
  const apis = custom?.API ?? {}
  const candidates = [apis.padhaiApi?.endpoint, ...Object.values(apis).map((a) => a?.endpoint), custom?.apiUrl]
  const url = candidates.find((c): c is string => typeof c === 'string' && c.startsWith('http'))
  return url ? url.replace(/\/+$/, '') : null
}

const API_URL = readApiUrl()

/** True while the backend API isn't deployed and mock data is used. */
export const usingMockApi = API_URL === null

if (usingMockApi) {
  console.warn(
    '[padhAI] No API URL in amplify_outputs.json (custom.API.padhaiApi.endpoint). Using mock lecture data until the backend API is deployed.',
  )
}

// ---------------------------------------------------------------------------
// Real requests
// ---------------------------------------------------------------------------
async function idToken(): Promise<string> {
  try {
    const token = (await fetchAuthSession()).tokens?.idToken?.toString()
    if (token) return token
  } catch {
    // fall through
  }
  throw new ApiError(401, 'Not signed in')
}

async function request<T>(method: 'GET' | 'POST' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Authorization: await idToken() }
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'Network error')
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    console.error(`[padhAI] ${method} ${path} → ${res.status}`, text)
    throw new ApiError(res.status, text || res.statusText)
  }
  // 204 No Content (DELETE) has no body to parse.
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

const enc = encodeURIComponent

// ---------------------------------------------------------------------------
// Mock fallback (keeps lectures created this session so the dashboard shows them)
// ---------------------------------------------------------------------------
const mockStore: LectureDetail[] = [...mockLectureDetails]
const fakeLatency = () => new Promise((r) => setTimeout(r, 450))
const toSummary = ({ lectureId, title, createdAt, status, fileType }: LectureSummary): LectureSummary => ({
  lectureId,
  title,
  createdAt,
  status,
  fileType,
})

// ---------------------------------------------------------------------------
// Public API (callers don't care whether it's real or mock)
// ---------------------------------------------------------------------------

/** POST /lectures — creates the record and starts processing. */
export async function createLecture(body: CreateLectureBody): Promise<{ lectureId: string }> {
  if (usingMockApi) {
    await fakeLatency()
    const lectureId = `mock_${crypto.randomUUID()}`
    mockStore.unshift({
      lectureId,
      title: body.title,
      createdAt: new Date().toISOString(),
      status: 'uploaded',
      fileType: body.fileType,
      mediaUrl: null,
      notes: null,
      flashcards: null,
      quiz: null,
      error: null,
    })
    return { lectureId }
  }
  return request<{ lectureId: string }>('POST', '/lectures', body)
}

/** GET /lectures */
export async function listLectures(): Promise<LectureSummary[]> {
  if (usingMockApi) {
    await fakeLatency()
    // Preview the empty state with /dashboard?demo=empty
    if (new URLSearchParams(window.location.search).get('demo') === 'empty') return []
    return mockStore.map(toSummary)
  }
  const list = await request<LectureSummary[]>('GET', '/lectures')
  if (!Array.isArray(list)) throw new ApiError(500, 'GET /lectures did not return a list')
  return list
}

/** GET /lectures/{id} — null when the lecture doesn't exist (404). */
export async function getLecture(id: string): Promise<LectureDetail | null> {
  if (usingMockApi) {
    await fakeLatency()
    return mockStore.find((l) => l.lectureId === id) ?? null
  }
  try {
    return await request<LectureDetail>('GET', `/lectures/${enc(id)}`)
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null
    throw err
  }
}

/** POST /lectures/{id}/retry — restart a failed lecture. 409 if it isn't "failed" (any more). */
export async function retryLecture(id: string): Promise<{ status: Extract<LectureStatus, 'generating' | 'transcribing' | 'failed'> }> {
  if (usingMockApi) {
    await fakeLatency()
    const lecture = mockStore.find((l) => l.lectureId === id)
    if (!lecture) throw new ApiError(404, 'Lecture not found')
    if (lecture.status !== 'failed') throw new ApiError(409, 'Only a failed lecture can be retried.')
    lecture.status = 'transcribing'
    lecture.error = null
    return { status: 'transcribing' }
  }
  return request('POST', `/lectures/${enc(id)}/retry`)
}

/** DELETE /lectures/{id} — removes the record and all its files. A 404 counts as done (already gone). */
export async function deleteLecture(id: string): Promise<void> {
  if (usingMockApi) {
    await fakeLatency()
    const i = mockStore.findIndex((l) => l.lectureId === id)
    if (i !== -1) mockStore.splice(i, 1)
    return
  }
  try {
    await request<void>('DELETE', `/lectures/${enc(id)}`)
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return
    throw err
  }
}

/** GET /lectures/{id}/pdf/{type} — a short-lived download URL. */
export async function getPdfUrl(id: string, type: PdfType): Promise<string> {
  if (usingMockApi) {
    await fakeLatency()
    throw new ApiError(503, 'PDF downloads need the real API')
  }
  const { url } = await request<{ url: string }>('GET', `/lectures/${enc(id)}/pdf/${type}`)
  return url
}

/** Longest question POST /lectures/{id}/ask accepts. */
export const ASK_MAX_CHARS = 500

/**
 * POST /lectures/{id}/ask — the AI tutor's plain-text answer (may contain "- " bullet lines).
 * Can take up to ~25 s. Errors: 400 bad question, 404 not found, 409 not ready,
 * 429 daily limit, 503 tutor busy, 500 server problem (see API.md).
 */
export async function askLecture(id: string, question: string): Promise<string> {
  if (usingMockApi) {
    await new Promise((r) => setTimeout(r, 1800))
    // Preview the error states with ?ask=429 / ?ask=503 / ?ask=500
    const demo = Number(new URLSearchParams(window.location.search).get('ask'))
    if (demo) throw new ApiError(demo, JSON.stringify({ message: `Mock ${demo}` }))
    return `Here's what the lecture says about that (mock answer):\n- The professor introduces the idea with an example first.\n- Then the key definition is given and revisited at the end.\n\nYou asked: “${question}”`
  }
  const { answer } = await request<{ answer: string }>('POST', `/lectures/${enc(id)}/ask`, { question })
  if (typeof answer !== 'string') throw new ApiError(500, 'POST /ask did not return an answer')
  return answer
}
