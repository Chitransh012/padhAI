import { useCallback, useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, RotateCcw, RotateCw } from 'lucide-react'
import type { Flashcard } from '../../types/lecture.ts'

/** Keys typed into these shouldn't trigger card shortcuts. */
function isInteractiveTarget(el: EventTarget | null) {
  if (!(el instanceof HTMLElement)) return false
  return !!el.closest('input, textarea, select, audio, video, [role="tab"], [contenteditable="true"]')
}

/**
 * One card at a time. Click/Space/Enter flips; ←/→ and the buttons move between cards.
 * Each card is keyed by index so a new card always starts on the question side.
 */
export function FlashcardsView({ cards }: { cards: Flashcard[] }) {
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const total = cards.length
  const card = cards[index]

  const go = useCallback(
    (delta: number) => {
      setIndex((i) => Math.min(total - 1, Math.max(0, i + delta)))
      setFlipped(false)
    },
    [total],
  )

  // Arrow keys work anywhere on the page; Space flips unless focus is on another control
  // (on the card itself, the button handles Space natively).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey || isInteractiveTarget(e.target)) return
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        go(1)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        go(-1)
      } else if (e.key === ' ' && !(e.target instanceof HTMLElement && e.target.closest('button, a'))) {
        e.preventDefault()
        setFlipped((f) => !f)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [go])

  return (
    <div className="mx-auto max-w-2xl">
      {/* Progress */}
      <div className="flex items-center justify-between gap-4">
        <p className="font-mono text-sm text-fg-muted tabular-nums" aria-live="polite" aria-atomic="true">
          <span className="sr-only">Card </span>
          <span className="text-fg">{index + 1}</span> / {total}
        </p>
        <div className="h-1 max-w-xs flex-1 overflow-hidden rounded-full bg-ink-800" aria-hidden="true">
          <div className="h-full origin-left rounded-full bg-brand-500 transition-transform duration-300" style={{ transform: `scaleX(${(index + 1) / total})` }} />
        </div>
      </div>

      {/* Card */}
      <button
        key={index}
        type="button"
        onClick={() => setFlipped((f) => !f)}
        aria-label={flipped ? `Answer: ${card.back}. Press to see the question.` : `Question: ${card.front}. Press to see the answer.`}
        data-flipped={flipped}
        className="flip mt-5 block h-72 w-full animate-card-in cursor-pointer rounded-xl text-left sm:h-80"
      >
        <span className="flip-inner block">
          <span className="flip-front paper flex flex-col p-6 shadow-pop sm:p-10">
            <span className="font-mono text-xs tracking-widest text-spark-700 uppercase">Question</span>
            <span className="flex flex-1 items-center justify-center text-center text-xl leading-snug font-semibold text-balance sm:text-2xl">
              {card.front}
            </span>
            <span className="flex items-center justify-center gap-1.5 text-xs text-on-paper-muted">
              <RotateCw className="size-3.5" aria-hidden="true" />
              Click or press Space to flip
            </span>
          </span>
          <span className="flip-back flex flex-col rounded-xl border border-brand-500/50 bg-ink-800 p-6 shadow-glow-brand sm:p-10">
            <span className="font-mono text-xs tracking-widest text-brand-300 uppercase">Answer</span>
            <span className="flex flex-1 items-center justify-center text-center text-lg leading-relaxed text-balance sm:text-xl">
              {card.back}
            </span>
            <span className="flex items-center justify-center gap-1.5 text-xs text-fg-muted">
              <RotateCw className="size-3.5" aria-hidden="true" />
              Flip back
            </span>
          </span>
        </span>
      </button>

      {/* Controls */}
      <div className="mt-6 flex items-center justify-between gap-3">
        <button type="button" className="btn btn-secondary" onClick={() => go(-1)} disabled={index === 0}>
          <ChevronLeft className="size-4" aria-hidden="true" />
          Previous
        </button>
        <button
          type="button"
          className="btn btn-ghost hidden sm:inline-flex"
          onClick={() => {
            setIndex(0)
            setFlipped(false)
          }}
          disabled={index === 0}
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          Start over
        </button>
        <button type="button" className="btn btn-primary" onClick={() => go(1)} disabled={index === total - 1}>
          Next
          <ChevronRight className="size-4" aria-hidden="true" />
        </button>
      </div>

      <p className="mt-5 hidden text-center font-mono text-xs text-fg-subtle sm:block">
        <kbd className="rounded-sm border border-line px-1.5 py-0.5">←</kbd>{' '}
        <kbd className="rounded-sm border border-line px-1.5 py-0.5">→</kbd> move ·{' '}
        <kbd className="rounded-sm border border-line px-1.5 py-0.5">Space</kbd> flip
      </p>
    </div>
  )
}
