// Types for the API in API.md. Keep these in sync with that file.

export type LectureStatus = 'uploaded' | 'transcribing' | 'generating' | 'ready' | 'failed'
export type FileType = 'audio' | 'video'

/** GET /lectures → LectureSummary[] */
export type LectureSummary = {
  lectureId: string
  title: string
  /** ISO 8601 date-time */
  createdAt: string
  status: LectureStatus
  fileType: FileType
}

export type Notes = {
  summary: string
  sections: { heading: string; points: string[] }[]
  keyTerms: { term: string; meaning: string }[]
}

export type Flashcard = { front: string; back: string }

export type QuizQuestion = {
  question: string
  /** Always 4 options */
  options: [string, string, string, string]
  answerIndex: 0 | 1 | 2 | 3
  explanation: string
}

/**
 * GET /lectures/{id}
 * API.md doesn't say which fields are empty before the lecture is ready.
 * Assumption: notes / flashcards / quiz are null until `ready`, error is null unless `failed`.
 */
export type LectureDetail = LectureSummary & {
  mediaUrl: string | null
  notes: Notes | null
  flashcards: Flashcard[] | null
  quiz: QuizQuestion[] | null
  error: string | null
}

/** POST /lectures body */
export type CreateLectureBody = {
  title: string
  fileKey: string
  fileType: FileType
  sizeBytes: number
  durationSec: number | null
}
