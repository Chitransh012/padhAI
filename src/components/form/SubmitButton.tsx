import type { ReactNode } from 'react'
import { ArrowRight, LoaderCircle } from 'lucide-react'

/** Full-width primary submit button with a loading state. */
export function SubmitButton({ loading, loadingText, children }: { loading: boolean; loadingText: string; children: ReactNode }) {
  return (
    <button type="submit" className="btn btn-primary group w-full" disabled={loading} aria-busy={loading}>
      {loading ? (
        <>
          <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          {loadingText}
        </>
      ) : (
        <>
          {children}
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </>
      )}
    </button>
  )
}
