import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { Clock, LoaderCircle, MessageCircleQuestionMark, RotateCcw, SendHorizontal, Sparkles, Trash2, TriangleAlert } from 'lucide-react'
import { ASK_MAX_CHARS } from '../../api/lectures.ts'
import type { Notes } from '../../types/lecture.ts'
import type { ChatError, ChatMessage, LectureChat } from './useLectureChat.ts'

/** Ask AI tab: a simple chat with the AI tutor about this one lecture (POST /lectures/{id}/ask). */
export function AskView({ chat, notes }: { chat: LectureChat; notes: Notes }) {
  const { messages, busy, ask, retry, clear } = chat
  const [draft, setDraft] = useState('')
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const logRef = useRef<HTMLDivElement>(null)

  // Keep the newest message in view (scrolls the chat box only, never the page).
  const last = messages.at(-1)
  const firstScroll = useRef(true)
  useEffect(() => {
    const el = logRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: firstScroll.current ? 'auto' : 'smooth' })
    firstScroll.current = false
  }, [messages.length, last?.state])

  const question = draft.trim()
  const canSend = question.length > 0 && !busy

  function submit(e?: FormEvent) {
    e?.preventDefault()
    if (!canSend) return
    ask(question)
    setDraft('')
    inputRef.current?.focus()
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      submit()
    }
  }

  function pickSuggestion(text: string) {
    if (busy) return
    ask(text)
  }

  return (
    <section aria-labelledby="ask-heading" className="card flex flex-col overflow-hidden p-0">
      <header className="flex items-center justify-between gap-4 border-b border-line px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-md border border-line bg-ink-800">
            <Sparkles className="size-4 text-brand-400" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id="ask-heading" className="font-semibold">AI tutor</h2>
            <p className="text-xs text-fg-subtle">Answers only from this lecture’s transcript and notes.</p>
          </div>
        </div>
        {messages.length > 0 && (
          <button type="button" onClick={clear} disabled={busy} className="btn btn-ghost btn-sm shrink-0">
            <Trash2 className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">Clear chat</span>
            <span className="sr-only sm:hidden">Clear chat</span>
          </button>
        )}
      </header>

      <div
        ref={logRef}
        role="log"
        aria-live="polite"
        aria-label="Conversation with the AI tutor"
        className="h-[min(60vh,32rem)] space-y-6 overflow-y-auto px-4 py-6 sm:px-5"
      >
        {messages.length === 0 ? (
          <EmptyChat suggestions={suggestionsFrom(notes)} onPick={pickSuggestion} disabled={busy} />
        ) : (
          messages.map((m) => <Message key={m.id} message={m} onRetry={() => retry(m.id)} retryDisabled={busy} />)
        )}
      </div>

      <form onSubmit={submit} className="border-t border-line p-3 sm:p-4">
        <label htmlFor="ask-input" className="sr-only">
          Your question about this lecture
        </label>
        <div className="flex items-end gap-2">
          <textarea
            id="ask-input"
            ref={inputRef}
            rows={2}
            maxLength={ASK_MAX_CHARS}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Ask a doubt about this lecture…"
            aria-describedby="ask-hint"
            className="input min-w-0 flex-1 resize-none py-2.5 leading-6"
          />
          <button type="submit" disabled={!canSend} aria-busy={busy} className="btn btn-primary shrink-0 px-3.5 sm:px-4.5">
            {busy ? (
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <SendHorizontal className="size-4" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{busy ? 'Asking…' : 'Ask'}</span>
            <span className="sr-only sm:hidden">{busy ? 'Asking…' : 'Ask'}</span>
          </button>
        </div>
        <div id="ask-hint" className="mt-2 flex justify-between gap-4 font-mono text-[11px] text-fg-subtle">
          <span className="hidden sm:inline">Enter to send · Shift + Enter for a new line</span>
          <span className="sm:hidden">One question at a time</span>
          <span className={`tabular-nums ${draft.length >= ASK_MAX_CHARS ? 'text-spark-400' : ''}`}>
            {draft.length}/{ASK_MAX_CHARS}
          </span>
        </div>
      </form>
    </section>
  )
}

/** Starter questions built from the lecture's own notes. */
function suggestionsFrom(notes: Notes): string[] {
  const list: string[] = []
  const heading = notes.sections[0]?.heading
  const term = notes.keyTerms[0]?.term
  if (heading) list.push(`Explain “${heading}” in simple words`)
  if (term) list.push(`What does “${term}” mean? Give an example.`)
  list.push('What are the most important points to revise for the exam?')
  return list.map((q) => q.slice(0, ASK_MAX_CHARS))
}

function EmptyChat({ suggestions, onPick, disabled }: { suggestions: string[]; onPick: (q: string) => void; disabled: boolean }) {
  return (
    <div className="flex h-full flex-col items-center justify-center text-center">
      <span className="grid size-12 place-items-center rounded-full border border-line bg-ink-800">
        <MessageCircleQuestionMark className="size-6 text-brand-400" strokeWidth={1.5} aria-hidden="true" />
      </span>
      <h3 className="mt-4 text-lg font-semibold">Stuck on something?</h3>
      <p className="mt-1 max-w-sm text-sm text-fg-muted">
        Ask a doubt and padhAI answers from what was actually said in this lecture.
      </p>
      <ul className="mt-6 flex w-full max-w-md flex-col gap-2">
        {suggestions.map((s) => (
          <li key={s}>
            <button
              type="button"
              onClick={() => onPick(s)}
              disabled={disabled}
              className="btn btn-secondary btn-sm h-auto w-full justify-start py-2.5 text-left leading-snug"
            >
              <Sparkles className="size-3.5 shrink-0 text-spark-400" aria-hidden="true" />
              {s}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Message({ message, onRetry, retryDisabled }: { message: ChatMessage; onRetry: () => void; retryDisabled: boolean }) {
  return (
    <div className="space-y-3 animate-card-in">
      <div className="flex justify-end">
        <p className="max-w-[85%] rounded-lg rounded-br-sm border border-brand-500/40 bg-brand-600/15 px-4 py-2.5 break-words whitespace-pre-wrap">
          <span className="sr-only">You asked: </span>
          {message.question}
        </p>
      </div>

      <div className="max-w-[92%]">
        <p className="mb-1.5 flex items-center gap-1.5 font-mono text-[11px] tracking-widest text-fg-subtle uppercase">
          <Sparkles className="size-3 text-spark-400" aria-hidden="true" />
          padhAI tutor
        </p>
        {message.state === 'pending' && <Thinking />}
        {message.state === 'answered' && (
          <div className="rounded-lg rounded-tl-sm border border-line bg-ink-800 px-4 py-3 break-words">
            <AnswerText text={message.answer} />
          </div>
        )}
        {message.state === 'failed' && <FailedAnswer error={message.error} onRetry={onRetry} retryDisabled={retryDisabled} />}
      </div>
    </div>
  )
}

/** Loading bubble with a seconds counter: answers can take up to ~25 s. */
function Thinking() {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => window.clearInterval(id)
  }, [])
  return (
    <div role="status" className="rounded-lg rounded-tl-sm border border-spark-500/30 bg-spark-500/5 px-4 py-3">
      <p className="flex items-center gap-2 text-sm text-fg">
        <LoaderCircle className="size-4 animate-spin text-spark-400" aria-hidden="true" />
        {seconds < 8 ? 'Reading the lecture…' : seconds < 18 ? 'Working out an answer…' : 'Almost there…'}
        <span className="ml-auto font-mono text-xs text-fg-subtle tabular-nums" aria-hidden="true">
          {seconds}s
        </span>
      </p>
      <p className="mt-1 text-xs text-fg-subtle">Answers can take up to 25 seconds.</p>
    </div>
  )
}

const failures: Record<ChatError, { title: string; body: string; retry: boolean; tone: 'warn' | 'error' }> = {
  limit: {
    title: 'Daily limit reached',
    body: 'You’ve used all 30 questions for today. Your limit resets at midnight (India time). Until then, your notes, flashcards and quiz are all still here.',
    retry: false,
    tone: 'warn',
  },
  busy: {
    title: 'The AI tutor is busy',
    body: 'Lots of students are asking right now. Wait a minute, then try again. This question wasn’t counted.',
    retry: true,
    tone: 'warn',
  },
  notReady: {
    title: 'Not ready yet',
    body: 'This lecture is still being processed. Refresh the page in a moment.',
    retry: false,
    tone: 'error',
  },
  notFound: {
    title: 'Lecture not found',
    body: 'This lecture no longer exists. It may have been deleted.',
    retry: false,
    tone: 'error',
  },
  invalid: {
    title: 'Couldn’t send that question',
    body: `Questions need to be between 1 and ${ASK_MAX_CHARS} characters. Edit it and send it again.`,
    retry: false,
    tone: 'error',
  },
  other: {
    title: 'Couldn’t get an answer',
    body: 'Something went wrong on our side or with your connection. Please try again.',
    retry: true,
    tone: 'error',
  },
}

function FailedAnswer({ error, onRetry, retryDisabled }: { error: ChatError; onRetry: () => void; retryDisabled: boolean }) {
  const f = failures[error]
  const Icon = error === 'limit' || error === 'busy' ? Clock : TriangleAlert
  const color = f.tone === 'warn' ? 'border-warning/40 bg-warning/5 text-warning' : 'border-danger/40 bg-danger/5 text-danger'
  return (
    <div role="alert" className={`rounded-lg rounded-tl-sm border px-4 py-3 ${color}`}>
      <p className="flex items-center gap-2 text-sm font-medium">
        <Icon className="size-4 shrink-0" aria-hidden="true" />
        {f.title}
      </p>
      <p className="mt-1 text-sm text-fg-muted">{f.body}</p>
      {f.retry && (
        <button type="button" onClick={onRetry} disabled={retryDisabled} className="btn btn-secondary btn-sm mt-3">
          <RotateCcw className="size-3.5" aria-hidden="true" />
          Retry
        </button>
      )}
    </div>
  )
}

/** Plain-text answer: blank lines split paragraphs, "- " lines become a bullet list. */
function AnswerText({ text }: { text: string }) {
  const blocks: ReactNode[] = []
  let bullets: string[] = []
  const flush = () => {
    if (!bullets.length) return
    blocks.push(
      <ul key={`ul-${blocks.length}`} className="space-y-1.5">
        {bullets.map((b, i) => (
          <li key={i} className="flex gap-2.5">
            <span className="mt-2.5 size-1 shrink-0 rounded-full bg-brand-400" aria-hidden="true" />
            <span>{b}</span>
          </li>
        ))}
      </ul>,
    )
    bullets = []
  }
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    const bullet = /^[-•*]\s+(.*)$/.exec(line)
    if (bullet) {
      bullets.push(bullet[1])
      continue
    }
    flush()
    if (line) blocks.push(<p key={`p-${blocks.length}`}>{line}</p>)
  }
  flush()
  return <div className="space-y-2.5 text-[15px] leading-relaxed text-fg">{blocks}</div>
}
