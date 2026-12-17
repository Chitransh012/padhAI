import type { FileType } from '../types/lecture.ts'

/**
 * Reads a media file's length in seconds, in the browser, without uploading it.
 * Returns null if the browser can't tell (some WEBM files report no duration).
 */
export function readMediaDuration(file: File, fileType: FileType, timeoutMs = 10_000): Promise<number | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const el = document.createElement(fileType)
    let settled = false

    const finish = (value: number | null) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      el.removeAttribute('src')
      el.load()
      URL.revokeObjectURL(url)
      resolve(value)
    }
    const timer = window.setTimeout(() => finish(null), timeoutMs)

    el.preload = 'metadata'
    el.onloadedmetadata = () => finish(Number.isFinite(el.duration) ? Math.round(el.duration) : null)
    el.onerror = () => finish(null)
    el.src = url
  })
}
