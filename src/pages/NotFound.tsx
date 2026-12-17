import { PagePlaceholder } from '../components/PagePlaceholder.tsx'

export default function NotFound() {
  return (
    <PagePlaceholder eyebrow="404" title="Page not found">
      That page doesn&apos;t exist. It may have moved, or the link might be wrong.
    </PagePlaceholder>
  )
}
