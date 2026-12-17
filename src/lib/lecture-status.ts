import { ArrowUpFromLine, Check, LoaderCircle, TriangleAlert, type LucideIcon } from 'lucide-react'
import type { LectureStatus } from '../types/lecture.ts'

/** How each API status is shown. Note: `uploaded` is labelled "Uploading" (processing hasn't started yet). */
export const STATUS_META: Record<LectureStatus, { label: string; className: string; icon: LucideIcon; spin?: boolean }> = {
  uploaded: { label: 'Uploading', className: 'badge-uploaded', icon: ArrowUpFromLine },
  transcribing: { label: 'Transcribing', className: 'badge-transcribing', icon: LoaderCircle, spin: true },
  generating: { label: 'Generating', className: 'badge-generating', icon: LoaderCircle, spin: true },
  ready: { label: 'Ready', className: 'badge-ready', icon: Check },
  failed: { label: 'Failed', className: 'badge-failed', icon: TriangleAlert },
}

export const isProcessing = (s: LectureStatus) => s === 'uploaded' || s === 'transcribing' || s === 'generating'
