import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, Layers, RotateCcw, Trophy, X } from 'lucide-react'
import type { QuizQuestion } from '../../types/lecture.ts'

const LETTERS = ['A', 'B', 'C', 'D']

function scoreMessage(pct: number) {
  if (pct === 100) return 'Perfect score! You’ve got this lecture down.'
  if (pct >= 80) return 'Great work. Review the ones you missed and you’re set.'
  if (pct >= 50) return 'Good start. Go through the flashcards, then try again.'
  return 'Worth another look. Read the notes, then give it another go.'
}

/** One question at a time; picking an option locks it in and shows the explanation. */
export function QuizView({ questions, onReviewFlashcards }: { questions: QuizQuestion[]; onReviewFlashcards: () => void }) {
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [answers, setAnswers] = useState<boolean[]>([])
  const [finished, setFinished] = useState(false)
  const nextRef = useRef<HTMLButtonElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)

  const q = questions[index]
  const total = questions.length
  const answered = picked !== null
  const isLast = index === total - 1

  // After answering, move focus to Next so keyboard users can continue straight away.
  useEffect(() => {
    if (answered) nextRef.current?.focus()
  }, [answered])

  function pick(i: number) {
    if (answered) return
    setPicked(i)
    setAnswers((a) => [...a, i === q.answerIndex])
  }

  function next() {
    if (isLast) {
      setFinished(true)
      window.setTimeout(() => headingRef.current?.focus(), 0)
      return
    }
    setIndex((n) => n + 1)
    setPicked(null)
    window.setTimeout(() => headingRef.current?.focus(), 0)
  }

  function restart() {
    setIndex(0)
    setPicked(null)
    setAnswers([])
    setFinished(false)
    window.setTimeout(() => headingRef.current?.focus(), 0)
  }

  if (finished) {
    const score = answers.filter(Boolean).length
    const pct = Math.round((score / total) * 100)
    const circumference = 2 * Math.PI * 52
    return (
      <div className="card mx-auto max-w-xl animate-card-in py-10 text-center">
        <div className="relative mx-auto size-36">
          <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden="true">
            <circle cx="60" cy="60" r="52" fill="none" strokeWidth="8" className="stroke-ink-800" />
            <circle
              cx="60"
              cy="60"
              r="52"
              fill="none"
              strokeWidth="8"
              strokeLinecap="round"
              className={pct >= 50 ? 'stroke-success' : 'stroke-spark-500'}
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - score / total)}
              style={{ transition: 'stroke-dashoffset 900ms var(--ease-out-soft)' }}
            />
          </svg>
          <div className="absolute inset-0 grid place-content-center">
            <span className="text-4xl font-semibold tabular-nums">{score}</span>
            <span className="font-mono text-xs text-fg-subtle">of {total}</span>
          </div>
        </div>
        <h2 ref={headingRef} tabIndex={-1} className="mt-6 flex items-center justify-center gap-2 text-2xl font-semibold outline-none">
          <Trophy className="size-6 text-warning" aria-hidden="true" />
          You scored {score} / {total}
        </h2>
        <p className="mx-auto mt-2 max-w-sm text-fg-muted">{scoreMessage(pct)}</p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <button type="button" className="btn btn-primary" onClick={restart}>
            <RotateCcw className="size-4" aria-hidden="true" />
            Try again
          </button>
          <button type="button" className="btn btn-secondary" onClick={onReviewFlashcards}>
            <Layers className="size-4" aria-hidden="true" />
            Review flashcards
          </button>
        </div>
      </div>
    )
  }

  const correct = answered && picked === q.answerIndex

  return (
    <div className="mx-auto max-w-2xl">
      {/* Progress */}
      <div className="flex items-center justify-between gap-4">
        <p className="font-mono text-sm text-fg-muted tabular-nums">
          Question <span className="text-fg">{index + 1}</span> / {total}
        </p>
        <p className="font-mono text-sm text-fg-muted tabular-nums">
          Score <span className="text-fg">{answers.filter(Boolean).length}</span>
        </p>
      </div>
      <div className="mt-3 flex gap-1" aria-hidden="true">
        {questions.map((_, i) => (
          <span
            key={i}
            className={`h-1 flex-1 rounded-full ${
              i < answers.length ? (answers[i] ? 'bg-success' : 'bg-danger') : i === index ? 'bg-brand-500' : 'bg-ink-800'
            }`}
          />
        ))}
      </div>

      <div key={index} className="card mt-5 animate-card-in sm:p-8">
        <h2 ref={headingRef} tabIndex={-1} className="text-lg leading-snug font-semibold outline-none sm:text-xl">
          {q.question}
        </h2>

        <ul className="mt-6 space-y-2.5">
          {q.options.map((option, i) => {
            const isAnswer = i === q.answerIndex
            const isPicked = i === picked
            const state = !answered ? 'idle' : isAnswer ? 'correct' : isPicked ? 'wrong' : 'dim'
            return (
              <li key={option}>
                <button
                  type="button"
                  onClick={() => pick(i)}
                  disabled={answered}
                  aria-pressed={isPicked}
                  className={`flex min-h-12 w-full items-center gap-3 rounded-md border px-4 py-3 text-left transition-colors ${
                    state === 'idle'
                      ? 'cursor-pointer border-line bg-ink-800 hover:border-brand-500/60 hover:bg-ink-700'
                      : state === 'correct'
                        ? 'border-success/60 bg-success/10'
                        : state === 'wrong'
                          ? 'border-danger/60 bg-danger/10'
                          : 'border-line bg-ink-800 opacity-60'
                  }`}
                >
                  <span
                    className={`grid size-7 shrink-0 place-items-center rounded-sm border font-mono text-xs ${
                      state === 'correct'
                        ? 'border-success bg-success text-ink-950'
                        : state === 'wrong'
                          ? 'border-danger bg-danger text-ink-950'
                          : 'border-line-strong text-fg-muted'
                    }`}
                  >
                    {state === 'correct' ? <Check className="size-4" strokeWidth={3} aria-hidden="true" />
                      : state === 'wrong' ? <X className="size-4" strokeWidth={3} aria-hidden="true" />
                      : LETTERS[i]}
                  </span>
                  <span className="flex-1">{option}</span>
                  {state === 'correct' && <span className="font-mono text-xs text-success">Correct answer</span>}
                  {state === 'wrong' && <span className="font-mono text-xs text-danger">Your answer</span>}
                </button>
              </li>
            )
          })}
        </ul>

        {/* Feedback */}
        <div role="status" aria-live="polite">
          {answered && (
            <div className={`mt-6 animate-card-in rounded-md border p-4 ${correct ? 'border-success/40 bg-success/5' : 'border-danger/40 bg-danger/5'}`}>
              <p className={`flex items-center gap-2 font-semibold ${correct ? 'text-success' : 'text-danger'}`}>
                {correct ? <Check className="size-4" aria-hidden="true" /> : <X className="size-4" aria-hidden="true" />}
                {correct ? 'Correct!' : `Not quite. The answer is ${LETTERS[q.answerIndex]}.`}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-fg-muted">{q.explanation}</p>
            </div>
          )}
        </div>

        <div className="mt-6 flex justify-end">
          <button ref={nextRef} type="button" className="btn btn-primary" onClick={next} disabled={!answered}>
            {isLast ? 'See my score' : 'Next question'}
            <ArrowRight className="size-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  )
}
