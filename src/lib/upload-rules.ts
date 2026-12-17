// Upload limits from CLAUDE.md: 2 GB or 4 hours, whichever comes first.
// The backend checks again; this is so students find out before uploading.
import type { FileType } from '../types/lecture.ts'

export const MAX_BYTES = 2 * 1024 ** 3
export const MAX_SECONDS = 4 * 60 * 60

// Formats Amazon Transcribe accepts. (No .mov: Transcribe doesn't support it.)
const AUDIO_EXT = ['mp3', 'm4a', 'wav']
const VIDEO_EXT = ['mp4', 'webm']

export const ACCEPT =
  '.mp3,.m4a,.wav,.mp4,.webm,audio/mpeg,audio/mp4,audio/x-m4a,audio/wav,audio/x-wav,video/mp4,video/webm'

export const extensionOf = (name: string) => name.split('.').pop()?.toLowerCase() ?? ''

export type TypeCheck = { ok: true; fileType: FileType } | { ok: false; error: string }

export function checkFileType(file: File): TypeCheck {
  const ext = extensionOf(file.name)
  if (AUDIO_EXT.includes(ext)) return { ok: true, fileType: 'audio' }
  if (VIDEO_EXT.includes(ext)) return { ok: true, fileType: 'video' }
  if (ext === 'mov') return { ok: false, error: 'MOV files aren’t supported yet. Please convert to MP4.' }
  return { ok: false, error: 'That file type isn’t supported. Use MP3, M4A, WAV, MP4 or WEBM.' }
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB`
  return `${Math.max(1, Math.round(bytes / 1024))} KB`
}

export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  if (h) return `${h} h ${m} min`
  if (m) return `${m} min ${s} s`
  return `${s} s`
}

/** "DSA_lecture-07.mp4" → "DSA lecture 07" (used to pre-fill the title). */
export function titleFromFileName(name: string): string {
  return name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim()
}
