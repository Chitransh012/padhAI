import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { CircleCheck, CloudUpload, FileAudio, FileVideo, LoaderCircle, RotateCcw, Type, Upload, X } from 'lucide-react'
import type { CreateLectureBody, FileType } from '../../types/lecture.ts'
import { Field } from '../form/Field.tsx'
import { FormAlert } from '../form/FormAlert.tsx'
import { readMediaDuration } from '../../lib/media.ts'
import { isCancelError, uploadErrorMessage, uploadLectureFile, type UploadHandle } from '../../lib/storage.ts'
import { createLecture, isUnauthorized } from '../../api/lectures.ts'
import { useSignInAgain } from '../../auth/useSignInAgain.ts'
import {
  ACCEPT,
  MAX_BYTES,
  MAX_SECONDS,
  TOO_BIG_MESSAGE,
  TOO_LONG_MESSAGE,
  checkFileType,
  formatBytes,
  formatDuration,
  titleFromFileName,
} from '../../lib/upload-rules.ts'

type Picked = { file: File; fileType: FileType; durationSec: number | null }

type Phase =
  | { kind: 'idle' }
  | { kind: 'uploading'; percent: number }
  | { kind: 'creating' }
  | { kind: 'error'; message: string }
  | { kind: 'cancelled' }

/** File already in S3 but POST /lectures failed: retrying only re-sends the POST. */
type Uploaded = { file: File; body: CreateLectureBody }

/**
 * Title + drag-and-drop file box. Checks type, 2 GB and 4 hour limits in the browser,
 * uploads the file to S3 with a progress bar and Cancel, then calls POST /lectures,
 * which creates the record and starts processing. `onCreated` lets the page refresh its list.
 */
