import { Outlet, ScrollRestoration } from 'react-router-dom'
import { AuthProvider } from '../auth/AuthProvider.tsx'

export function RootLayout() {
  return (
    <AuthProvider>
      <ScrollRestoration />
      <Outlet />
    </AuthProvider>
  )
}
