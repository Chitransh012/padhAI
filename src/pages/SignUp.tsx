import { Link } from 'react-router-dom'
import { AuthShell, ComingSoon } from '../components/AuthShell.tsx'

// Placeholder: the real Cognito form comes later.
export default function SignUp() {
  return (
    <AuthShell title="Create your account" subtitle="Upload your first lecture in a few minutes">
      <ComingSoon what="Sign-up" />
      <p className="mt-6 text-center text-sm text-on-paper-muted">
        Already have an account?{' '}
        <Link to="/signin" className="font-medium text-brand-600 hover:underline">Sign in</Link>
      </p>
    </AuthShell>
  )
}
