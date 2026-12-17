import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, FileAudio, FileVideo, LoaderCircle, RotateCcw, Trash2 } from 'lucide-react'
import type { LectureStatus, LectureSummary } from '../../types/lecture.ts'
import { StatusBadge } from './StatusBadge.tsx'
import { isProcessing } from '../../lib/lecture-status.ts'
import { formatLectureDate } from '../../lib/format.ts'
import { restartLecture } from '../../lib/retry-lecture.ts'
import { useSignInAgain } from '../../auth/useSignInAgain.ts'

const statusLine: Record<LectureStatus, string> = {
  uploaded: 'Upload received. Processing starts shortly.',
  transcribing: 'Turning the recording into text…',
  generating: 'Writing your notes, flashcards and quiz…',
  ready: 'Notes, flashcards and quiz are ready.',
  failed: 'Something went wrong while processing.',
}

const actionLabel: Record<LectureStatus, string> = {
  uploaded: 'View progress',
  transcribing: 'View progress',
  generating: 'View progress',
  ready: 'Open lecture',
  failed: 'See what went wrong',
}

type Props = {
  lecture: LectureSummary
  /** Retry worked: the card's new status (the page keeps refreshing from there). */
  onStatusChange: (lectureId: string, status: LectureStatus) => void
  /** Reload the list (e.g. the lecture changed elsewhere). */
  onRefresh: () => void
  onDeleteClick: (lecture: LectureSummary) => void
}

/**
 * One lecture in the "My lectures" grid. The title link is stretched over the whole card
 * (so the card opens /lecture/:id), and the Delete / Try again buttons sit above it, so
 * clicking them never opens the lecture. (A <button> inside an <a> isn't valid HTML.)
 */
export function LectureCard({ lecture, onStatusChange, onRefresh, onDeleteClick }: Props) {
  const { lectureId, title, createdAt, status, fileType } = lecture
  const signInAgain = useSignInAgain()
  const [retrying, setRetrying] = useState(false)
  const [retryError, setRetryError] = useState<string | null>(null)
  const FileIcon = fileType === 'video' ? FileVideo : FileAudio
  const ready = status === 'ready'
  const failed = status === 'failed'

  async function tryAgain() {
    setRetrying(true)
    setRetryError(null)
    const outcome = await restartLecture(lectureId)
    setRetrying(false)
    if (outcome.kind === 'started') onStatusChange(lectureId, outcome.status)
    else if (outcome.kind === 'unauthorized') void signInAgain()
    else if (outcome.kind === 'stale') onRefresh()
    else {
      setRetryError(outcome.message)
      if (outcome.refresh) onRefresh()
    }
  }

  return (
    <article
      className="card card-interactive group relative flex h-full flex-col has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-brand-500"
      aria-busy={retrying}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className={`grid size-11 shrink-0 place-items-center rounded-md border ${
            ready ? 'border-brand-500/40 bg-brand-600/15 text-brand-300' : 'border-line bg-ink-800 text-fg-muted'
          }`}
        >
          <FileIcon className="size-5" strokeWidth={1.75} aria-hidden="true" />
          <span className="sr-only">{fileType === 'video' ? 'Video' : 'Audio'} lecture</span>
        </span>
        <div className="flex items-center gap-1">
          <StatusBadge status={status} />
          {/* Always visible on touch screens; on a mouse device it appears on hover or keyboard focus. */}
          <button
            type="button"
            onClick={() => onDeleteClick(lecture)}
            aria-label={`Delete “${title}”`}
            title="Delete lecture"
            className="btn btn-ghost relative z-10 -mr-2 size-11 shrink-0 p-0 hover:text-danger pointer-fine:size-9 pointer-fine:min-h-0 pointer-fine:opacity-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:opacity-100"
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <h3 className="mt-5 text-lg leading-snug font-semibold [overflow-wrap:anywhere]">
        <Link
          to={`/lecture/${lectureId}`}
          className="after:absolute after:inset-0 after:rounded-lg after:content-[''] focus-visible:outline-none"
        >
          {title}
        </Link>
      </h3>
      <p className="mt-1 font-mono text-xs text-fg-subtle">
        <time dateTime={createdAt}>{formatLectureDate(createdAt)}</time>
        <span aria-hidden="true"> · </span>
        {fileType === 'video' ? 'Video' : 'Audio'}
      </p>

      <div className="mt-auto space-y-3 pt-5">
        {!ready && <p className={`text-sm ${failed ? 'text-danger' : 'text-fg-muted'}`}>{statusLine[status]}</p>}
        {retryError && (
          <p role="alert" className="text-sm text-danger">{retryError}</p>
        )}
        <div className="flex items-center justify-between gap-3">
          {failed && (
            <button
              type="button"
              onClick={() => void tryAgain()}
              disabled={retrying}
              aria-busy={retrying}
              className="btn btn-secondary btn-sm relative z-10"
            >
              {retrying ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <RotateCcw className="size-4" aria-hidden="true" />
              )}
              {retrying ? 'Restarting…' : 'Try again'}
            </button>
          )}
          <span
            aria-hidden="true"
            className={`flex flex-1 items-center gap-2 text-sm font-medium ${failed ? 'justify-end' : 'justify-between'} ${
              ready ? 'text-brand-400' : 'text-fg-muted group-hover:text-fg'
            }`}
          >
            {actionLabel[status]}
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
          </span>
        </div>
      </div>

      {/* Indeterminate progress line while the lecture is being processed */}
      {isProcessing(status) && (
        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden rounded-b-lg">
          <span className="block h-full w-full animate-shimmer bg-[linear-gradient(90deg,transparent,var(--color-spark-500),transparent)] bg-[length:50%_100%] bg-no-repeat" />
        </span>
      )}
    </article>
  )
}
