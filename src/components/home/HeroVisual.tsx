import { useEffect, useState } from 'react'
import { Check, FileAudio, Layers, ListChecks, LoaderCircle, NotebookText } from 'lucide-react'

// The real lecture statuses from CLAUDE.md, in order (minus `failed`).
const STAGES = [
  { key: 'uploaded', label: 'Upload' },
  { key: 'transcribing', label: 'Transcribe' },
  { key: 'generating', label: 'Generate' },
  { key: 'ready', label: 'Ready' },
] as const

const badgeClass = {
  uploaded: 'badge badge-uploaded',
  transcribing: 'badge badge-transcribing',
  generating: 'badge badge-generating',
  ready: 'badge badge-ready',
}

// Fixed bar heights so the waveform looks like speech, not noise.
const BARS = [40, 65, 30, 80, 55, 90, 45, 70, 35, 85, 60, 50, 75, 40, 95, 55, 30, 70, 45, 80, 60, 35, 65, 50, 85, 40, 70, 55]

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return reduced
}

/** Decorative demo of a lecture moving through padhAI's pipeline. */
export function HeroVisual() {
  const reduced = usePrefersReducedMotion()
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (reduced) return
    const id = window.setInterval(() => setTick((t) => (t + 1) % STAGES.length), 2200)
    return () => window.clearInterval(id)
  }, [reduced])

  const stage = reduced ? STAGES.length - 1 : tick
  const current = STAGES[stage]
  const isReady = current.key === 'ready'
  const listening = current.key === 'transcribing'

  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-md lg:max-w-none">
      {/* glow behind the console */}
      <div className="absolute -inset-8 -z-10 rounded-full bg-brand-600/15 blur-3xl" />

      {/* Main console card */}
      <div className="card relative p-0 shadow-pop">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <FileAudio className="size-4 shrink-0 text-brand-400" strokeWidth={1.75} />
            <span className="truncate font-mono text-xs text-fg">DSA_Lecture_07.mp4</span>
          </div>
          <span className="font-mono text-xs text-fg-subtle tabular-nums">1:12:40</span>
        </div>

        {/* Waveform: animates while transcribing */}
        <div className="flex h-20 items-center gap-[3px] px-5">
          {BARS.map((h, i) => (
            <span
              key={i}
              className={`w-full rounded-full transition-colors duration-500 ${listening ? 'animate-wave bg-brand-500' : 'bg-line-strong'}`}
              style={{ height: `${h}%`, animationDelay: `${(i % 7) * 120}ms` }}
            />
          ))}
        </div>

        {/* Pipeline steps */}
        <ol className="grid grid-cols-4 border-t border-line">
          {STAGES.map((s, i) => {
            const done = i < stage || (isReady && i === stage)
            const active = i === stage && !isReady
            return (
              <li key={s.key} className="flex flex-col gap-2 border-l border-line px-3 py-3.5 first:border-l-0 sm:px-4">
                <span className={`font-mono text-[11px] tabular-nums ${active ? 'text-spark-400' : 'text-fg-subtle'}`}>
                  0{i + 1}
                </span>
                <span className="flex items-center gap-1.5 text-xs font-medium">
                  {done ? (
                    <Check className="size-3.5 text-success" strokeWidth={2.5} />
                  ) : active ? (
                    <LoaderCircle className="size-3.5 animate-spin text-spark-400" strokeWidth={2.5} />
                  ) : (
                    <span className="size-1.5 rounded-full bg-line-strong" />
                  )}
                  <span className={done || active ? 'text-fg' : 'text-fg-subtle'}>{s.label}</span>
                </span>
              </li>
            )
          })}
        </ol>

        {/* Outputs */}
        <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-4">
          <span className={badgeClass[current.key]}>{current.key}</span>
          <div className="flex gap-2">
            {[NotebookText, Layers, ListChecks].map((Icon, i) => (
              <span
                key={i}
                className={`grid size-8 place-items-center rounded-md border transition-all duration-500 ${
                  isReady ? 'border-brand-500/50 bg-brand-600/15 text-brand-300' : 'border-line text-fg-subtle opacity-50'
                }`}
                style={{ transitionDelay: isReady ? `${i * 100}ms` : '0ms' }}
              >
                <Icon className="size-4" strokeWidth={1.75} />
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Floating flashcard (paper) */}
      <div className="absolute -top-10 -right-3 hidden w-48 animate-float sm:block lg:-right-8">
        <div className="paper rotate-3 p-4 shadow-pop">
          <p className="font-mono text-[10px] tracking-widest text-spark-700 uppercase">Flashcard 04</p>
          <p className="mt-1.5 text-sm leading-snug font-medium">What is the time complexity of heapify?</p>
        </div>
      </div>

      {/* Floating quiz chip */}
      <div className="absolute -bottom-8 -left-3 hidden animate-float sm:block lg:-left-10" style={{ animationDelay: '-3s' }}>
        <div className="card flex items-center gap-3 px-4 py-3 shadow-pop">
          <span className="grid size-7 place-items-center rounded-sm bg-success/15">
            <Check className="size-4 text-success" strokeWidth={2.5} />
          </span>
          <div>
            <p className="font-mono text-[10px] tracking-widest text-fg-subtle uppercase">Quiz · Q 03/10</p>
            <p className="text-sm font-medium">O(n), correct!</p>
          </div>
        </div>
      </div>

      {/* Dashed connector from the console to the flashcard */}
      <svg className="absolute -top-4 right-40 hidden h-12 w-24 text-spark-500 sm:block" viewBox="0 0 96 48" fill="none">
        <path d="M2 46 V24 H94 V2" stroke="currentColor" strokeWidth="1.25" strokeDasharray="4 6" className="animate-flow" />
        <circle cx="2" cy="46" r="2.5" fill="currentColor" />
      </svg>
    </div>
  )
}
