import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { KeyRound } from 'lucide-react'
import { autoSignIn, confirmSignUp, resendSignUpCode, signIn } from 'aws-amplify/auth'
import { AuthShell } from '../components/AuthShell.tsx'
import { CodeField } from '../components/form/Field.tsx'
import { FormAlert } from '../components/form/FormAlert.tsx'
import { SubmitButton } from '../components/form/SubmitButton.tsx'
import { useAuth } from '../auth/auth-context.ts'
import { authErrorMessage, errorName } from '../auth/errors.ts'
import { useForm } from '../auth/useForm.ts'
import { useCooldown } from '../auth/useCooldown.ts'
import { onlyDigits, validateCode } from '../auth/validation.ts'
import { takePendingSignIn } from '../auth/pending-sign-in.ts'

export default function Verify() {
  const email = useSearchParams()[0].get('email') ?? ''
  if (!email) return <Navigate to="/signup" replace />
  return <VerifyForm email={email} />
}

function VerifyForm({ email }: { email: string }) {
  const { refresh } = useAuth()
  const navigate = useNavigate()
  const cameFromSignIn = (useLocation().state as { reason?: string } | null)?.reason === 'unverified'

  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const cooldown = useCooldown(30, true) // a code was just sent

  const form = useForm({ code: '' }, (v) => ({ code: validateCode(v.code) }))

  const toSignIn = (message: string) => navigate('/signin', { replace: true, state: { notice: message, email } })

  const onSubmit = form.handleSubmit(async ({ code }) => {
    setError(null)
    setNotice(null)
    setLoading(true)
    try {
      const { nextStep } = await confirmSignUp({ username: email, confirmationCode: code })

      // Signed up in this tab: Amplify can sign in without the password.
      if (nextStep.signUpStep === 'COMPLETE_AUTO_SIGN_IN') {
        await autoSignIn()
        await refresh() // GuestOnly redirects to /dashboard
        return
      }
      // Came from the sign-in page: we still have the password in memory.
      const pending = takePendingSignIn(email)
      if (pending) {
        const result = await signIn({ username: pending.email, password: pending.password })
        if (result.nextStep.signInStep === 'DONE') {
          await refresh()
          return
        }
      }
      toSignIn('Email verified! Sign in to continue.')
    } catch (err) {
      // Already verified (e.g. confirmed in another tab).
      if (errorName(err) === 'NotAuthorizedException' && /CONFIRMED/.test((err as Error).message)) {
        toSignIn('Your email is already verified. Sign in to continue.')
        return
      }
      setError(authErrorMessage(err))
    } finally {
      setLoading(false)
    }
  })

  async function resend() {
    setError(null)
    setNotice(null)
    setResending(true)
    try {
      await resendSignUpCode({ username: email })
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
      title="Check your email"
      subtitle={
        <>
          We sent a 6-digit code to <strong className="font-medium break-all text-on-paper">{email}</strong>
        </>
      }
    >
      <form noValidate onSubmit={onSubmit} className="space-y-5">
        {cameFromSignIn && !error && !notice && (
          <FormAlert tone="info">Your email isn’t verified yet. Enter the code to finish signing in.</FormAlert>
        )}
        {notice && <FormAlert tone="success">{notice}</FormAlert>}
        {error && <FormAlert tone="error">{error}</FormAlert>}

        <CodeField {...form.field('code', onlyDigits)} label="Verification code" icon={KeyRound} autoFocus required />

        <SubmitButton loading={loading} loadingText="Verifying…">Verify email</SubmitButton>

        <div className="flex flex-col items-center gap-1 text-sm text-on-paper-muted">
          <span>Didn’t get it? Check your spam folder, or</span>
          <button
            type="button"
            onClick={resend}
            disabled={cooldown.remaining > 0 || resending}
            className="btn btn-sm cursor-pointer font-medium text-brand-600 hover:bg-brand-600/5 disabled:text-on-paper-muted"
          >
            {resending ? 'Sending…' : cooldown.remaining > 0 ? `Resend code in ${cooldown.remaining}s` : 'Resend code'}
          </button>
        </div>
      </form>

      <p className="mt-4 text-center text-sm text-on-paper-muted">
        Wrong email?{' '}
        <Link to="/signup" className="font-medium text-brand-600 underline-offset-2 hover:underline">Sign up again</Link>
      </p>
    </AuthShell>
  )
}
