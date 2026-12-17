import { CircleUserRound } from 'lucide-react'
import { Logo } from './Logo.tsx'
import { LogoutButton } from './LogoutButton.tsx'
import { useAuth } from '../auth/auth-context.ts'

/** Top bar for signed-in pages: logo, the user's email, Log out. */
export function AppHeader() {
  const { email } = useAuth()
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ink-950/85 backdrop-blur-md">
      <div className="page flex h-16 items-center justify-between gap-4">
        <Logo />
        <div className="flex min-w-0 items-center gap-3">
          {email && (
            <span className="hidden min-w-0 items-center gap-2 rounded-md border border-line bg-ink-900 py-1.5 pr-3 pl-2 text-sm text-fg-muted sm:flex">
              <CircleUserRound className="size-4 shrink-0 text-brand-400" aria-hidden="true" />
              <span className="sr-only">Signed in as</span>
              <span className="truncate" title={email}>{email}</span>
            </span>
          )}
          <LogoutButton />
        </div>
      </div>
    </header>
  )
}
