import { useCallback, useEffect, useState } from 'react'

/** Countdown for "Resend code" so users can't spam Cognito (which rate-limits). */
export function useCooldown(seconds: number, startImmediately = false) {
  const [remaining, setRemaining] = useState(startImmediately ? seconds : 0)

  useEffect(() => {
    if (remaining <= 0) return
    const id = window.setTimeout(() => setRemaining((r) => r - 1), 1000)
    return () => window.clearTimeout(id)
  }, [remaining])

  const start = useCallback(() => setRemaining(seconds), [seconds])
  return { remaining, start }
}
