import { useEffect, useId, useRef, type ReactNode } from 'react'
import { LoaderCircle, Trash2 } from 'lucide-react'
import { FormAlert } from './form/FormAlert.tsx'

type Props = {
  open: boolean
  title: string
  children: ReactNode
  confirmLabel: string
  busyLabel: string
  /** While true the dialog can't be closed and the buttons are disabled. */
  busy: boolean
  /** Shown inside the dialog, so the user can try again or cancel. */
  error: string | null
  onConfirm: () => void
  onCancel: () => void
}

/**
 * Modal confirmation for destructive actions, on a paper surface (design system: dialogs are paper).
 * Uses the native <dialog> with showModal(): focus is trapped, Esc closes it and the page behind is inert.
 * Focus starts on Cancel, the safe choice.
 */
export function ConfirmDialog({ open, title, children, confirmLabel, busyLabel, busy, error, onConfirm, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const bodyId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  const cancel = () => {
    if (!busy) onCancel()
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      // Esc: let React decide (ignored while busy) instead of the browser closing it.
      onCancel={(e) => {
        e.preventDefault()
        cancel()
      }}
      // A click on the backdrop lands on the <dialog> itself (the content is wrapped in a div).
      onClick={(e) => {
        if (e.target === e.currentTarget) cancel()
      }}
      className="paper m-auto w-[calc(100%-2rem)] max-w-md p-0 text-on-paper shadow-pop backdrop:bg-ink-950/75"
    >
      {open && (
        <div className="p-6 sm:p-8">
          <span className="grid size-12 place-items-center rounded-full border border-danger-on-paper/25 bg-danger-on-paper/10">
            <Trash2 className="size-5 text-danger-on-paper" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <h2 id={titleId} className="mt-5 text-xl font-semibold">{title}</h2>
          <div id={bodyId} className="mt-2 text-on-paper-muted">{children}</div>

          {error && (
            <div className="mt-5">
              <FormAlert tone="error">{error}</FormAlert>
            </div>
          )}

          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              autoFocus
              disabled={busy}
              onClick={cancel}
              className="btn border border-paper-line bg-white text-on-paper hover:bg-paper-line/40"
            >
              Cancel
            </button>
            <button type="button" disabled={busy} aria-busy={busy} onClick={onConfirm} className="btn btn-danger">
              {busy ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 className="size-4" aria-hidden="true" />
              )}
              {busy ? busyLabel : confirmLabel}
            </button>
          </div>
        </div>
      )}
    </dialog>
  )
}
