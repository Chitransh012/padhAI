import { useState } from 'react'
import { Download, FileAudio, FileText, FileVideo, Layers, ListChecks, type LucideIcon } from 'lucide-react'
import type { FileType } from '../../types/lecture.ts'

/**
 * Download buttons. Not connected yet: later the PDFs come from
 * GET /lectures/{id}/pdf/{type} and the original from mediaUrl.
 */
export function Downloads({ fileType }: { fileType: FileType }) {
  const [message, setMessage] = useState<string | null>(null)

  const items: { key: string; label: string; detail: string; icon: LucideIcon }[] = [
    { key: 'notes', label: 'Notes', detail: 'PDF', icon: FileText },
    { key: 'flashcards', label: 'Flashcards', detail: 'PDF', icon: Layers },
    { key: 'quiz', label: 'Quiz', detail: 'PDF', icon: ListChecks },
    { key: 'original', label: 'Original file', detail: fileType === 'video' ? 'Video' : 'Audio', icon: fileType === 'video' ? FileVideo : FileAudio },
  ]

  return (
    <section aria-labelledby="downloads-heading" className="card">
      <p className="eyebrow">Take it offline</p>
      <h2 id="downloads-heading" className="mt-2 text-lg font-semibold">Downloads</h2>
      <ul className="mt-4 space-y-2">
        {items.map((item) => (
          <li key={item.key}>
            <button
              type="button"
              onClick={() => setMessage(`${item.label} download isn’t connected yet. It will work once the backend is ready.`)}
              className="group flex w-full cursor-pointer items-center gap-3 rounded-md border border-line bg-ink-800 px-3 py-2.5 text-left transition-colors hover:border-line-strong hover:bg-ink-700"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-md bg-ink-900">
                <item.icon className="size-4 text-brand-400" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{item.label}</span>
                <span className="block font-mono text-[11px] text-fg-subtle uppercase">{item.detail}</span>
              </span>
              <Download className="size-4 text-fg-muted transition-transform group-hover:translate-y-0.5" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <p role="status" className="mt-3 min-h-5 text-xs text-fg-muted">{message}</p>
    </section>
  )
}
