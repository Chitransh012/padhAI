// Form checks. The password rule matches the Cognito policy in amplify/backend.ts:
// at least 8 characters and at least 1 number.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateEmail(value: string): string | undefined {
  const v = value.trim()
  if (!v) return 'Enter your email address.'
  if (!EMAIL_RE.test(v)) return 'Enter a valid email, like name@college.edu.'
}

export function passwordChecks(value: string) {
  return [
    { label: 'At least 8 characters', ok: value.length >= 8 },
    { label: 'At least 1 number', ok: /\d/.test(value) },
  ]
}

/** Full rule check, for creating or resetting a password. */
export function validateNewPassword(value: string): string | undefined {
  if (!value) return 'Create a password.'
  if (value.length < 8) return 'Password must be at least 8 characters.'
  if (!/\d/.test(value)) return 'Password must include at least 1 number.'
  if (value !== value.trim()) return 'Password can’t start or end with a space.'
}

export function validateConfirmPassword(password: string, confirm: string): string | undefined {
  if (!confirm) return 'Type your password again.'
  if (password !== confirm) return 'Passwords don’t match.'
}

export function validateCode(value: string): string | undefined {
  if (!value) return 'Enter the 6-digit code from your email.'
  if (!/^\d{6}$/.test(value)) return 'The code is 6 digits.'
}

export const onlyDigits = (v: string) => v.replace(/\D/g, '').slice(0, 6)
