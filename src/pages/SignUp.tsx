import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Lock, Mail } from 'lucide-react'
import { autoSignIn, resendSignUpCode, signUp } from 'aws-amplify/auth'
import { AuthShell, AuthSwitch } from '../components/AuthShell.tsx'
import { Field, PasswordField, PasswordRules } from '../components/form/Field.tsx'
import { FormAlert } from '../components/form/FormAlert.tsx'
import { SubmitButton } from '../components/form/SubmitButton.tsx'
import { useAuth } from '../auth/auth-context.ts'
import { authErrorMessage, errorName } from '../auth/errors.ts'
import { useForm } from '../auth/useForm.ts'
import { passwordChecks, validateConfirmPassword, validateEmail, validateNewPassword } from '../auth/validation.ts'

export default function SignUp() {
  const { refresh } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const [accountExists, setAccountExists] = useState(false)
  const [loading, setLoading] = useState(false)

  const form = useForm({ email: '', password: '', confirmPassword: '' }, (v) => ({
    email: validateEmail(v.email),
    password: validateNewPassword(v.password),
    confirmPassword: validateConfirmPassword(v.password, v.confirmPassword),
  }))

  const goVerify = (email: string) => navigate(`/verify?email=${encodeURIComponent(email)}`)

  const onSubmit = form.handleSubmit(async ({ email, password }) => {
    const username = email.trim().toLowerCase()
    setError(null)
    setAccountExists(false)
    setLoading(true)
    try {
      const { nextStep } = await signUp({
        username,
        password,
        options: { userAttributes: { email: username }, autoSignIn: true },
      })
      if (nextStep.signUpStep === 'CONFIRM_SIGN_UP') {
        goVerify(username)
      } else if (nextStep.signUpStep === 'COMPLETE_AUTO_SIGN_IN') {
        await autoSignIn()
        await refresh()
      } else {
        navigate('/signin', { state: { notice: 'Account created. Sign in to continue.', email: username } })
      }
    } catch (err) {
      if (errorName(err) === 'UsernameExistsException') {
        // Signed up before but never verified? Send a new code and continue verifying.
        try {
          await resendSignUpCode({ username })
          goVerify(username)
          return
        } catch {
          setAccountExists(true)
        }
      }
      setError(authErrorMessage(err))
    } finally {
      setLoading(false)
    }
  })

  return (
    <AuthShell title="Create your account" subtitle="Upload your first lecture in a few minutes">
      <form noValidate onSubmit={onSubmit} className="space-y-5">
        {error && (
          <FormAlert tone="error">
            {error}
            {accountExists && (
              <>
                {' '}
                <Link to="/signin" state={{ email: form.values.email.trim() }} className="font-medium underline">
                  Go to sign in
                </Link>
              </>
            )}
          </FormAlert>
        )}

        <Field
          {...form.field('email')}
          label="Email address"
          type="email"
          icon={Mail}
          autoComplete="email"
          placeholder="Enter your college or personal email"
          required
        />
        <PasswordField
          {...form.field('password')}
          label="Password"
          icon={Lock}
          autoComplete="new-password"
          placeholder="Create a password"
          hint={<PasswordRules checks={passwordChecks(form.values.password)} />}
          required
        />
        <PasswordField
          {...form.field('confirmPassword')}
          label="Confirm password"
          icon={Lock}
          autoComplete="new-password"
          placeholder="Type it again"
          required
        />

        <SubmitButton loading={loading} loadingText="Creating account…">Create account</SubmitButton>
      </form>

      <AuthSwitch question="Already have an account?" to="/signin" action="Sign in" />
    </AuthShell>
  )
}
