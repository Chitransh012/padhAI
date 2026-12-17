import { FileAudio, Film } from 'lucide-react'
import type { FileType } from '../../types/lecture.ts'

// Fixed bar heights so the placeholder waveform looks like speech.
const BARS = [30, 55, 40, 70, 45, 85, 35, 60, 50, 75, 40, 90, 55, 30, 65, 45, 80, 35, 60, 50, 70, 40, 55, 85, 45, 30, 65, 50, 75, 40, 60, 35]

/** Native player for the lecture recording, or a placeholder when there's no mediaUrl yet. */
export function MediaPlayer({ fileType, mediaUrl, title }: { fileType: FileType; mediaUrl: string | null; title: string }) {
  if (mediaUrl) {
    return fileType === 'video' ? (
      <video
        src={mediaUrl}
        controls
        preload="metadata"
        playsInline
        className="aspect-video w-full rounded-lg border border-line bg-black"
        aria-label={`Recording: ${title}`}
      />
    ) : (
      <div className="card p-4">
        <audio src={mediaUrl} controls preload="metadata" className="w-full" aria-label={`Recording: ${title}`} />
      </div>
    )
  }

  const Icon = fileType === 'video' ? Film : FileAudio
  return (
    <div
      role="img"
      aria-label="Media preview will appear here after upload"
      className={`relative isolate flex flex-col items-center justify-center gap-3 overflow-hidden rounded-lg border border-dashed border-line-strong bg-ink-900 px-6 text-center ${
        fileType === 'video' ? 'aspect-video' : 'py-8'
      }`}
    >
      <div aria-hidden="true" className="bg-grid absolute inset-0 -z-10 opacity-50" />
      {fileType === 'audio' && (
        <div aria-hidden="true" className="flex h-12 w-full max-w-md items-center gap-[3px]">
          {BARS.map((h, i) => (
            <span key={i} className="w-full rounded-full bg-line-strong" style={{ height: `${h}%` }} />
          ))}
        </div>
      )}
      <span aria-hidden="true" className="grid size-12 place-items-center rounded-full border border-line bg-ink-800">
        <Icon className="size-6 text-brand-400" strokeWidth={1.5} />
      </span>
      <p aria-hidden="true" className="text-sm text-fg-muted">Media preview will appear here after upload</p>
    </div>
  )
}
