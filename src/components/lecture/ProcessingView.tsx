import { Link } from 'react-router-dom'
import { ArrowLeft, Check, LoaderCircle, RotateCcw, TriangleAlert } from 'lucide-react'
import type { LectureStatus } from '../../types/lecture.ts'
import { FormAlert } from '../form/FormAlert.tsx'

const STAGES = [
  { status: 'uploaded', label: 'Uploading', active: 'Your recording is safely uploaded. Processing starts in a moment.' },
  { status: 'transcribing', label: 'Transcribing', active: 'Listening to the lecture and turning speech into text.' },
  { status: 'generating', label: 'Generating', active: 'Writing your notes, flashcards and quiz from the transcript.' },
  { status: 'ready', label: 'Ready', active: 'All done.' },
] as const

/** Shown instead of the study tabs while a lecture is still being processed. */
export function ProcessingView({ status }: { status: Exclude<LectureStatus, 'ready' | 'failed'> }) {
  const current = STAGES.findIndex((s) => s.status === status)

  return (
    <section aria-labelledby="processing-heading" className="card relative isolate overflow-hidden sm:p-10">
      <div aria-hidden="true" className="bg-grid absolute inset-0 -z-10 opacity-40" />
      <p className="eyebrow">Processing</p>
      <h2 id="processing-heading" className="mt-3 text-2xl font-semibold">Your study material is on its way</h2>
      <p className="mt-2 max-w-lg text-fg-muted">
        This usually takes a few minutes, depending on the lecture’s length. You can leave this page; we’ll keep working.
      </p>

      <ol className="mt-10 grid gap-0 md:grid-cols-4">
        {STAGES.map((stage, i) => {
          const done = i < current
          const active = i === current
          return (
            <li
              key={stage.status}
              aria-current={active ? 'step' : undefined}
              className="relative flex gap-4 pb-8 last:pb-0 md:flex-col md:gap-3 md:pr-4 md:pb-0"
            >
              {/* connector line */}
              {i < STAGES.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`absolute top-10 bottom-0 left-[19px] w-px md:top-[19px] md:right-0 md:bottom-auto md:left-10 md:h-px md:w-auto ${
                    done ? 'bg-success' : 'bg-line'
                  }`}
                />
              )}
              <span
                className={`relative z-10 grid size-10 shrink-0 place-items-center rounded-full border ${
                  done
                    ? 'border-success bg-success/15 text-success'
                    : active
                      ? 'border-spark-500 bg-spark-500/15 text-spark-400 shadow-[0_0_20px_-4px_rgb(233_92_20/0.6)]'
                      : 'border-line bg-ink-900 text-fg-subtle'
                }`}
              >
                {done ? (
                  <Check className="size-5" strokeWidth={2.5} aria-hidden="true" />
                ) : active ? (
                  <LoaderCircle className="size-5 animate-spin" strokeWidth={2.25} aria-hidden="true" />
                ) : (
                  <span className="font-mono text-sm">{i + 1}</span>
                )}
              </span>
              <div className="pt-2 md:pt-0">
                <p className={`font-medium ${active ? 'text-fg' : done ? 'text-fg-muted' : 'text-fg-subtle'}`}>
                  {stage.label}
                  <span className="sr-only">{done ? ' (done)' : active ? ' (in progress)' : ' (not started)'}</span>
                </p>
                {active && <p className="mt-1 text-sm text-fg-muted">{stage.active}</p>}
              </div>
            </li>
          )
        })}
      </ol>

      <Link to="/dashboard" className="btn btn-secondary mt-10">
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to dashboard
      </Link>
    </section>
  )
}

type FailedProps = {
  error: string | null
  /** POST /lectures/{id}/retry. On success the page switches to the progress screen. */
  onRetry: () => void
  retrying: boolean
  /** The retry request itself failed. */
  retryError: string | null
}

export function FailedView({ error, onRetry, retrying, retryError }: FailedProps) {
  return (
    <section aria-labelledby="failed-heading" className="card border-danger/40 text-center sm:p-10">
      <span className="mx-auto grid size-14 place-items-center rounded-full border border-danger/50 bg-danger/10">
        <TriangleAlert className="size-7 text-danger" strokeWidth={1.75} aria-hidden="true" />
      </span>
      <h2 id="failed-heading" className="mt-5 text-2xl font-semibold">We couldn’t process this lecture</h2>
      <p role="alert" className="mx-auto mt-3 max-w-md text-fg-muted">
        {error ?? 'Something went wrong while processing your recording.'}
      </p>

      {retryError && (
        <div className="mx-auto mt-6 max-w-md text-left">
          <FormAlert tone="error">{retryError}</FormAlert>
        </div>
      )}

      <div className="mt-8 flex flex-col-reverse items-stretch justify-center gap-3 sm:flex-row sm:items-center">
        <Link to="/dashboard" className="btn btn-secondary">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Back to dashboard
        </Link>
        <button type="button" onClick={onRetry} disabled={retrying} aria-busy={retrying} className="btn btn-primary">
          {retrying ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <RotateCcw className="size-4" aria-hidden="true" />
          )}
          {retrying ? 'Restarting…' : 'Try again'}
        </button>
      </div>
    </section>
  )
}
