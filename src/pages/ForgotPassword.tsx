import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { KeyRound, Lock, Mail } from 'lucide-react'
import { confirmResetPassword, resetPassword, signIn } from 'aws-amplify/auth'
import { AuthShell, AuthSwitch } from '../components/AuthShell.tsx'
import { CodeField, Field, PasswordField, PasswordRules } from '../components/form/Field.tsx'
import { FormAlert } from '../components/form/FormAlert.tsx'
import { SubmitButton } from '../components/form/SubmitButton.tsx'
import { useAuth } from '../auth/auth-context.ts'
import { authErrorMessage } from '../auth/errors.ts'
import { useForm } from '../auth/useForm.ts'
import { useCooldown } from '../auth/useCooldown.ts'
import {
  onlyDigits,
  passwordChecks,
  validateCode,
  validateConfirmPassword,
  validateEmail,
  validateNewPassword,
} from '../auth/validation.ts'

export default function ForgotPassword() {
  const initialEmail = useSearchParams()[0].get('email') ?? ''
  const [email, setEmail] = useState<string | null>(null) // set once a code has been sent

  return email ? (
    <ResetStep email={email} onChangeEmail={() => setEmail(null)} />
  ) : (
    <RequestStep initialEmail={initialEmail} onSent={setEmail} />
  )
}

/** Step 1: ask for the email and send a reset code. */
function RequestStep({ initialEmail, onSent }: { initialEmail: string; onSent: (email: string) => void }) {
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const form = useForm({ email: initialEmail }, (v) => ({ email: validateEmail(v.email) }))

  const onSubmit = form.handleSubmit(async ({ email }) => {
    const username = email.trim().toLowerCase()
    setError(null)
    setLoading(true)
    try {
      const { nextStep } = await resetPassword({ username })
      if (nextStep.resetPasswordStep === 'CONFIRM_RESET_PASSWORD_WITH_CODE') onSent(username)
      else navigate('/signin', { state: { notice: 'Your password has been reset. Sign in to continue.', email: username } })
    } catch (err) {
      setError(authErrorMessage(err))
    } finally {
      setLoading(false)
    }
  })

  return (
    <AuthShell title="Reset your password" subtitle="Enter your email and we’ll send you a code to set a new password">
      <form noValidate onSubmit={onSubmit} className="space-y-5">
        {error && <FormAlert tone="error">{error}</FormAlert>}
        <Field
          {...form.field('email')}
          label="Email address"
          type="email"
          icon={Mail}
          autoComplete="email"
          placeholder="The email you signed up with"
          autoFocus
          required
        />
        <SubmitButton loading={loading} loadingText="Sending code…">Send reset code</SubmitButton>
      </form>
      <AuthSwitch question="Remembered it?" to="/signin" action="Back to sign in" />
    </AuthShell>
  )
}

/** Step 2: code + new password. On success, signs in and goes to /dashboard. */
function ResetStep({ email, onChangeEmail }: { email: string; onChangeEmail: () => void }) {
  const { refresh } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const cooldown = useCooldown(30, true)

  const form = useForm({ code: '', password: '', confirmPassword: '' }, (v) => ({
    code: validateCode(v.code),
    password: validateNewPassword(v.password),
    confirmPassword: validateConfirmPassword(v.password, v.confirmPassword),
  }))

  const onSubmit = form.handleSubmit(async ({ code, password }) => {
    setError(null)
    setNotice(null)
    setLoading(true)
    try {
      await confirmResetPassword({ username: email, confirmationCode: code, newPassword: password })
    } catch (err) {
      setError(authErrorMessage(err))
      setLoading(false)
      return
    }
    // Password changed. Sign straight in with it.
    try {
      const { nextStep } = await signIn({ username: email, password })
      if (nextStep.signInStep === 'DONE') {
        await refresh() // GuestOnly redirects to /dashboard
        return
      }
    } catch {
      // fall through to the sign-in page
    }
    setLoading(false)
    navigate('/signin', { replace: true, state: { notice: 'Password changed. Sign in with your new password.', email } })
  })

  async function resend() {
    setError(null)
    setNotice(null)
    setResending(true)
    try {
      await resetPassword({ username: email })
      setNotice(`We sent a new code to ${email}.`)
      form.setValue('code', '')
      cooldown.start()
    } catch (err) {
      setError(authErrorMessage(err))
    } finally {
      setResending(false)
    }
  }

  return (
    <AuthShell
      title="Set a new password"
      subtitle={
        <>
          Enter the code we sent to <strong className="font-medium break-all text-on-paper">{email}</strong>
        </>
      }
    >
      <form noValidate onSubmit={onSubmit} className="space-y-5">
        {notice && <FormAlert tone="success">{notice}</FormAlert>}
        {error && <FormAlert tone="error">{error}</FormAlert>}

        <div>
          <CodeField {...form.field('code', onlyDigits)} label="Reset code" icon={KeyRound} autoFocus required />
          <div className="mt-2 flex justify-between gap-2 text-sm">
            <button
              type="button"
              onClick={onChangeEmail}
              className="cursor-pointer py-1 font-medium text-brand-600 underline-offset-2 hover:underline"
            >
              Use a different email
            </button>
            <button
              type="button"
              onClick={resend}
              disabled={cooldown.remaining > 0 || resending}
              className="cursor-pointer py-1 font-medium text-brand-600 underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:text-on-paper-muted disabled:no-underline"
            >
              {resending ? 'Sending…' : cooldown.remaining > 0 ? `Resend code in ${cooldown.remaining}s` : 'Resend code'}
            </button>
          </div>
        </div>

        <PasswordField
          {...form.field('password')}
          label="New password"
          icon={Lock}
          autoComplete="new-password"
          placeholder="Create a new password"
          hint={<PasswordRules checks={passwordChecks(form.values.password)} />}
          required
        />
        <PasswordField
          {...form.field('confirmPassword')}
          label="Confirm new password"
          icon={Lock}
          autoComplete="new-password"
          placeholder="Type it again"
          required
        />

        <SubmitButton loading={loading} loadingText="Saving…">Save password and sign in</SubmitButton>
      </form>
      <AuthSwitch question="Remembered it?" to="/signin" action="Back to sign in" />
    </AuthShell>
  )
}
