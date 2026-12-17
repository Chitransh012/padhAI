import { Link } from 'react-router-dom'
import { Logo } from './Logo.tsx'
import { SignInOrDashboardLink } from './SignInOrDashboardLink.tsx'

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-ink-950/80 backdrop-blur-md">
      <div className="page flex h-16 items-center justify-between gap-4">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          <a href="#how-it-works" className="btn btn-ghost btn-sm">How it works</a>
          <a href="#features" className="btn btn-ghost btn-sm">Features</a>
        </nav>
        <div className="flex items-center gap-2">
          <SignInOrDashboardLink className="btn btn-ghost btn-sm" />
          <Link to="/signup" className="btn btn-primary btn-sm">Get started</Link>
        </div>
      </div>
    </header>
  )
}
