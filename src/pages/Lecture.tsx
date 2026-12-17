import { useEffect, useState } from 'react'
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
import { getLecture } from '../api/lectures.ts'
import type { LectureDetail } from '../types/lecture.ts'

type TabId = 'notes' | 'flashcards' | 'quiz'
const TAB_IDS: TabId[] = ['notes', 'flashcards', 'quiz']

type Load = { state: 'loading' } | { state: 'error' } | { state: 'done'; lecture: LectureDetail | null }

export default function Lecture() {
  const { id = '' } = useParams()
  const [load, setLoad] = useState<Load>({ state: 'loading' })

  useEffect(() => {
    let active = true
    getLecture(id)
      .then((lecture) => active && setLoad({ state: 'done', lecture }))
      .catch(() => active && setLoad({ state: 'error' }))
    return () => {
      active = false
    }
  }, [id])

  return (
    <>
      <AppHeader />
      <main className="page py-8 md:py-12">
        {load.state === 'loading' && <LectureSkeleton />}
        {load.state === 'error' && (
          <FormAlert tone="error">
            Couldn’t load this lecture. Check your connection and{' '}
            <button type="button" className="cursor-pointer font-medium underline" onClick={() => window.location.reload()}>
              try again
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
              <Downloads fileType={lecture.fileType} />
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
