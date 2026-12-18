import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  AudioLines,
  Check,
  Download,
  FileText,
  GraduationCap,
  Layers,
  ListChecks,
  MessageCircleQuestionMark,
  SendHorizontal,
  Sparkles,
  Upload,
  type LucideIcon,
} from 'lucide-react'
import { SiteHeader } from '../components/SiteHeader.tsx'
import { SiteFooter } from '../components/SiteFooter.tsx'
import { Reveal } from '../components/Reveal.tsx'
import { HeroVisual } from '../components/home/HeroVisual.tsx'
import { SignInOrDashboardLink } from '../components/SignInOrDashboardLink.tsx'

export default function Home() {
  return (
    <>
      <a href="#main" className="btn btn-primary btn-sm absolute top-2 left-2 z-50 -translate-y-20 focus:translate-y-0">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main">
        <Hero />
        <HowItWorks />
        <Features />
        <ClosingCta />
      </main>
      <SiteFooter />
    </>
  )
}

/* ------------------------------------------------------------------ */

const heroPoints = [
  'Audio or video, up to 4 hours',
  'Notes, flashcards & quiz',
  'Ask doubts about your lecture',
  'Download everything as PDF',
]

function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div aria-hidden="true" className="bg-grid absolute inset-0 -z-10 opacity-70" />
      <div className="page grid items-center gap-16 pt-16 pb-24 md:pt-24 lg:grid-cols-[1.05fr_1fr] lg:gap-12 lg:pb-32">
        <div>
          <p className="eyebrow animate-fade-up">AI lecture assistant</p>
          <h1
            className="mt-5 animate-fade-up text-4xl font-semibold sm:text-5xl lg:text-6xl"
            style={{ animationDelay: '80ms' }}
          >
            Turn any lecture into notes, quizzes <span className="text-brand-400">&amp;</span> your own AI tutor
          </h1>
          <p className="mt-6 max-w-xl animate-fade-up text-lg text-fg-muted" style={{ animationDelay: '160ms' }}>
            Upload your class recording and padhAI listens for you. Get clean notes, flashcards and a practice quiz,
            then ask any doubt and get answers from what your professor actually said.
          </p>

          <ul className="mt-8 space-y-2.5 animate-fade-up" style={{ animationDelay: '240ms' }}>
            {heroPoints.map((p) => (
              <li key={p} className="flex items-center gap-3 font-mono text-sm text-fg-muted">
                <span className="grid size-4 place-items-center rounded-sm border border-line-strong bg-ink-800">
                  <Check className="size-3 text-brand-400" strokeWidth={3} aria-hidden="true" />
                </span>
                {p}
              </li>
            ))}
          </ul>

          <div className="mt-10 flex flex-col gap-3 animate-fade-up sm:flex-row" style={{ animationDelay: '320ms' }}>
            <Link to="/signup" className="btn btn-primary btn-lg group">
              Get started
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </Link>
            <SignInOrDashboardLink className="btn btn-secondary btn-lg" />
          </div>
        </div>

        <div className="animate-fade-up" style={{ animationDelay: '400ms' }}>
          <HeroVisual />
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */

const steps: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: Upload,
    title: 'Upload',
    body: 'Drop in your lecture recording, audio or video, up to 2 GB or 4 hours. Processing starts on its own.',
  },
  {
    icon: AudioLines,
    title: 'AI listens',
    body: 'padhAI transcribes every word, then picks out the concepts, definitions and examples that matter.',
  },
  {
    icon: GraduationCap,
    title: 'Study',
    body: 'Read the notes, flip through flashcards, take the quiz and ask the AI tutor anything you didn’t get. Download it all for exam night.',
  },
]

function SectionHeading({ eyebrow, title, body }: { eyebrow: string; title: string; body: string }) {
  return (
    <Reveal className="mx-auto max-w-2xl text-center">
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-4 text-3xl font-semibold sm:text-4xl">{title}</h2>
      <p className="mt-4 text-fg-muted">{body}</p>
    </Reveal>
  )
}

