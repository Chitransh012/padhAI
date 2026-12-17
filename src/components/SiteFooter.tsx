import { Link } from 'react-router-dom'
import { Logo } from './Logo.tsx'

const YEAR = new Date().getFullYear()

const columns = [
  {
    title: 'Product',
    links: [
      { label: 'How it works', href: '/#how-it-works' },
      { label: 'Features', href: '/#features' },
    ],
  },
  {
    title: 'Account',
    links: [
      { label: 'Sign in', to: '/signin' },
      { label: 'Create account', to: '/signup' },
    ],
  },
]

export function SiteFooter() {
  return (
    <footer className="overflow-hidden border-t border-line">
      <div className="page grid gap-10 py-14 sm:grid-cols-2 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-4 max-w-xs text-sm text-fg-muted">
            Upload a lecture, get notes, flashcards and a quiz. Built for Indian college students.
          </p>
        </div>
        {columns.map((col) => (
          <div key={col.title}>
            <h2 className="font-mono text-xs font-medium tracking-widest text-fg-subtle uppercase">{col.title}</h2>
            <ul className="mt-4 space-y-1">
              {col.links.map((l) => (
                <li key={l.label}>
                  {'to' in l ? (
                    <Link to={l.to!} className="inline-block py-1.5 text-sm text-fg-muted hover:text-fg">{l.label}</Link>
                  ) : (
                    <a href={l.href} className="inline-block py-1.5 text-sm text-fg-muted hover:text-fg">{l.label}</a>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="page flex flex-col gap-2 border-t border-line py-6 font-mono text-xs text-fg-subtle sm:flex-row sm:justify-between">
        <span>© {YEAR} padhAI</span>
        <span>Notes · Flashcards · Quiz · PDF</span>
      </div>

      {/* Oversized wordmark, like the reference footer. Decorative. */}
      <div aria-hidden="true" className="page select-none">
        <p className="-mb-[0.22em] text-center text-[22vw] leading-none font-semibold tracking-tighter text-ink-800 lg:text-[15rem]">
          padh<span className="text-spark-500/25">AI</span>
        </p>
      </div>
    </footer>
  )
}
