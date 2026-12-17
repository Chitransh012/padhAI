import { useCallback, useEffect, useRef, useState } from 'react'
import { CircleCheck, CloudUpload, Library, LoaderCircle, TriangleAlert, type LucideIcon } from 'lucide-react'
import { AppHeader } from '../components/AppHeader.tsx'
import { UploadCard } from '../components/dashboard/UploadCard.tsx'
import { LectureCard } from '../components/dashboard/LectureCard.tsx'
import { useLocation, useNavigate } from 'react-router-dom'
import { FormAlert } from '../components/form/FormAlert.tsx'
import { ConfirmDialog } from '../components/ConfirmDialog.tsx'
import { Toast } from '../components/Toast.tsx'
import { useAuth } from '../auth/auth-context.ts'
import { deleteLecture, isUnauthorized, listLectures } from '../api/lectures.ts'
import { useSignInAgain } from '../auth/useSignInAgain.ts'
import { isProcessing } from '../lib/lecture-status.ts'
import type { LectureStatus, LectureSummary } from '../types/lecture.ts'

function greeting(hour: number) {
  if (hour < 5) return 'Up late'
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

/** "tanya.sharma21@college.edu" → "Tanya". Null if nothing sensible is left. */
function firstNameFromEmail(email: string | null) {
  const part = email?.split('@')[0].split(/[._+\-\d]/)[0] ?? ''
  return part.length >= 2 ? part[0].toUpperCase() + part.slice(1).toLowerCase() : null
}

export default function Dashboard() {
  const { email } = useAuth()
  const [hello] = useState(() => greeting(new Date().getHours()))
  const name = firstNameFromEmail(email)

  const signInAgain = useSignInAgain()
  const signInAgainRef = useRef(signInAgain)
  useEffect(() => {
    signInAgainRef.current = signInAgain
  }, [signInAgain])

  const [lectures, setLectures] = useState<LectureSummary[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const hasList = useRef(false)
  const latestRequest = useRef(0)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  /** GET /lectures. Only the newest request may update the list (an old poll can't overwrite a fresh one). */
  const load = useCallback(async () => {
    const requestId = ++latestRequest.current
    try {
      const list = await listLectures()
      if (!mounted.current || requestId !== latestRequest.current) return
      hasList.current = true
      setLectures(list)
      setLoadError(false)
    } catch (err) {
      if (!mounted.current || requestId !== latestRequest.current) return
      if (isUnauthorized(err)) return void signInAgainRef.current()
      // A failed background refresh keeps the list on screen; only show the error if there's nothing yet.
      if (!hasList.current) setLoadError(true)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  // While anything is still processing, refresh every 10 s (skipped while the tab is hidden).
  const processing = lectures?.some((l) => l.status !== 'ready' && l.status !== 'failed') ?? false
  useEffect(() => {
    if (!processing) return
    const timer = window.setInterval(() => {
      if (!document.hidden) void load()
    }, 10_000)
    return () => window.clearInterval(timer)
  }, [processing, load])

  const retry = () => {
    setLoadError(false)
    void load()
  }

  /** Change the list locally and drop any refresh still in flight (it would bring back old data). */
  const updateList = useCallback((change: (list: LectureSummary[]) => LectureSummary[]) => {
    latestRequest.current++
    setLectures((prev) => (prev ? change(prev) : prev))
  }, [])

  // "Try again" on a card worked: show the new status now; polling picks it up from there.
  const onStatusChange = useCallback(
    (lectureId: string, status: LectureStatus) =>
      updateList((list) => list.map((l) => (l.lectureId === lectureId ? { ...l, status } : l))),
    [updateList],
  )

  // Success message. The lecture page sends one here after deleting ({ notice } in the history state).
  const location = useLocation()
  const navigate = useNavigate()
  const [toast, setToast] = useState<string | null>(() => (location.state as { notice?: string } | null)?.notice ?? null)
  const closeToast = useCallback(() => setToast(null), [])
  useEffect(() => {
    // Clear it from history so a page refresh doesn't show it again.
    if ((location.state as { notice?: string } | null)?.notice) {
      navigate(`${location.pathname}${location.search}`, { replace: true, state: null })
    }
  }, [location, navigate])

  // Delete: the card's trash button opens the dialog; the card stays until the API confirms.
  const [deleteTarget, setDeleteTarget] = useState<LectureSummary | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const openDelete = useCallback((lecture: LectureSummary) => {
    setDeleteError(null)
    setDeleteTarget(lecture)
  }, [])

  async function confirmDelete() {
    if (!deleteTarget) return
    const { lectureId, title } = deleteTarget
    setDeleting(true)
    setDeleteError(null)
    try {
      await deleteLecture(lectureId)
      updateList((list) => list.filter((l) => l.lectureId !== lectureId))
      setDeleteTarget(null)
      setToast(`“${title}” was deleted.`)
    } catch (err) {
      if (isUnauthorized(err)) return void signInAgain()
      setDeleteError('Couldn’t delete this lecture right now. Check your connection and try again.')
    } finally {
      setDeleting(false)
    }
  }

  const sorted = lectures ? [...lectures].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)) : null

  const stats: { label: string; value: number | null; icon: LucideIcon; tone: string }[] = [
    { label: 'Lectures', value: lectures?.length ?? null, icon: Library, tone: 'text-brand-400' },
    { label: 'Ready', value: lectures?.filter((l) => l.status === 'ready').length ?? null, icon: CircleCheck, tone: 'text-success' },
    { label: 'Processing', value: lectures?.filter((l) => isProcessing(l.status)).length ?? null, icon: LoaderCircle, tone: 'text-spark-400' },
    { label: 'Failed', value: lectures?.filter((l) => l.status === 'failed').length ?? null, icon: TriangleAlert, tone: 'text-danger' },
  ]

  return (
    <>
      <AppHeader />
      <main className="page py-10 md:py-14">
        <h1 className="animate-fade-up text-3xl font-semibold md:text-4xl">
          {hello}
          {name && (
            <>
              , <span className="text-brand-400">{name}</span>
            </>
          )}
        </h1>
        <p className="mt-2 animate-fade-up text-fg-muted" style={{ animationDelay: '60ms' }}>
          Upload a lecture and padhAI turns it into notes, flashcards and a quiz.
        </p>

        {/* Stat tiles */}
        <ul className="mt-8 grid animate-fade-up grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4" style={{ animationDelay: '120ms' }}>
          {stats.map((s) => (
            <li key={s.label} className="card p-5">
              <span className="grid size-10 place-items-center rounded-md border border-line bg-ink-800">
                <s.icon className={`size-5 ${s.tone}`} strokeWidth={1.75} aria-hidden="true" />
              </span>
              <p className="mt-4 font-mono text-xs tracking-widest text-fg-muted uppercase">{s.label}</p>
              {s.value === null ? (
                <>
                  <span className="skeleton mt-1.5 block h-9 w-10" aria-hidden="true" />
                  <span className="sr-only">Loading</span>
                </>
              ) : (
                <p className="mt-1 text-3xl font-semibold tabular-nums">{s.value}</p>
              )}
            </li>
          ))}
        </ul>

        <div className="mt-8 animate-fade-up" style={{ animationDelay: '180ms' }}>
          <UploadCard onCreated={() => void load()} />
        </div>

        {/* My lectures */}
        <section aria-labelledby="lectures-heading" className="mt-14">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="lectures-heading" className="text-2xl font-semibold">My lectures</h2>
            {sorted && sorted.length > 0 && (
              <span className="font-mono text-xs text-fg-subtle">{sorted.length} total</span>
            )}
          </div>

          <div className="mt-6" aria-busy={!sorted && !loadError}>
            {loadError ? (
              <FormAlert tone="error">
                Couldn’t load your lectures right now. Check your connection, then{' '}
                <button type="button" className="cursor-pointer font-medium underline" onClick={retry}>
                  retry
                </button>
                .
              </FormAlert>
            ) : !sorted ? (
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading lectures">
                {[0, 1, 2].map((i) => (
                  <li key={i} className="card h-52 space-y-4">
                    <div className="flex justify-between">
                      <span className="skeleton block size-11" />
                      <span className="skeleton block h-6 w-24" />
                    </div>
                    <span className="skeleton block h-5 w-3/4" />
                    <span className="skeleton block h-3 w-1/3" />
                  </li>
                ))}
              </ul>
            ) : sorted.length === 0 ? (
              <EmptyState />
            ) : (
              <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {sorted.map((l) => (
                  <li key={l.lectureId}>
                    <LectureCard
                      lecture={l}
                      onStatusChange={onStatusChange}
                      onRefresh={() => void load()}
                      onDeleteClick={openDelete}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </main>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete this lecture?"
        confirmLabel="Delete"
        busyLabel="Deleting…"
        busy={deleting}
        error={deleteError}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      >
        {deleteTarget && (
          <p className="mb-2 font-medium text-on-paper [overflow-wrap:anywhere]">“{deleteTarget.title}”</p>
        )}
        <p>Its notes, flashcards, quiz and files will be removed permanently.</p>
      </ConfirmDialog>
      <Toast message={toast} onClose={closeToast} />
    </>
  )
}

function EmptyState() {
  return (
    <div className="relative isolate overflow-hidden rounded-lg border border-dashed border-line-strong px-6 py-16 text-center">
      <div aria-hidden="true" className="bg-grid absolute inset-0 -z-10 opacity-60" />
      <span className="mx-auto grid size-14 place-items-center rounded-full border border-line bg-ink-900">
        <CloudUpload className="size-7 text-brand-400" strokeWidth={1.5} aria-hidden="true" />
      </span>
      <h3 className="mt-5 text-lg font-semibold">No lectures yet</h3>
      <p className="mx-auto mt-2 max-w-sm text-fg-muted">
        Upload your first class recording and padhAI will make notes, flashcards and a quiz from it.
      </p>
      <button
        type="button"
        className="btn btn-secondary mt-6"
        onClick={() => {
          const title = document.getElementById('lecture-title')
          title?.scrollIntoView({ behavior: 'smooth', block: 'center' })
          title?.focus({ preventScroll: true })
        }}
      >
        <CloudUpload className="size-4" aria-hidden="true" />
        Upload a lecture
      </button>
    </div>
  )
}
