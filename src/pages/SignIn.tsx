import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Lock, Mail } from 'lucide-react'
import { resendSignUpCode, signIn } from 'aws-amplify/auth'
import { AuthShell, AuthSwitch } from '../components/AuthShell.tsx'
import { Field, PasswordField } from '../components/form/Field.tsx'
import { FormAlert } from '../components/form/FormAlert.tsx'
import { SubmitButton } from '../components/form/SubmitButton.tsx'
import { useAuth } from '../auth/auth-context.ts'
import { authErrorMessage, errorName } from '../auth/errors.ts'
import { useForm } from '../auth/useForm.ts'
import { validateEmail } from '../auth/validation.ts'
import { rememberForAfterVerify } from '../auth/pending-sign-in.ts'
import type { AuthLocationState } from '../auth/guards.tsx'

export default function SignIn() {
  const { refresh } = useAuth()
  const navigate = useNavigate()
  const state = useLocation().state as AuthLocationState

  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const form = useForm({ email: state?.email ?? '', password: '' }, (v) => ({
    email: validateEmail(v.email),
    password: v.password ? undefined : 'Enter your password.',
  }))

  // Unverified account: send a fresh code and go to the Verify screen.
  async function goVerify(email: string, password: string) {
    rememberForAfterVerify(email, password)
    try {
      await resendSignUpCode({ username: email })
    } catch {
      // Rate-limited or similar: they can still use the last code, or resend from /verify.
    }
    navigate(`/verify?email=${encodeURIComponent(email)}`, { state: { reason: 'unverified' } })
  }

  const onSubmit = form.handleSubmit(async ({ email, password }) => {
    const username = email.trim().toLowerCase()
    setError(null)
    setLoading(true)
    try {
      const { nextStep } = await signIn({ username, password })
      switch (nextStep.signInStep) {
        case 'DONE':
          await refresh() // GuestOnly then sends the user to /dashboard (or where they were heading)
          return
        case 'CONFIRM_SIGN_UP':
          await goVerify(username, password)
          return
        case 'RESET_PASSWORD':
          navigate(`/forgot-password?email=${encodeURIComponent(username)}`)
          return
        default:
          setError('This account needs a sign-in step padhAI doesn’t support yet. Please contact the team.')
      }
    } catch (err) {
      if (errorName(err) === 'UserNotConfirmedException') await goVerify(username, password)
      else setError(authErrorMessage(err))
    } finally {
      setLoading(false)
    }
  })

  const forgotHref = form.values.email
    ? `/forgot-password?email=${encodeURIComponent(form.values.email.trim())}`
    : '/forgot-password'

  return (
    <AuthShell title="Sign in to padhAI" subtitle="Turn any lecture into notes, flashcards & quizzes">
      <form noValidate onSubmit={onSubmit} className="space-y-5">
        {state?.notice && !error && <FormAlert tone="success">{state.notice}</FormAlert>}
        {state?.from && !state.notice && !error && <FormAlert tone="info">Sign in to continue.</FormAlert>}
        {error && <FormAlert tone="error">{error}</FormAlert>}

        <Field
          {...form.field('email')}
          label="Email address"
          type="email"
          icon={Mail}
          autoComplete="email"
          placeholder="Enter your college or personal email"
          required
        />
        <div>
          <PasswordField
            {...form.field('password')}
            label="Password"
            icon={Lock}
            autoComplete="current-password"
            placeholder="Your password"
            required
          />
          <div className="mt-2 text-right">
            <Link to={forgotHref} className="text-sm font-medium text-brand-600 underline-offset-2 hover:underline">
              Forgot password?
            </Link>
          </div>
        </div>

        <SubmitButton loading={loading} loadingText="Signing in…">Sign in</SubmitButton>
      </form>

      <AuthSwitch question="Don’t have an account?" to="/signup" action="Create an account" />
    </AuthShell>
  )
}
