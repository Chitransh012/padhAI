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

export const TOO_BIG_MESSAGE = 'File is larger than 2 GB. Please compress it and try again.'
export const TOO_LONG_MESSAGE = 'Lecture is longer than 4 hours. Please trim it or convert the video to audio.'

const CONTENT_TYPES: Record<string, string> = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  wav: 'audio/wav',
  mp4: 'video/mp4',
  webm: 'video/webm',
}

/** Content type from the extension (browsers often leave file.type empty for .m4a). */
export const contentTypeFor = (file: File) => CONTENT_TYPES[extensionOf(file.name)] || file.type || 'application/octet-stream'

/**
 * Makes a file name safe for an S3 key: keeps letters, numbers, dot, dash and underscore.
 * "Lecture 7 (OS).mp4" → "Lecture-7-OS-.mp4"
 */
export function safeFileName(name: string): string {
  const cleaned = name.normalize('NFKD').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/-{2,}/g, '-').replace(/^-+/, '')
  const ext = extensionOf(name)
  return cleaned.length > 1 + ext.length ? cleaned.slice(-120) : `lecture.${ext}`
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
