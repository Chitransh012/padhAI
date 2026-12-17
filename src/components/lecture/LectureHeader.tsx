import { Link } from 'react-router-dom'
import { ArrowLeft, FileAudio, FileVideo, Trash2 } from 'lucide-react'
import type { LectureSummary } from '../../types/lecture.ts'
import { StatusBadge } from '../dashboard/StatusBadge.tsx'
import { formatLectureDate } from '../../lib/format.ts'

export function LectureHeader({ lecture, onDelete }: { lecture: LectureSummary; onDelete: () => void }) {
  const FileIcon = lecture.fileType === 'video' ? FileVideo : FileAudio
  return (
    <div className="animate-fade-up">
      <Link to="/dashboard" className="btn btn-ghost btn-sm -ml-3">
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to dashboard
      </Link>
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold [overflow-wrap:anywhere] md:text-4xl">{lecture.title}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs text-fg-muted">
            <time dateTime={lecture.createdAt}>{formatLectureDate(lecture.createdAt)}</time>
            <span aria-hidden="true" className="text-line-strong">|</span>
            <span className="inline-flex items-center gap-1.5">
              <FileIcon className="size-3.5 text-brand-400" aria-hidden="true" />
              {lecture.fileType === 'video' ? 'Video' : 'Audio'}
            </span>
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <StatusBadge status={lecture.status} />
          <button type="button" onClick={onDelete} className="btn btn-ghost btn-sm hover:text-danger">
            <Trash2 className="size-4" aria-hidden="true" />
            Delete lecture
          </button>
        </div>
      </div>
    </div>
  )
}