function HowItWorks() {
  return (
    <section id="how-it-works" className="border-t border-line py-20 md:py-28">
      <div className="page">
        <SectionHeading
          eyebrow="How it works"
          title="From recording to revision in three steps"
          body="No buttons to press after upload. padhAI takes it from there."
        />

        <div className="relative mt-14">
          {/* Line with a travelling dot, connecting the steps (desktop) */}
          <div aria-hidden="true" className="absolute inset-x-[16.6%] top-0 hidden h-px overflow-x-clip bg-line md:block">
            <div className="h-full w-full animate-travel">
              <span className="absolute -top-[3px] left-0 size-[7px] rounded-[1px] bg-spark-500 shadow-[0_0_12px_2px_rgb(233_92_20/0.6)]" />
            </div>
          </div>

          <ol className="grid overflow-hidden rounded-lg border border-line md:grid-cols-3 md:rounded-none md:border-x-0 md:border-b-0 md:border-t-transparent">
            {steps.map((s, i) => (
              <Reveal
                as="li"
                key={s.title}
                delay={i * 100}
                className="relative border-line p-6 not-first:border-t md:border-l md:pt-10 md:not-first:border-t-0 md:first:border-l-0 lg:p-8 lg:pt-12"
              >
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-1/2 hidden size-2.5 -translate-1/2 rounded-[2px] border border-line-strong bg-ink-950 md:block"
                />
                <div className="flex items-center justify-between">
                  <span className="font-mono text-sm text-spark-400 tabular-nums">0{i + 1}</span>
                  <span className="grid size-11 place-items-center rounded-md border border-line bg-ink-900">
                    <s.icon className="size-5 text-brand-400" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                </div>
                <h3 className="mt-6 text-xl font-semibold">{s.title}</h3>
                <p className="mt-2 text-fg-muted">{s.body}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */

function Features() {
  return (
    <section id="features" className="border-t border-line py-20 md:py-28">
      <div className="page">
        <SectionHeading
          eyebrow="Features"
          title="Everything you need to revise one lecture"
          body="Made from what your professor actually said, not a generic textbook summary."
        />

        <div className="mt-14 grid gap-4 md:grid-cols-2 md:gap-6">
          <FeatureCard
            icon={FileText}
            label="01"
            title="Smart notes"
            body="Structured notes with headings, key terms and examples, instead of a wall of transcript."
            delay={0}
          >
            <NotesDemo />
          </FeatureCard>
          <FeatureCard
            icon={Layers}
            label="02"
            title="Flip flashcards"
            body="Question-and-answer cards made from your lecture. Tap to flip, test yourself, repeat."
            delay={100}
          >
            <FlashcardDemo />
          </FeatureCard>
          <FeatureCard
            icon={ListChecks}
            label="03"
            title="Practice quiz"
            body="Multiple-choice questions on what was taught, so you know what you've really understood."
            delay={0}
          >
            <QuizDemo />
          </FeatureCard>
          <FeatureCard
            icon={Download}
            label="04"
            title="PDF downloads"
            body="Save your notes, flashcards and quiz as PDFs. Print them or study offline."
            delay={100}
          >
            <PdfDemo />
          </FeatureCard>
          <FeatureCard
            icon={MessageCircleQuestionMark}
            label="05"
            title="Ask your doubts"
            body="Didn't get a concept? Ask the AI tutor. It answers from your lecture's own transcript and notes, and tells you when the lecture didn't cover it."
            delay={0}
            wide
          >
            <AskDemo />
          </FeatureCard>
        </div>
      </div>
    </section>
  )
}

function FeatureCard({
  icon: Icon,
  label,
  title,
  body,
  delay,
  wide = false,
  children,
}: {
  icon: LucideIcon
  label: string
  title: string
  body: string
  delay: number
  /** Spans both columns on md+, with the demo beside the text. */
  wide?: boolean
  children: ReactNode
}) {
  return (
    <Reveal
      delay={delay}
      className={`card flex flex-col gap-6 transition-colors hover:border-line-strong lg:p-8 ${
        wide ? 'md:col-span-2 md:flex-row md:items-center md:gap-10 lg:gap-14' : ''
      }`}
    >
      <div className={`flex items-start justify-between gap-4 ${wide ? 'md:flex-1' : ''}`}>
        <div>
          <span className="font-mono text-xs text-fg-subtle tabular-nums">{label}</span>
          <h3 className="mt-2 text-xl font-semibold">{title}</h3>
          <p className="mt-2 max-w-sm text-fg-muted">{body}</p>
        </div>
        <span className="grid size-11 shrink-0 place-items-center rounded-md border border-line bg-ink-800">
          <Icon className="size-5 text-brand-400" strokeWidth={1.75} aria-hidden="true" />
        </span>
      </div>
      <div className={wide ? 'md:flex-1' : 'mt-auto'}>{children}</div>
    </Reveal>
  )
}

/* Small illustrative demos inside the feature cards */

function NotesDemo() {
  return (
    <div aria-hidden="true" className="rounded-md border border-line bg-ink-950 p-4">
      <p className="font-mono text-[11px] tracking-widest text-spark-400 uppercase">2.1 Binary heaps</p>
      <div className="mt-3 space-y-2">
        {['w-11/12', 'w-4/5', 'w-2/3'].map((w) => (
          <div key={w} className="flex items-center gap-2">
            <span className="size-1 shrink-0 rounded-full bg-brand-400" />
            <span className={`h-2 rounded-full bg-line ${w}`} />
          </div>
        ))}
      </div>
      <p className="mt-3 inline-block rounded-sm border border-line px-2 py-1 font-mono text-[11px] text-fg-muted">
        Key term · heap property
      </p>
    </div>
  )
}

function FlashcardDemo() {
  const [flipped, setFlipped] = useState(false)
  return (
    <button
      type="button"
      onClick={() => setFlipped((f) => !f)}
      aria-pressed={flipped}
      aria-label={flipped ? 'Flashcard answer: O(n). Press to see the question.' : 'Flashcard question: time complexity of building a heap. Press to see the answer.'}
      className="flip block h-28 w-full cursor-pointer rounded-md text-left"
      data-flipped={flipped}
    >
      <div className="flip-inner">
        <div className="flip-front paper flex flex-col justify-between rounded-md! p-4">
          <span className="font-mono text-[11px] tracking-widest text-spark-700 uppercase">Question</span>
          <span className="font-medium">Time complexity of building a heap?</span>
          <span className="font-mono text-[11px] text-on-paper-muted">Tap to flip ↻</span>
        </div>
        <div className="flip-back flex flex-col justify-between rounded-md border border-brand-500/50 bg-brand-600/15 p-4">
          <span className="font-mono text-[11px] tracking-widest text-brand-300 uppercase">Answer</span>
          <span className="text-lg font-semibold">O(n)</span>
          <span className="text-xs text-fg-muted">Bottom-up heapify, not n × log n</span>
        </div>
      </div>
    </button>
  )
}

function QuizDemo() {
  const options = [
    { text: 'O(log n)', state: 'idle' },
    { text: 'O(n)', state: 'correct' },
    { text: 'O(n log n)', state: 'idle' },
  ] as const
  return (
    <div aria-hidden="true" className="space-y-2">
      <p className="font-mono text-[11px] text-fg-subtle">Q 03 / 10</p>
      {options.map((o, i) => (
        <div
          key={o.text}
          className={`flex items-center justify-between rounded-md border px-3 py-2 text-sm ${
            o.state === 'correct' ? 'border-success/60 bg-success/10 text-fg' : 'border-line text-fg-muted'
          }`}
        >
          <span>
            <span className="mr-2 font-mono text-xs text-fg-subtle">{String.fromCharCode(65 + i)}</span>
            {o.text}
          </span>
          {o.state === 'correct' && (
            <span className="flex items-center gap-1 font-mono text-xs text-success">
              <Check className="size-3.5" strokeWidth={2.5} /> Correct
            </span>
          )}
        </div>
      ))}
    </div>
  )
}

function PdfDemo() {
  return (
    <div aria-hidden="true" className="grid grid-cols-3 gap-2">
      {['notes', 'flashcards', 'quiz'].map((name) => (
        <div key={name} className="group/pdf rounded-md border border-line bg-ink-950 p-3 transition-colors hover:border-brand-500/60">
          <div className="relative mx-auto h-14 w-11 rounded-sm bg-paper">
            <span className="absolute top-0 right-0 size-3 rounded-bl-sm bg-paper-line" />
            <span className="absolute bottom-2 left-1.5 rounded-[2px] bg-spark-500 px-1 font-mono text-[8px] font-medium text-ink-950">
              PDF
            </span>
          </div>
          <p className="mt-2 truncate text-center font-mono text-[11px] text-fg-muted">{name}.pdf</p>
        </div>
      ))}
    </div>
  )
}

function AskDemo() {
  return (
    <div aria-hidden="true" className="rounded-md border border-line bg-ink-950 p-4">
      <div className="flex justify-end">
        <p className="max-w-[85%] rounded-lg rounded-br-sm border border-brand-500/40 bg-brand-600/15 px-3 py-2 text-sm">
          Why is building a heap O(n), not O(n log n)?
        </p>
      </div>
      <p className="mt-3 flex items-center gap-1.5 font-mono text-[11px] tracking-widest text-fg-subtle uppercase">
        <Sparkles className="size-3 text-spark-400" />
        padhAI tutor
      </p>
      <div className="mt-1.5 max-w-[92%] rounded-lg rounded-tl-sm border border-line bg-ink-800 px-3 py-2.5 text-sm">
        <p>In the lecture, the professor explains it with the tree's shape:</p>
        <ul className="mt-1.5 space-y-1 text-fg-muted">
          {['Half the nodes are leaves and never move', 'Only a few nodes sift down the full height', 'So the total work adds up to about 2n'].map((t) => (
            <li key={t} className="flex gap-2">
              <span className="mt-2 size-1 shrink-0 rounded-full bg-brand-400" />
              {t}
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-4 flex items-center gap-2 rounded-md border border-line bg-ink-800 py-1.5 pr-1.5 pl-3">
        <span className="flex-1 truncate text-sm text-fg-subtle">Ask a doubt about this lecture…</span>
        <span className="grid size-8 place-items-center rounded-md bg-brand-600 text-white">
          <SendHorizontal className="size-4" />
        </span>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */

function ClosingCta() {
  return (
    <section className="relative overflow-hidden border-t border-line">
      <div aria-hidden="true" className="bg-grid absolute inset-0 -z-10" />
      <Reveal className="page flex flex-col items-center py-24 text-center md:py-32">
        <p className="eyebrow">Your next lecture</p>
        <h2 className="mt-4 max-w-2xl text-3xl font-semibold sm:text-5xl">Stop rewinding. Start revising.</h2>
        <p className="mt-4 max-w-md text-fg-muted">Create an account and upload your first lecture. padhAI does the rest.</p>
        <div className="mt-10 flex w-full flex-col justify-center gap-3 sm:w-auto sm:flex-row">
          <Link to="/signup" className="btn btn-primary btn-lg">
            Get started
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <SignInOrDashboardLink className="btn btn-secondary btn-lg" />
        </div>
      </Reveal>
    </section>
  )
}
