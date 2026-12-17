import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { signOut } from 'aws-amplify/auth'

/**
 * For a 401 from the API: clears the stale session and sends the user to /signin,
 * bringing them back to this page afterwards. (Signing out first stops GuestOnly
 * from bouncing a "signed-in" user straight back here.)
 */
export function useSignInAgain() {
  const navigate = useNavigate()
  const location = useLocation()
  return useCallback(async () => {
    try {
      await signOut()
    } catch {
      // Already signed out locally; carry on to /signin.
    }
    navigate('/signin', { replace: true, state: { from: location } })
  }, [navigate, location])
}
