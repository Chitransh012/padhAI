import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Hub } from 'aws-amplify/utils'
import { fetchUserAttributes, getCurrentUser } from 'aws-amplify/auth'
import { AuthContext, type AuthStatus } from './auth-context.ts'

type Session = { status: AuthStatus; email: string | null }

/** Asks Amplify whether someone is signed in, and with which email. */
async function loadSession(): Promise<Session> {
  try {
    const user = await getCurrentUser()
    let email = user.signInDetails?.loginId ?? null
    if (!email) {
      try {
        email = (await fetchUserAttributes()).email ?? null
      } catch {
        email = null
      }
    }
    return { status: 'signedIn', email }
  } catch {
    return { status: 'signedOut', email: null }
  }
}

/** Tracks whether someone is signed in, and keeps it in sync with Amplify's auth events. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>({ status: 'loading', email: null })

  const refresh = useCallback(async () => {
    setSession(await loadSession())
  }, [])

  useEffect(() => {
    let active = true
    const update = () => loadSession().then((s) => active && setSession(s))
    update()
    const stopListening = Hub.listen('auth', ({ payload }) => {
      if (payload.event === 'signedIn' || payload.event === 'signedOut' || payload.event === 'tokenRefresh_failure') {
        update()
      }
    })
    return () => {
      active = false
      stopListening()
    }
  }, [])

  const value = useMemo(() => ({ ...session, refresh }), [session, refresh])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
