// Lecture API calls. For now these return mock data; swap the bodies for real
// API Gateway calls (see API.md) when the backend is ready. Callers won't change.
import type { LectureDetail, LectureSummary } from '../types/lecture.ts'
import { mockLectureDetails, mockLectures } from '../mock/lectures.ts'

const fakeLatency = () => new Promise((r) => setTimeout(r, 450))

/** GET /lectures */
export async function listLectures(): Promise<LectureSummary[]> {
  await fakeLatency()
  // Preview the empty state with /dashboard?demo=empty
  if (new URLSearchParams(window.location.search).get('demo') === 'empty') return []
  return mockLectures
}

/** GET /lectures/{id} */
export async function getLecture(id: string): Promise<LectureDetail | null> {
  await fakeLatency()
  return mockLectureDetails.find((l) => l.lectureId === id) ?? null
}
