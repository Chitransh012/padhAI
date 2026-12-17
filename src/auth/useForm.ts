import { useState, type ChangeEvent, type FormEvent } from 'react'

type Errors<T> = Partial<Record<keyof T, string>>

/**
 * Small form helper.
 * - Field errors show after the user leaves a non-empty field, or after a submit attempt.
 * - On a failed submit, focus moves to the first invalid field (its input id must equal the field name).
 */
export function useForm<T extends Record<string, string>>(initial: T, validate: (values: T) => Errors<T>) {
  const [values, setValues] = useState<T>(initial)
  const [touched, setTouched] = useState<Partial<Record<keyof T, boolean>>>({})
  const [submitted, setSubmitted] = useState(false)

  const allErrors = validate(values)
  const visibleError = (name: keyof T) =>
    submitted || (touched[name] && values[name] !== '') ? allErrors[name] : undefined

  const setValue = (name: keyof T, value: string) => setValues((v) => ({ ...v, [name]: value }))

  const field = (name: keyof T, transform?: (v: string) => string) => ({
    id: String(name),
    name: String(name),
    value: values[name],
    onChange: (e: ChangeEvent<HTMLInputElement>) => setValue(name, transform ? transform(e.target.value) : e.target.value),
    onBlur: () => setTouched((t) => ({ ...t, [name]: true })),
    error: visibleError(name),
  })

  const handleSubmit = (onValid: (values: T) => Promise<void> | void) => async (e: FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
    const errors = validate(values)
    const firstInvalid = Object.keys(errors).find((k) => errors[k as keyof T])
    if (firstInvalid) {
      document.getElementById(firstInvalid)?.focus()
      return
    }
    await onValid(values)
  }

  return { values, setValue, field, handleSubmit }
}
