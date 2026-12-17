import { Link } from 'react-router-dom'
import { ArrowRight, FileAudio, FileVideo } from 'lucide-react'
import type { LectureStatus, LectureSummary } from '../../types/lecture.ts'
import { StatusBadge } from './StatusBadge.tsx'
import { isProcessing } from '../../lib/lecture-status.ts'

const dateFormat = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

const statusLine: Record<LectureStatus, string> = {
  uploaded: 'Upload received. Processing starts shortly.',
  transcribing: 'Turning the recording into text…',
  generating: 'Writing your notes, flashcards and quiz…',
  ready: 'Notes, flashcards and quiz are ready.',
  failed: 'Something went wrong while processing.',
}

/** One lecture in the "My lectures" grid. Only ready lectures are clickable. */
export function LectureCard({ lecture }: { lecture: LectureSummary }) {
  const { lectureId, title, createdAt, status, fileType } = lecture
  const FileIcon = fileType === 'video' ? FileVideo : FileAudio
  const ready = status === 'ready'

  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span
          className={`grid size-11 shrink-0 place-items-center rounded-md border ${
            ready ? 'border-brand-500/40 bg-brand-600/15 text-brand-300' : 'border-line bg-ink-800 text-fg-muted'
          }`}
        >
          <FileIcon className="size-5" strokeWidth={1.75} aria-hidden="true" />
          <span className="sr-only">{fileType === 'video' ? 'Video' : 'Audio'} lecture</span>
        </span>
        <StatusBadge status={status} />
      </div>

      <h3 className="mt-5 text-lg leading-snug font-semibold [overflow-wrap:anywhere]">{title}</h3>
      <p className="mt-1 font-mono text-xs text-fg-subtle">
        <time dateTime={createdAt}>{dateFormat.format(new Date(createdAt))}</time>
        <span aria-hidden="true"> · </span>
        {fileType === 'video' ? 'Video' : 'Audio'}
      </p>

      <div className="mt-auto pt-5">
        {ready ? (
          <span className="flex items-center justify-between text-sm font-medium text-brand-400">
            Open lecture
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </span>
        ) : (
          <p className={`text-sm ${status === 'failed' ? 'text-danger' : 'text-fg-muted'}`}>{statusLine[status]}</p>
        )}
      </div>

      {/* Indeterminate progress line while the lecture is being processed */}
      {isProcessing(status) && (
        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden rounded-b-lg">
          <span className="block h-full w-full animate-shimmer bg-[linear-gradient(90deg,transparent,var(--color-spark-500),transparent)] bg-[length:50%_100%] bg-no-repeat" />
        </span>
      )}
    </>
  )

  const base = 'card relative flex h-full flex-col'

  return ready ? (
    <Link to={`/lecture/${lectureId}`} className={`${base} card-interactive group`}>
      {body}
    </Link>
  ) : (
    <article className={base}>
      {body}
    </article>
  )
}
