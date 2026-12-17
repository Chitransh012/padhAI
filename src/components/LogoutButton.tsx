import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LoaderCircle, LogOut } from 'lucide-react'
import { signOut } from 'aws-amplify/auth'

export function LogoutButton() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)

  async function logout() {
    setLoading(true)
    try {
      await signOut()
    } finally {
      // Even if the server call fails, Amplify clears the local session.
      navigate('/', { replace: true })
    }
  }

  return (
    <button type="button" onClick={logout} className="btn btn-secondary btn-sm" disabled={loading} aria-busy={loading}>
      {loading ? (
        <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
      ) : (
        <LogOut className="size-4" aria-hidden="true" />
      )}
      {loading ? 'Logging out…' : 'Log out'}
    </button>
  )
}
