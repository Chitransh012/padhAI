import { PagePlaceholder } from '../components/PagePlaceholder.tsx'
import { LogoutButton } from '../components/LogoutButton.tsx'
import { useAuth } from '../auth/auth-context.ts'

// Placeholder: upload + lecture list come later.
export default function Dashboard() {
  const { email } = useAuth()
  return (
    <PagePlaceholder
      eyebrow="Dashboard"
      title="Your lectures"
      actions={
        <div className="flex items-center gap-3">
          {email && <span className="hidden truncate text-sm text-fg-muted sm:inline">{email}</span>}
          <LogoutButton />
        </div>
      }
    >
      You’re signed in{email ? ` as ${email}` : ''}. Upload and the lecture list are coming soon.
    </PagePlaceholder>
  )
}