export function UploadCard({ onCreated }: { onCreated: (lectureId: string) => void }) {
  const signInAgain = useSignInAgain()
  const inputRef = useRef<HTMLInputElement>(null)
  const uploadRef = useRef<UploadHandle | null>(null)
  const [uploaded, setUploaded] = useState<Uploaded | null>(null)
  const [title, setTitle] = useState('')
  const [picked, setPicked] = useState<Picked | null>(null)
  const [titleError, setTitleError] = useState<string>()
  const [fileError, setFileError] = useState<string>()
  const [checking, setChecking] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' })
  const [success, setSuccess] = useState<string | null>(null)

  const creating = phase.kind === 'creating'
  // `uploading` = busy: the form is locked while the file uploads or the record is being created.
  const uploading = phase.kind === 'uploading' || creating

  // While uploading: warn before closing the tab, and cancel if the user leaves the dashboard.
  useEffect(() => {
    if (!uploading) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [uploading])
  useEffect(() => () => uploadRef.current?.cancel(), [])

  async function acceptFile(file: File) {
    setSuccess(null)
    setPhase({ kind: 'idle' })
    setFileError(undefined)
    setPicked(null)
    setUploaded(null)

    const type = checkFileType(file)
    if ('error' in type) return setFileError(type.error)
    if (file.size > MAX_BYTES) return setFileError(TOO_BIG_MESSAGE)

    setChecking(true)
    // null when the browser can't tell (e.g. some WEBM files): allowed, the backend checks again.
    const durationSec = await readMediaDuration(file, type.fileType)
    setChecking(false)
    if (durationSec !== null && durationSec > MAX_SECONDS) return setFileError(TOO_LONG_MESSAGE)

    setPicked({ file, fileType: type.fileType, durationSec })
    setTitle((t) => t || titleFromFileName(file.name))
    setTitleError(undefined)
  }

  function onDrop(e: DragEvent) {
    e.preventDefault()
    setDragging(false)
    if (uploading) return
    const files = e.dataTransfer.files
    if (files.length > 0) void acceptFile(files[0])
  }

  function clearFile({ focusDropzone }: { focusDropzone: boolean }) {
    setPicked(null)
    setFileError(undefined)
    setPhase({ kind: 'idle' })
    setUploaded(null)
    if (inputRef.current) inputRef.current.value = ''
    // The drop box re-mounts after this render, so focus it on the next tick.
    if (focusDropzone) window.setTimeout(() => inputRef.current?.focus(), 0)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (uploading || checking) return
    const cleanTitle = title.trim()
    const tErr = !cleanTitle ? 'Give your lecture a title.' : cleanTitle.length > 120 ? 'Keep the title under 120 characters.' : undefined
    const fErr = picked ? undefined : fileError ?? 'Choose a lecture recording to upload.'
    setTitleError(tErr)
    setFileError(fErr)
    if (tErr) return document.getElementById('lecture-title')?.focus()
    if (fErr || !picked) return inputRef.current?.focus()

    // Re-check the limits right before uploading (never upload a file that breaks them).
    if (picked.file.size > MAX_BYTES) return setFileError(TOO_BIG_MESSAGE)
    if (picked.durationSec !== null && picked.durationSec > MAX_SECONDS) return setFileError(TOO_LONG_MESSAGE)

    setSuccess(null)

    // 1. Upload to S3, unless this exact file already made it there on an earlier try.
    let body: CreateLectureBody
    if (uploaded && uploaded.file === picked.file) {
      body = { ...uploaded.body, title: cleanTitle }
    } else {
      setPhase({ kind: 'uploading', percent: 0 })
      const handle = uploadLectureFile(picked.file, (percent) =>
        setPhase((p) => (p.kind === 'uploading' && p.percent !== percent ? { kind: 'uploading', percent } : p)),
      )
      uploadRef.current = handle
      try {
        const fileKey = await handle.result
        body = {
          title: cleanTitle,
          fileKey,
          fileType: picked.fileType,
          sizeBytes: picked.file.size,
          durationSec: picked.durationSec,
        }
        setUploaded({ file: picked.file, body })
      } catch (err) {
        if (isCancelError(err)) setPhase({ kind: 'cancelled' })
        else setPhase({ kind: 'error', message: uploadErrorMessage(err) })
        return
      } finally {
        uploadRef.current = null
      }
    }

    // 2. POST /lectures: creates the record and starts processing.
    setPhase({ kind: 'creating' })
    try {
      const { lectureId } = await createLecture(body)
      setSuccess(`“${cleanTitle}” uploaded. padhAI is processing it now. Watch its status in My lectures below.`)
      setTitle('')
      setTitleError(undefined)
      clearFile({ focusDropzone: false })
      onCreated(lectureId)
      document.getElementById('lecture-title')?.focus()
    } catch (err) {
      if (isUnauthorized(err)) return void signInAgain()
      setPhase({
        kind: 'error',
        message: 'Your file uploaded, but padhAI couldn’t start processing it. Press “Try again”. Your file won’t be uploaded twice.',
      })
    }
  }

  const PickedIcon = picked?.fileType === 'video' ? FileVideo : FileAudio
  const percent = phase.kind === 'uploading' ? phase.percent : 0
  const canRetry = phase.kind === 'error' || phase.kind === 'cancelled'

  return (
    <section aria-labelledby="upload-heading" className="card lg:p-8">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="eyebrow">New lecture</p>
          <h2 id="upload-heading" className="mt-2 text-xl font-semibold">Upload a lecture</h2>
        </div>
        <p className="font-mono text-xs text-fg-subtle">MP3 · M4A · WAV · MP4 · WEBM — up to 2 GB or 4 hours</p>
      </div>

      <form noValidate onSubmit={submit} className="mt-6 space-y-5">
        {success && <FormAlert tone="success">{success}</FormAlert>}
        {phase.kind === 'error' && <FormAlert tone="error">{phase.message}</FormAlert>}
        {phase.kind === 'cancelled' && <FormAlert tone="info">Upload cancelled. Your file is still selected. Upload again whenever you’re ready.</FormAlert>}

        <Field
          id="lecture-title"
          label="Lecture title"
          icon={Type}
          value={title}
          onChange={(e) => {
            setTitle(e.target.value)
            if (titleError) setTitleError(undefined)
          }}
          error={titleError}
          placeholder="e.g. Operating Systems – CPU Scheduling"
          maxLength={160}
          autoComplete="off"
          disabled={uploading}
        />

        <div>
          <span className="label" id="file-label">Recording</span>
          {picked ? (
            <div className="rounded-lg border border-brand-500/40 bg-brand-600/10 p-4">
              <div className="flex items-center gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-md bg-brand-600/20 text-brand-300">
                  <PickedIcon className="size-5" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium" title={picked.file.name}>{picked.file.name}</p>
                  <p className="font-mono text-xs text-fg-muted">
                    {formatBytes(picked.file.size)}
                    {` · ${picked.durationSec !== null ? formatDuration(picked.durationSec) : 'length unknown'}`}
                    {` · ${picked.fileType}`}
                  </p>
                </div>
                {!uploading && (
                  <button
                    type="button"
                    onClick={() => clearFile({ focusDropzone: true })}
                    className="btn btn-ghost size-11 shrink-0 p-0"
                    aria-label={`Remove ${picked.file.name}`}
                  >
                    <X className="size-5" aria-hidden="true" />
                  </button>
                )}
              </div>

              {creating && (
                <p className="mt-4 flex items-center gap-1.5 font-mono text-xs text-fg-muted" role="status">
                  <LoaderCircle className="size-3.5 animate-spin text-brand-400" aria-hidden="true" />
                  Uploaded. Starting processing…
                </p>
              )}

              {/* Progress */}
              {phase.kind === 'uploading' && (
                <div className="mt-4">
                  <div className="flex items-center justify-between font-mono text-xs">
                    <span className="flex items-center gap-1.5 text-fg-muted">
                      <LoaderCircle className="size-3.5 animate-spin text-brand-400" aria-hidden="true" />
                      Uploading… {formatBytes((picked.file.size * percent) / 100)} of {formatBytes(picked.file.size)}
                    </span>
                    <span className="text-fg tabular-nums">{percent}%</span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label="Upload progress"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={percent}
                    className="mt-2 h-2 overflow-hidden rounded-full bg-ink-800"
                  >
                    <div
                      className="h-full origin-left rounded-full bg-brand-500 transition-transform duration-300 ease-out"
                      style={{ transform: `scaleX(${percent / 100})` }}
                    />
                  </div>
                </div>
              )}
            </div>
          ) : (
            // The real file input sits inside the label, so the box works with click, keyboard and drag.
            <label
              onDragEnter={(e) => {
                e.preventDefault()
                setDragging(true)
              }}
              onDragOver={(e) => e.preventDefault()}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false)
              }}
              onDrop={onDrop}
              className={`flex cursor-pointer flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-6 py-10 text-center transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-500 ${
                dragging
                  ? 'border-brand-500 bg-brand-600/10'
                  : fileError
                    ? 'border-danger/70 bg-danger/5'
                    : 'border-line-strong bg-ink-950/40 hover:border-brand-500/60 hover:bg-ink-800'
              }`}
            >
              <input
                ref={inputRef}
                type="file"
                accept={ACCEPT}
                className="sr-only"
                aria-labelledby="file-label file-hint"
                aria-invalid={fileError ? true : undefined}
                aria-describedby={fileError ? 'file-error' : undefined}
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) void acceptFile(f)
                }}
              />
              {checking ? (
                <LoaderCircle className="size-8 animate-spin text-brand-400" aria-hidden="true" />
              ) : (
                <span className="grid size-12 place-items-center rounded-full border border-line bg-ink-800">
                  <CloudUpload className="size-6 text-brand-400" strokeWidth={1.75} aria-hidden="true" />
                </span>
              )}
              <span id="file-hint" className="text-sm">
                {checking ? (
                  'Checking file…'
                ) : (
                  <>
                    <span className="font-medium text-fg">Drag your recording here</span>
                    <span className="text-fg-muted"> or </span>
                    <span className="font-medium text-brand-400 underline underline-offset-2">browse files</span>
                  </>
                )}
              </span>
            </label>
          )}
          {fileError && (
            <p id="file-error" role="alert" className="field-error mt-1.5 text-sm">{fileError}</p>
          )}
        </div>

        <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-1.5 text-sm text-fg-muted">
            {uploading ? (
              'Keep this tab open until the upload finishes.'
            ) : (
              <>
                <CircleCheck className="size-4 text-fg-subtle" aria-hidden="true" />
                Processing starts automatically after upload.
              </>
            )}
          </p>
          {phase.kind === 'uploading' ? (
            <button type="button" className="btn btn-secondary" onClick={() => uploadRef.current?.cancel()}>
              <X className="size-4" aria-hidden="true" />
              Cancel upload
            </button>
          ) : creating ? (
            <button type="button" className="btn btn-primary" disabled>
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              Starting…
            </button>
          ) : (
            <button type="submit" className="btn btn-primary" disabled={checking}>
              {canRetry ? <RotateCcw className="size-4" aria-hidden="true" /> : <Upload className="size-4" aria-hidden="true" />}
              {!canRetry ? 'Upload lecture' : uploaded ? 'Try again' : 'Try upload again'}
            </button>
          )}
        </div>
      </form>
    </section>
  )
}
