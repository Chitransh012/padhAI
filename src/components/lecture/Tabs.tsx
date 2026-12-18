import { useRef, type KeyboardEvent } from 'react'
import type { LucideIcon } from 'lucide-react'

export type TabItem<Id extends string> = { id: Id; label: string; icon: LucideIcon; count?: number }

/**
 * Accessible tab list (WAI-ARIA tabs pattern): Left/Right/Home/End move between tabs,
 * only the selected tab is in the Tab order. Pair each panel with id `panel-{id}`.
 */
export function Tabs<Id extends string>({
  tabs,
  selected,
  onSelect,
  label,
}: {
  tabs: TabItem<Id>[]
  selected: Id
  onSelect: (id: Id) => void
  label: string
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  function onKeyDown(e: KeyboardEvent, index: number) {
    const last = tabs.length - 1
    const next =
      e.key === 'ArrowRight' ? (index === last ? 0 : index + 1)
      : e.key === 'ArrowLeft' ? (index === 0 ? last : index - 1)
      : e.key === 'Home' ? 0
      : e.key === 'End' ? last
      : null
    if (next === null) return
    e.preventDefault()
    onSelect(tabs[next].id)
    refs.current[next]?.focus()
  }

  return (
    <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto rounded-lg border border-line bg-ink-900 p-1">
      {tabs.map((t, i) => {
        const active = t.id === selected
        return (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={active}
            aria-controls={`panel-${t.id}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onSelect(t.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={`flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-md px-2 text-sm font-medium whitespace-nowrap transition-colors sm:px-3 ${
              active ? 'bg-ink-700 text-fg shadow-card' : 'text-fg-muted hover:bg-ink-800 hover:text-fg'
            }`}
          >
            <t.icon className={`hidden size-4 sm:block ${active ? 'text-brand-400' : ''}`} aria-hidden="true" />
            {t.label}
            {t.count !== undefined && (
              <span className={`rounded-sm px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${active ? 'bg-brand-600/20 text-brand-300' : 'bg-ink-800 text-fg-subtle'}`}>
                {t.count}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
