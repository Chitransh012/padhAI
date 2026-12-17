import { useParams } from 'react-router-dom'
import { PagePlaceholder } from '../components/PagePlaceholder.tsx'

// Placeholder: player, notes, flashcards, quiz and PDFs come later.
export default function Lecture() {
  const { id } = useParams()
  return (
    <PagePlaceholder eyebrow="Lecture" title="Lecture page">
      Lecture <code className="font-mono text-brand-400">{id}</code>: player, notes, flashcards and quiz are coming soon.
    </PagePlaceholder>
  )
}
