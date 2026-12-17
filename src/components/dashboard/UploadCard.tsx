import { useRef, useState, type DragEvent, type FormEvent } from 'react'
import { CloudUpload, FileAudio, FileVideo, LoaderCircle, Type, Upload, X } from 'lucide-react'
import type { FileType, LectureSummary } from '../../types/lecture.ts'
import { Field } from '../form/Field.tsx'
import { FormAlert } from '../form/FormAlert.tsx'
import { readMediaDuration } from '../../lib/media.ts'
import {
  ACCEPT,
  MAX_BYTES,
  MAX_SECONDS,
  checkFileType,
  formatBytes,
  formatDuration,
  titleFromFileName,
} from '../../lib/upload-rules.ts'

type Picked = { file: File; fileType: FileType; durationSec: number | null }

/**
 * Title + drag-and-drop file box. Checks type, 2 GB and 4 hour limits in the browser.
 * No real upload yet: `onUploaded` receives a local lecture with status `uploaded`.
 */
export function UploadCard({ onUploaded }: { onUploaded: (lecture: LectureSummary) => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [title, setTitle] = useState('')
  const [picked, setPicked] = useState<Picked | null>(null)
  const [titleError, setTitleError] = useState<string>()
  const [fileError, setFileError] = useState<string>()
  const [checking, setChecking] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  async function acceptFile(file: File) {
    setNotice(null)
    setFileError(undefined)
    setPicked(null)

    const type = checkFileType(file)
    if ('error' in type) return setFileError(type.error)
    if (file.size > MAX_BYTES) {
      return setFileError(`This file is ${formatBytes(file.size)}. The limit is 2 GB.`)
    }

    setChecking(true)
    const durationSec = await readMediaDuration(file, type.fileType)
    setChecking(false)
    if (durationSec !== null && durationSec > MAX_SECONDS) {
      return setFileError(`This recording is ${formatDuration(durationSec)} long. The limit is 4 hours.`)
    }

    setPicked({ file, fileType: type.fileType, durationSec })
    setTitle((t) => t || titleFromFileName(file.name))
    setTitleError(undefined)
  }

  function onDrop(e: DragEvent) {
    e.preventDefault()
    setDragging(false)
    const files = e.dataTransfer.files
    if (files.length > 0) void acceptFile(files[0])
  }

  function clearFile({ focusDropzone }: { focusDropzone: boolean }) {
    setPicked(null)
    setFileError(undefined)
    if (inputRef.current) inputRef.current.value = ''
    // The drop box re-mounts after this render, so focus it on the next tick.
    if (focusDropzone) window.setTimeout(() => inputRef.current?.focus(), 0)
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    const tErr = !title.trim() ? 'Give your lecture a title.' : title.trim().length > 120 ? 'Keep the title under 120 characters.' : undefined
    const fErr = picked ? undefined : fileError ?? 'Choose a lecture recording to upload.'
    setTitleError(tErr)
    setFileError(fErr)
    if (tErr) return document.getElementById('lecture-title')?.focus()
    if (fErr || !picked) return inputRef.current?.focus()

    // TODO: real upload (S3) + POST /lectures with { title, fileKey, fileType, sizeBytes, durationSec }
    onUploaded({
      lectureId: `local_${crypto.randomUUID()}`,
      title: title.trim(),
      createdAt: new Date().toISOString(),
      status: 'uploaded',
      fileType: picked.fileType,
    })
    setNotice(`“${title.trim()}” added. Real uploading isn’t connected yet, so this is a preview.`)
    setTitle('')
    setTitleError(undefined)
    clearFile({ focusDropzone: false })
    document.getElementById('lecture-title')?.focus()
  }

  const PickedIcon = picked?.fileType === 'video' ? FileVideo : FileAudio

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
        {notice && <FormAlert tone="success">{notice}</FormAlert>}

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
        />

        <div>
          <span className="label" id="file-label">Recording</span>
          {picked ? (
            <div className="flex items-center gap-4 rounded-lg border border-brand-500/40 bg-brand-600/10 p-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-md bg-brand-600/20 text-brand-300">
                <PickedIcon className="size-5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium" title={picked.file.name}>{picked.file.name}</p>
                <p className="font-mono text-xs text-fg-muted">
                  {formatBytes(picked.file.size)}
                  {picked.durationSec !== null && ` · ${formatDuration(picked.durationSec)}`}
                  {` · ${picked.fileType}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => clearFile({ focusDropzone: true })}
                className="btn btn-ghost size-11 shrink-0 p-0"
                aria-label={`Remove ${picked.file.name}`}
              >
                <X className="size-5" aria-hidden="true" />
              </button>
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
          <p className="text-sm text-fg-muted">Processing starts automatically after upload.</p>
          <button type="submit" className="btn btn-primary" disabled={checking}>
            <Upload className="size-4" aria-hidden="true" />
            Upload lecture
          </button>
        </div>
      </form>
    </section>
  )
}
