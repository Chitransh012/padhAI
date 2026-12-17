import type { ReactNode } from 'react'
import { CircleAlert, CircleCheck, Info } from 'lucide-react'

const styles = {
  error: { box: 'border-danger-on-paper/30 bg-danger-on-paper/5 text-danger-on-paper', Icon: CircleAlert },
  success: { box: 'border-success-on-paper/30 bg-success-on-paper/5 text-success-on-paper', Icon: CircleCheck },
  info: { box: 'border-brand-600/30 bg-brand-600/5 text-on-paper', Icon: Info },
}

/** Message box for the top of a form. Errors are announced immediately; others politely. */
export function FormAlert({ tone, children }: { tone: keyof typeof styles; children: ReactNode }) {
  const { box, Icon } = styles[tone]
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`flex gap-2.5 rounded-md border px-3.5 py-3 text-sm ${box}`}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div>{children}</div>
    </div>
  )
}
