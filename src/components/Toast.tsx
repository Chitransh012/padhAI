import { useEffect } from 'react'
import { CircleCheck, X } from 'lucide-react'

/**
 * Short success message at the bottom of the screen; hides itself after 5 s.
 * The live region is always rendered so screen readers announce new messages.
 * `onClose` should be stable (e.g. a state setter wrapped in useCallback).
 */
export function Toast({ message, onClose }: { message: string | null; onClose: () => void }) {
  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(onClose, 5000)
    return () => window.clearTimeout(timer)
  }, [message, onClose])

  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
      {message && (
        <div className="pointer-events-auto flex max-w-md animate-fade-up items-center gap-3 rounded-lg border border-success/40 bg-ink-900 py-2 pr-2 pl-4 text-sm shadow-pop">
          <CircleCheck className="size-4 shrink-0 text-success" aria-hidden="true" />
          <span className="min-w-0 [overflow-wrap:anywhere]">{message}</span>
          <button type="button" onClick={onClose} className="btn btn-ghost size-9 min-h-0 shrink-0 p-0" aria-label="Dismiss">
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}
