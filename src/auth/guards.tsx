import { Navigate, Outlet, useLocation, type Location } from 'react-router-dom'
import { LoaderCircle } from 'lucide-react'
import { useAuth } from './auth-context.ts'

export type AuthLocationState = {
  /** Where the user was going before being sent to /signin. */
  from?: Location
  /** One-off message shown on the sign-in page, e.g. "Email verified". */
  notice?: string
  email?: string
} | null

function FullPageLoader() {
  return (
    <div className="grid min-h-dvh place-items-center" role="status">
      <LoaderCircle className="size-6 animate-spin text-brand-400" aria-hidden="true" />
      <span className="sr-only">Loading…</span>
    </div>
  )
}

/** Pages that need a signed-in user. Others are sent to /signin and brought back afterwards. */
export function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <FullPageLoader />
  if (status === 'signedOut') return <Navigate to="/signin" replace state={{ from: location }} />
  return <Outlet />
}

/** Sign-in / sign-up pages. A signed-in user goes to where they were heading, or /dashboard. */
export function GuestOnly() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'signedIn') {
    const from = (location.state as AuthLocationState)?.from
    return <Navigate to={from ? `${from.pathname}${from.search}` : '/dashboard'} replace />
  }
  return <Outlet />
}
