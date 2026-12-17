import { Link } from 'react-router-dom'
import { AuthShell, ComingSoon } from '../components/AuthShell.tsx'

// Placeholder: the real Cognito form comes later.
export default function SignIn() {
  return (
    <AuthShell title="Sign in to padhAI" subtitle="Turn any lecture into notes, flashcards & quizzes">
      <ComingSoon what="Sign-in" />
      <p className="mt-6 text-center text-sm text-on-paper-muted">
        Don&apos;t have an account?{' '}
        <Link to="/signup" className="font-medium text-brand-600 hover:underline">Create an account</Link>
      </p>
    </AuthShell>
  )
}
