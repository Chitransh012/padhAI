import { Link } from 'react-router-dom'
import { useAuth } from '../auth/auth-context.ts'

/** "Sign in" for visitors, "Go to dashboard" for signed-in users. */
export function SignInOrDashboardLink({ className }: { className: string }) {
  const { status } = useAuth()
  return status === 'signedIn' ? (
    <Link to="/dashboard" className={className}>Go to dashboard</Link>
  ) : (
    <Link to="/signin" className={className}>Sign in</Link>
  )
}
