import type { LectureStatus } from '../../types/lecture.ts'
import { STATUS_META } from '../../lib/lecture-status.ts'

export function StatusBadge({ status }: { status: LectureStatus }) {
  const { label, className, icon: Icon, spin } = STATUS_META[status]
  return (
    <span className={`badge shrink-0 ${className}`}>
      <Icon className={`size-3.5 ${spin ? 'animate-spin' : ''}`} strokeWidth={2.25} aria-hidden="true" />
      {label}
    </span>
  )
}
