import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { FullLogo } from './Logo.tsx'

/** Centered paper card on the grid background. Shared by sign in, sign up and verify. */
export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <main className="relative grid min-h-dvh place-items-center px-4 py-12">
      <div aria-hidden="true" className="bg-grid absolute inset-0 -z-10" />
      <Link to="/" className="btn btn-ghost btn-sm absolute top-4 left-4">
        <ArrowLeft className="size-4" aria-hidden="true" />
        Home
      </Link>
      <div className="paper w-full max-w-md animate-fade-up p-8 shadow-pop sm:p-10">
        <FullLogo className="mx-auto -my-4 size-32" />
        <h1 className="mt-2 text-center text-2xl font-semibold">{title}</h1>
        <p className="mt-2 text-center text-sm text-on-paper-muted">{subtitle}</p>
        <div className="mt-8">{children}</div>
      </div>
    </main>
  )
}

export function ComingSoon({ what }: { what: string }) {
  return (
    <p className="rounded-md border border-dashed border-paper-line bg-white px-4 py-6 text-center text-sm text-on-paper-muted">
      {what} form coming soon.
    </p>
  )
}
