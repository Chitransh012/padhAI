import { useState } from 'react'
import { Download, FileAudio, FileText, FileVideo, Layers, ListChecks, LoaderCircle, type LucideIcon } from 'lucide-react'
import type { FileType } from '../../types/lecture.ts'
import { getPdfUrl, isUnauthorized, usingMockApi, type PdfType } from '../../api/lectures.ts'
import { useSignInAgain } from '../../auth/useSignInAgain.ts'

type Item = { key: PdfType | 'original'; label: string; detail: string; icon: LucideIcon }

const rowClass =
  'group flex w-full cursor-pointer items-center gap-3 rounded-md border border-line bg-ink-800 px-3 py-2.5 text-left transition-colors hover:border-line-strong hover:bg-ink-700 disabled:cursor-wait'

/**
 * Download buttons. PDFs come from GET /lectures/{id}/pdf/{type} (a short-lived URL);
 * the original recording is the lecture's mediaUrl.
 */
export function Downloads({ lectureId, fileType, mediaUrl }: { lectureId: string; fileType: FileType; mediaUrl: string | null }) {
  const signInAgain = useSignInAgain()
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState<PdfType | null>(null)

  const items: Item[] = [
    { key: 'notes', label: 'Notes', detail: 'PDF', icon: FileText },
    { key: 'flashcards', label: 'Flashcards', detail: 'PDF', icon: Layers },
    { key: 'quiz', label: 'Quiz', detail: 'PDF', icon: ListChecks },
    { key: 'original', label: 'Original file', detail: fileType === 'video' ? 'Video' : 'Audio', icon: fileType === 'video' ? FileVideo : FileAudio },
  ]

  async function downloadPdf(type: PdfType, label: string) {
    if (usingMockApi) return setMessage(`${label} PDF download will work once the backend API is deployed.`)
    setMessage(null)
    setBusy(type)
    // Open the tab now (inside the click) so pop-up blockers allow it, then point it at the PDF.
    const tab = window.open('', '_blank')
    try {
      const url = await getPdfUrl(lectureId, type)
      if (tab) tab.location.href = url
      else window.location.assign(url)
    } catch (err) {
      tab?.close()
      if (isUnauthorized(err)) return void signInAgain()
      setMessage(`Couldn’t get the ${label} PDF right now. Please try again.`)
    } finally {
      setBusy(null)
    }
  }

  const content = (item: Item) => (
    <>
      <span className="grid size-9 shrink-0 place-items-center rounded-md bg-ink-900">
        <item.icon className="size-4 text-brand-400" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{item.label}</span>
        <span className="block font-mono text-[11px] text-fg-subtle uppercase">{item.detail}</span>
      </span>
      {busy === item.key ? (
        <LoaderCircle className="size-4 animate-spin text-brand-400" aria-hidden="true" />
      ) : (
        <Download className="size-4 text-fg-muted transition-transform group-hover:translate-y-0.5" aria-hidden="true" />
      )}
    </>
  )

  return (
    <section aria-labelledby="downloads-heading" className="card">
      <p className="eyebrow">Take it offline</p>
      <h2 id="downloads-heading" className="mt-2 text-lg font-semibold">Downloads</h2>
      <ul className="mt-4 space-y-2">
        {items.map((item) => (
          <li key={item.key}>
            {item.key === 'original' ? (
              mediaUrl ? (
                <a href={mediaUrl} target="_blank" rel="noopener noreferrer" download className={rowClass}>
                  {content(item)}
                </a>
              ) : (
                <button type="button" className={rowClass} onClick={() => setMessage('The original file isn’t available right now.')}>
                  {content(item)}
                </button>
              )
            ) : (
              <button
                type="button"
                className={rowClass}
                disabled={busy !== null}
                aria-busy={busy === item.key}
                onClick={() => void downloadPdf(item.key as PdfType, item.label)}
              >
                {content(item)}
              </button>
            )}
          </li>
        ))}
      </ul>
      <p role="status" className="mt-3 min-h-5 text-xs text-fg-muted">{message}</p>
    </section>
  )
}
