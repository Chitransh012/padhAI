import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, FileQuestion, Layers, ListChecks, NotebookText } from 'lucide-react'
import { AppHeader } from '../components/AppHeader.tsx'
import { LectureHeader } from '../components/lecture/LectureHeader.tsx'
import { MediaPlayer } from '../components/lecture/MediaPlayer.tsx'
import { Tabs, type TabItem } from '../components/lecture/Tabs.tsx'
import { NotesView } from '../components/lecture/NotesView.tsx'
import { FlashcardsView } from '../components/lecture/FlashcardsView.tsx'
import { QuizView } from '../components/lecture/QuizView.tsx'
import { Downloads } from '../components/lecture/Downloads.tsx'
import { FailedView, ProcessingView } from '../components/lecture/ProcessingView.tsx'
import { FormAlert } from '../components/form/FormAlert.tsx'
import { getLecture, isUnauthorized } from '../api/lectures.ts'
import { useSignInAgain } from '../auth/useSignInAgain.ts'
import type { LectureDetail } from '../types/lecture.ts'

type TabId = 'notes' | 'flashcards' | 'quiz'
const TAB_IDS: TabId[] = ['notes', 'flashcards', 'quiz']

type Load = { state: 'loading' } | { state: 'error' } | { state: 'done'; lecture: LectureDetail | null }

export default function Lecture() {
  const { id = '' } = useParams()
  const [load, setLoad] = useState<Load>({ state: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const signInAgain = useSignInAgain()
  const signInAgainRef = useRef(signInAgain)
  useEffect(() => {
    signInAgainRef.current = signInAgain
  }, [signInAgain])

  // GET /lectures/{id}. null (404) → "Lecture not found".
  useEffect(() => {
    let active = true
    getLecture(id)
      .then((lecture) => active && setLoad({ state: 'done', lecture }))
      .catch((err) => {
        if (!active) return
        if (isUnauthorized(err)) return void signInAgainRef.current()
        setLoad({ state: 'error' })
      })
    return () => {
      active = false
    }
  }, [id, attempt])

  // While the lecture is processing, refresh every 10 s (skipped while the tab is hidden).
  // Stops on its own once the status is "ready" or "failed".
  const status = load.state === 'done' ? load.lecture?.status : undefined
  const processing = status !== undefined && status !== 'ready' && status !== 'failed'
  useEffect(() => {
    if (!processing) return
    let active = true
    let inFlight = false
    const timer = window.setInterval(() => {
      if (document.hidden || inFlight) return
      inFlight = true
      getLecture(id)
        .then((fresh) => {
          if (!active) return
          setLoad((prev) => {
            const old = prev.state === 'done' ? prev.lecture : null
            if (!fresh || !old) return { state: 'done', lecture: fresh }
            // mediaUrl is a signed URL that changes on every request. Keep the one the player
            // already has, so a refresh doesn't restart the recording mid-play.
            return { state: 'done', lecture: { ...fresh, mediaUrl: old.mediaUrl ?? fresh.mediaUrl } }
          })
        })
        .catch((err) => {
          if (!active) return
          if (isUnauthorized(err)) void signInAgainRef.current()
          // Other errors: keep showing the current state; the next tick tries again.
        })
        .finally(() => {
          inFlight = false
        })
    }, 10_000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [processing, id])

  return (
    <>
      <AppHeader />
      <main className="page py-8 md:py-12">
        {load.state === 'loading' && <LectureSkeleton />}
        {load.state === 'error' && (
          <FormAlert tone="error">
            Couldn’t load this lecture right now. Check your connection, then{' '}
            <button
              type="button"
              className="cursor-pointer font-medium underline"
              onClick={() => {
                setLoad({ state: 'loading' })
                setAttempt((n) => n + 1)
              }}
            >
              retry
            </button>
            .
          </FormAlert>
        )}
        {load.state === 'done' && (load.lecture ? <LectureContent lecture={load.lecture} /> : <NotFound />)}
      </main>
    </>
  )
}

function LectureContent({ lecture }: { lecture: LectureDetail }) {
  const [params, setParams] = useSearchParams()
  const tabParam = params.get('tab') as TabId | null
  const tab: TabId = tabParam && TAB_IDS.includes(tabParam) ? tabParam : 'notes'
  // Keep the tab in the URL so it survives refresh and can be shared.
  const selectTab = (t: TabId) => setParams(t === 'notes' ? {} : { tab: t }, { replace: true })

  const { notes, flashcards, quiz } = lecture
  const ready = lecture.status === 'ready' && notes && flashcards && quiz

  const tabs: TabItem<TabId>[] = [
    { id: 'notes', label: 'Notes', icon: NotebookText },
    { id: 'flashcards', label: 'Flashcards', icon: Layers, count: flashcards?.length },
    { id: 'quiz', label: 'Quiz', icon: ListChecks, count: quiz?.length },
  ]

  return (
    <>
      <LectureHeader lecture={lecture} />

      <div className={`mt-8 grid gap-6 ${ready ? 'lg:grid-cols-[minmax(0,1fr)_17rem]' : ''}`}>
        <div className="min-w-0 animate-fade-up" style={{ animationDelay: '80ms' }}>
          <MediaPlayer fileType={lecture.fileType} mediaUrl={lecture.mediaUrl} title={lecture.title} />
        </div>
        {ready && (
          <aside className="order-last animate-fade-up lg:order-none lg:row-span-2" style={{ animationDelay: '140ms' }}>
            <div className="lg:sticky lg:top-24">
              <Downloads lectureId={lecture.lectureId} fileType={lecture.fileType} mediaUrl={lecture.mediaUrl} />
            </div>
          </aside>
        )}

        <div className="min-w-0 animate-fade-up" style={{ animationDelay: '200ms' }}>
          {lecture.status === 'failed' ? (
            <FailedView error={lecture.error} />
          ) : !ready ? (
            <ProcessingView status={lecture.status === 'ready' ? 'generating' : lecture.status} />
          ) : (
            <>
              <Tabs tabs={tabs} selected={tab} onSelect={selectTab} label="Study material" />
              <div
                role="tabpanel"
                id={`panel-${tab}`}
                aria-labelledby={`tab-${tab}`}
                tabIndex={0}
                className="mt-6 rounded-lg focus-visible:outline-offset-4"
              >
                {tab === 'notes' && <NotesView notes={notes} />}
                {tab === 'flashcards' && <FlashcardsView cards={flashcards} />}
                {tab === 'quiz' && <QuizView questions={quiz} onReviewFlashcards={() => selectTab('flashcards')} />}
              </div>
            </>
          )}
        </div>
      </div>
    </>
  )
}

function LectureSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading lecture">
      <span className="skeleton block h-8 w-40" />
      <span className="skeleton mt-6 block h-10 w-2/3" />
      <span className="skeleton mt-3 block h-4 w-48" />
      <span className="skeleton mt-8 block aspect-video w-full rounded-lg lg:w-[calc(100%-18.5rem)]" />
      <span className="skeleton mt-6 block h-12 w-full lg:w-[calc(100%-18.5rem)]" />
    </div>
  )
}

function NotFound() {
  return (
    <div className="card mx-auto max-w-lg py-12 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-full border border-line bg-ink-800">
        <FileQuestion className="size-7 text-fg-muted" strokeWidth={1.5} aria-hidden="true" />
      </span>
      <h1 className="mt-5 text-2xl font-semibold">Lecture not found</h1>
      <p className="mt-2 text-fg-muted">It may have been removed, or the link might be wrong.</p>
      <Link to="/dashboard" className="btn btn-primary mt-8">
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to dashboard
      </Link>
    </div>
  )
}
