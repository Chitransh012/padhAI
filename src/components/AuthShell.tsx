import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Lock, X } from 'lucide-react'
import { FullLogo } from './Logo.tsx'

/** Light card on the grid background, styled after the sign-up pop-up design. */
export function AuthShell({ title, subtitle, children }: { title: string; subtitle: ReactNode; children: ReactNode }) {
  return (
    <main className="relative grid min-h-dvh place-items-center px-4 py-10">
      <div aria-hidden="true" className="bg-grid absolute inset-0 -z-10" />
      <div className="paper relative w-full max-w-md animate-fade-up px-6 pt-6 pb-7 shadow-pop sm:px-10">
        <Link
          to="/"
          aria-label="Close and go to the home page"
          className="absolute top-3 right-3 grid size-10 place-items-center rounded-md text-on-paper-muted transition-colors hover:bg-paper-line/60 hover:text-on-paper"
        >
          <X className="size-5" aria-hidden="true" />
        </Link>
        <FullLogo className="mx-auto -my-3 size-28" />
        <h1 className="text-center text-2xl font-semibold">{title}</h1>
        <p className="mt-1.5 text-center text-sm text-on-paper-muted">{subtitle}</p>
        <div className="mt-7">{children}</div>
        <p className="mt-6 flex items-center justify-center gap-1.5 text-xs text-on-paper-muted">
          <Lock className="size-3.5" aria-hidden="true" />
          Secured by Amazon Cognito
        </p>
      </div>
    </main>
  )
}

/** "Don't have an account? Create an account" style line under a form. */
export function AuthSwitch({ question, to, action }: { question: string; to: string; action: string }) {
  return (
    <p className="mt-6 text-center text-sm text-on-paper-muted">
      {question}{' '}
      <Link to={to} className="font-medium text-brand-600 underline-offset-2 hover:underline">{action}</Link>
    </p>
  )
}
