import { Sparkles } from 'lucide-react'
import type { Notes } from '../../types/lecture.ts'

const slug = (i: number) => `notes-section-${i + 1}`

/** Notes on a paper surface for comfortable reading, with an "On this page" list on large screens. */
export function NotesView({ notes }: { notes: Notes }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_13rem]">
      <article className="paper px-5 py-7 sm:px-10 sm:py-10">
        {/* Summary */}
        <section aria-labelledby="notes-summary" className="rounded-lg border border-brand-600/20 bg-brand-600/5 p-5">
          <h2 id="notes-summary" className="flex items-center gap-2 font-mono text-xs font-medium tracking-widest text-brand-600 uppercase">
            <Sparkles className="size-4" aria-hidden="true" />
            Summary
          </h2>
          <p className="mt-3 leading-relaxed">{notes.summary}</p>
        </section>

        {/* Sections */}
        <div className="mt-10 space-y-10">
          {notes.sections.map((section, i) => (
            <section key={section.heading} aria-labelledby={slug(i)}>
              <h2 id={slug(i)} className="flex items-baseline gap-3 text-xl font-semibold">
                <span className="font-mono text-sm text-spark-700 tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                {section.heading}
              </h2>
              <ul className="mt-4 space-y-2.5">
                {section.points.map((point) => (
                  <li key={point} className="flex gap-3 leading-relaxed">
                    <span aria-hidden="true" className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-brand-600" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        {/* Key terms */}
        <section aria-labelledby="notes-key-terms" className="mt-12 border-t border-paper-line pt-8">
          <h2 id="notes-key-terms" className="text-xl font-semibold">Key terms</h2>
          <dl className="mt-5 grid gap-3 sm:grid-cols-2">
            {notes.keyTerms.map((k) => (
              <div key={k.term} className="rounded-md border border-paper-line bg-white p-4">
                <dt className="font-semibold">{k.term}</dt>
                <dd className="mt-1 text-sm leading-relaxed text-on-paper-muted">{k.meaning}</dd>
              </div>
            ))}
          </dl>
        </section>
      </article>

      {/* On this page (desktop) */}
      <nav aria-label="On this page" className="hidden lg:block">
        <div className="sticky top-24">
          <p className="font-mono text-xs tracking-widest text-fg-subtle uppercase">On this page</p>
          <ul className="mt-3 space-y-1 border-l border-line">
            <li>
              <a href="#notes-summary" className="-ml-px block border-l border-transparent py-1.5 pl-3 text-sm text-fg-muted hover:border-brand-500 hover:text-fg">
                Summary
              </a>
            </li>
            {notes.sections.map((s, i) => (
              <li key={s.heading}>
                <a href={`#${slug(i)}`} className="-ml-px block border-l border-transparent py-1.5 pl-3 text-sm text-fg-muted hover:border-brand-500 hover:text-fg">
                  {s.heading}
                </a>
              </li>
            ))}
            <li>
              <a href="#notes-key-terms" className="-ml-px block border-l border-transparent py-1.5 pl-3 text-sm text-fg-muted hover:border-brand-500 hover:text-fg">
                Key terms
              </a>
            </li>
          </ul>
        </div>
      </nav>
    </div>
  )
}
