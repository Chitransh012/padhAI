import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Logo } from './Logo.tsx'

/** Temporary shell for screens that aren't built yet. */
export function PagePlaceholder({
  eyebrow,
  title,
  actions,
  children,
}: {
  eyebrow: string
  title: string
  /** Shown on the right of the header (e.g. Logout). */
  actions?: ReactNode
  children?: ReactNode
}) {
  return (
    <>
      <header className="border-b border-line">
        <div className="page flex h-16 items-center justify-between gap-4">
          <Logo />
          {actions}
        </div>
      </header>
      <main className="page py-20">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">{title}</h1>
        <div className="mt-4 text-fg-muted">{children}</div>
        <Link to="/" className="btn btn-secondary mt-10">Back to home</Link>
      </main>
    </>
  )
}
