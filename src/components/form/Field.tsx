import { useState, type ChangeEvent, type InputHTMLAttributes, type ReactNode, type Ref } from 'react'
import { Check, CircleAlert, Eye, EyeOff, type LucideIcon } from 'lucide-react'

type FieldProps = {
  id: string
  label: string
  value: string
  onChange: (e: ChangeEvent<HTMLInputElement>) => void
  onBlur?: () => void
  error?: string
  icon?: LucideIcon
  /** Helper content under the input (e.g. password rules). Linked via aria-describedby. */
  hint?: ReactNode
  /** Extra element on the right inside the input (e.g. show-password button). */
  trailing?: ReactNode
  inputClassName?: string
  ref?: Ref<HTMLInputElement>
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'value' | 'onChange' | 'onBlur'>

export function Field({ id, label, error, icon: Icon, hint, trailing, inputClassName = '', ref, ...input }: FieldProps) {
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined

  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <div className="relative">
        {Icon && (
          <Icon
            className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-on-paper-muted"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        )}
        <input
          id={id}
          ref={ref}
          className={`input ${Icon ? 'pl-11' : ''} ${trailing ? 'pr-12' : ''} ${inputClassName}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          {...input}
        />
        {trailing && <div className="absolute inset-y-0 right-1 flex items-center">{trailing}</div>}
      </div>
      {error && (
        <p id={errorId} className="mt-1.5 flex items-start gap-1.5 text-sm text-danger-on-paper">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
      {hint && <div id={hintId} className="mt-2">{hint}</div>}
    </div>
  )
}

/** Password input with a show/hide toggle. */
export function PasswordField(props: Omit<FieldProps, 'type' | 'trailing'>) {
  const [visible, setVisible] = useState(false)
  return (
    <Field
      {...props}
      type={visible ? 'text' : 'password'}
      trailing={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          aria-controls={props.id}
          className="grid size-10 cursor-pointer place-items-center rounded-md text-on-paper-muted transition-colors hover:bg-paper-line/60 hover:text-on-paper"
        >
          {visible ? <EyeOff className="size-[18px]" aria-hidden="true" /> : <Eye className="size-[18px]" aria-hidden="true" />}
        </button>
      }
    />
  )
}

/** 6-digit verification code. Paste works; autocomplete lets phones fill it from the email. */
export function CodeField(props: Omit<FieldProps, 'type'>) {
  return (
    <Field
      {...props}
      type="text"
      inputMode="numeric"
      autoComplete="one-time-code"
      maxLength={6}
      placeholder="••••••"
      inputClassName="text-center font-mono text-2xl tracking-[0.5em] tabular-nums"
    />
  )
}

/** Live checklist of password rules, shown under the password field. */
export function PasswordRules({ checks }: { checks: { label: string; ok: boolean }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1">
      {checks.map((c) => (
        <li
          key={c.label}
          className={`flex items-center gap-1.5 text-xs ${c.ok ? 'text-success-on-paper' : 'text-on-paper-muted'}`}
        >
          <span
            aria-hidden="true"
            className={`grid size-3.5 place-items-center rounded-full border ${
              c.ok ? 'border-success-on-paper bg-success-on-paper text-white' : 'border-on-paper-muted/50'
            }`}
          >
            {c.ok && <Check className="size-2.5" strokeWidth={3.5} />}
          </span>
          {c.label}
          <span className="sr-only">{c.ok ? '(done)' : '(not yet)'}</span>
        </li>
      ))}
    </ul>
  )
}
