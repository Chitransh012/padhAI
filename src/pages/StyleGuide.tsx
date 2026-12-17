// TEMPORARY: visual reference for the design system (src/styles/theme.css).
// Delete this file and the /style-guide check in src/main.tsx when done.
import type { ReactNode } from 'react'
import logo from '../assets/logo.jpeg'

type Swatch = { name: string; hex: string; cls: string; note: string; dark?: boolean }

const groups: { title: string; swatches: Swatch[] }[] = [
  {
    title: 'Ink (dark surfaces)',
    swatches: [
      { name: 'ink-950', hex: '#0B0F17', cls: 'bg-ink-950', note: 'Page background' },
      { name: 'ink-900', hex: '#141B27', cls: 'bg-ink-900', note: 'Cards, nav' },
      { name: 'ink-800', hex: '#1B2433', cls: 'bg-ink-800', note: 'Inputs, hover' },
      { name: 'ink-700', hex: '#202B3D', cls: 'bg-ink-700', note: 'Logo navy, selected' },
      { name: 'line', hex: '#2A3548', cls: 'bg-line', note: 'Borders, grid' },
      { name: 'line-strong', hex: '#3A4760', cls: 'bg-line-strong', note: 'Hover borders' },
    ],
  },
  {
    title: 'Text',
    swatches: [
      { name: 'fg', hex: '#E8EDF5', cls: 'bg-fg', note: 'Headings, body · 16:1', dark: true },
      { name: 'fg-muted', hex: '#9AA6B8', cls: 'bg-fg-muted', note: 'Secondary · 7:1', dark: true },
      { name: 'fg-subtle', hex: '#7D8899', cls: 'bg-fg-subtle', note: 'Captions · 4.8:1', dark: true },
      { name: 'paper', hex: '#F5F9FC', cls: 'bg-paper', note: 'Light surface', dark: true },
      { name: 'on-paper', hex: '#202B3D', cls: 'bg-on-paper', note: 'Text on paper · 13.5:1' },
      { name: 'on-paper-muted', hex: '#55617A', cls: 'bg-on-paper-muted', note: 'Muted on paper · 5.9:1' },
    ],
  },
  {
    title: 'Brand blue (actions)',
    swatches: [
      { name: 'brand-300', hex: '#8BB8FF', cls: 'bg-brand-300', note: 'Soft highlights', dark: true },
      { name: 'brand-400', hex: '#5B9BFF', cls: 'bg-brand-400', note: 'Links on ink', dark: true },
      { name: 'brand-500', hex: '#3980F6', cls: 'bg-brand-500', note: 'Logo blue, icons, focus' },
      { name: 'brand-600', hex: '#2B63EA', cls: 'bg-brand-600', note: 'Primary button' },
      { name: 'brand-700', hex: '#1F4FC9', cls: 'bg-brand-700', note: 'Button hover' },
    ],
  },
  {
    title: 'Spark orange (AI is working)',
    swatches: [
      { name: 'spark-400', hex: '#FF7A3D', cls: 'bg-spark-400', note: 'Orange text on ink', dark: true },
      { name: 'spark-500', hex: '#E95C14', cls: 'bg-spark-500', note: 'Logo orange, markers' },
      { name: 'spark-700', hex: '#C2410C', cls: 'bg-spark-700', note: 'Orange text on paper' },
    ],
  },
  {
    title: 'Status',
    swatches: [
      { name: 'success', hex: '#34D399', cls: 'bg-success', note: 'Ready', dark: true },
      { name: 'warning', hex: '#FBBF24', cls: 'bg-warning', note: 'Warnings', dark: true },
      { name: 'danger', hex: '#F87171', cls: 'bg-danger', note: 'Failed, errors', dark: true },
      { name: 'danger-solid', hex: '#DC2626', cls: 'bg-danger-solid', note: 'Delete button' },
    ],
  },
]

const typeScale = [
  { cls: 'text-6xl font-semibold', label: 'text-6xl · 60px · hero only' },
  { cls: 'text-4xl font-semibold', label: 'text-4xl · 36px · page title' },
  { cls: 'text-2xl font-semibold', label: 'text-2xl · 24px · section title' },
  { cls: 'text-lg font-medium', label: 'text-lg · 18px · card title' },
  { cls: 'text-base', label: 'text-base · 16px · body (mobile minimum)' },
  { cls: 'text-sm text-fg-muted', label: 'text-sm · 14px · secondary' },
  { cls: 'text-xs text-fg-subtle', label: 'text-xs · 12px · captions' },
]

const spacing = [
  { cls: 'w-2', px: 8 },
  { cls: 'w-3', px: 12 },
  { cls: 'w-4', px: 16 },
  { cls: 'w-6', px: 24 },
  { cls: 'w-8', px: 32 },
  { cls: 'w-12', px: 48 },
  { cls: 'w-16', px: 64 },
  { cls: 'w-24', px: 96 },
]

const radii = [
  { cls: 'rounded-sm', label: 'sm · 4px · chips' },
  { cls: 'rounded-md', label: 'md · 6px · buttons, inputs' },
  { cls: 'rounded-lg', label: 'lg · 10px · cards' },
  { cls: 'rounded-xl', label: 'xl · 14px · dialogs' },
]

const statuses = ['uploaded', 'transcribing', 'generating', 'ready', 'failed'] as const
const badgeClass: Record<(typeof statuses)[number], string> = {
  uploaded: 'badge badge-uploaded',
  transcribing: 'badge badge-transcribing',
  generating: 'badge badge-generating',
  ready: 'badge badge-ready',
  failed: 'badge badge-failed',
}

function Section({ eyebrow, title, children }: { eyebrow: string; title: string; children: ReactNode }) {
  return (
    <section className="border-t border-line py-16">
      <span className="eyebrow">{eyebrow}</span>
      <h2 className="mt-3 mb-8 text-2xl font-semibold">{title}</h2>
      {children}
    </section>
  )
}

export default function StyleGuide() {
  return (
    <main className="relative min-h-dvh">
      <div aria-hidden="true" className="bg-grid absolute inset-x-0 top-0 -z-10 h-96" />
      <div className="page py-16">
        <header className="mb-16">
          <span className="eyebrow">Temporary · delete before launch</span>
          <h1 className="mt-4 text-4xl font-semibold md:text-6xl">padhAI style guide</h1>
          <p className="mt-4 max-w-prose text-lg text-fg-muted">
            Every token and component class from <code className="font-mono text-brand-400">src/styles/theme.css</code>.
            Rules and usage are in <code className="font-mono text-brand-400">DESIGN.md</code>.
          </p>
        </header>

        <Section eyebrow="01 Colour" title="Palette">
          <div className="space-y-10">
            {groups.map((g) => (
              <div key={g.title}>
                <h3 className="mb-4 text-sm font-medium text-fg-muted">{g.title}</h3>
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                  {g.swatches.map((s) => (
                    <div key={s.name} className="overflow-hidden rounded-lg border border-line bg-ink-900">
                      <div className={`${s.cls} h-20`} />
                      <div className="p-3">
                        <p className="font-mono text-sm font-medium">{s.name}</p>
                        <p className="font-mono text-xs text-fg-subtle">{s.hex}</p>
                        <p className="mt-1 text-xs text-fg-muted">{s.note}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section eyebrow="02 Type" title="Fonts and sizes">
          <div className="mb-10 grid gap-4 md:grid-cols-2">
            <div className="card">
              <p className="eyebrow">font-sans</p>
              <p className="mt-3 text-4xl font-semibold">Geist</p>
              <p className="mt-2 text-fg-muted">Headings and body. Aa Bb Cc 0123456789</p>
              <p className="mt-2 text-fg-muted">हिंदी नोट्स भी सही दिखेंगे (Noto Sans Devanagari fallback)</p>
            </div>
            <div className="card">
              <p className="eyebrow">font-mono</p>
              <p className="mt-3 font-mono text-4xl font-medium">Geist Mono</p>
              <p className="mt-2 font-mono text-fg-muted">Labels, badges, timers</p>
              <p className="mt-2 font-mono tabular-nums text-fg-muted">01:23:45 · Q 03 / 10</p>
            </div>
          </div>
          <div className="space-y-5">
            {typeScale.map((t) => (
              <div key={t.label} className="flex flex-col gap-1 border-b border-line pb-5 md:flex-row md:items-baseline md:gap-8">
                <span className="w-64 shrink-0 font-mono text-xs text-fg-subtle">{t.label}</span>
                <span className={t.cls}>Thermodynamics, lecture 4</span>
              </div>
            ))}
          </div>
        </Section>

        <Section eyebrow="03 Buttons" title="Buttons">
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-3">
              <button className="btn btn-primary">Upload lecture</button>
              <button className="btn btn-secondary">Download PDF</button>
              <button className="btn btn-ghost">Cancel</button>
              <button className="btn btn-danger">Delete</button>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button className="btn btn-primary btn-sm">Small</button>
              <button className="btn btn-primary">Default</button>
              <button className="btn btn-primary btn-lg">Large</button>
              <button className="btn btn-primary" disabled>Disabled</button>
              <button className="btn btn-primary" aria-busy="true">
                <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />
                Uploading…
              </button>
            </div>
            <p className="text-sm text-fg-muted">Hover, press and Tab through them to see the states. Use one primary button per screen.</p>
          </div>
        </Section>

        <Section eyebrow="04 Surfaces" title="Cards and paper">
          <div className="grid gap-6 md:grid-cols-3">
            <div className="card">
              <span className="eyebrow">.card</span>
              <h3 className="mt-3 text-lg font-medium">Default card</h3>
              <p className="mt-2 text-sm text-fg-muted">Standard surface for grouped content.</p>
            </div>
            <a href="#" className="card card-interactive block">
              <span className="eyebrow">.card-interactive</span>
              <h3 className="mt-3 text-lg font-medium">Organic Chemistry · L7</h3>
              <p className="mt-2 text-sm text-fg-muted">52 min · uploaded today</p>
              <span className="badge badge-ready mt-4">Ready</span>
            </a>
            <div className="card card-ai">
              <span className="eyebrow">.card-ai</span>
              <h3 className="mt-3 text-lg font-medium">AI summary</h3>
              <p className="mt-2 text-sm text-fg-muted">Highlight for AI output. Max one per view.</p>
            </div>
          </div>

          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <div className="paper p-8">
              <img src={logo} alt="padhAI logo" width={96} height={96} className="mx-auto size-24" />
              <h3 className="mt-2 text-center text-2xl font-semibold">Sign in to padhAI</h3>
              <p className="mt-1 text-center text-sm text-on-paper-muted">Turn any lecture into notes, flashcards & quizzes</p>
              <div className="mt-6 space-y-4">
                <div>
                  <label className="label" htmlFor="sg-email">Email address</label>
                  <input id="sg-email" className="input" type="email" placeholder="you@college.edu" autoComplete="off" />
                </div>
                <button className="btn btn-primary w-full">Sign in</button>
              </div>
              <p className="mt-4 text-center text-xs text-on-paper-muted">.paper · logo blends into this surface</p>
            </div>

            <div className="card space-y-5">
              <span className="eyebrow">Inputs on ink</span>
              <div>
                <label className="label" htmlFor="sg-title">Lecture title</label>
                <input id="sg-title" className="input" placeholder="e.g. Data Structures · Week 3" />
              </div>
              <div>
                <label className="label" htmlFor="sg-bad">With error</label>
                <input id="sg-bad" className="input" aria-invalid="true" aria-describedby="sg-bad-msg" defaultValue="lecture.exe" />
                <p id="sg-bad-msg" className="mt-1.5 text-sm text-danger">File must be audio or video, max 2 GB or 4 hours.</p>
              </div>
              <div className="space-y-2">
                <p className="text-sm text-fg-muted">Loading skeleton</p>
                <div className="skeleton h-4 w-3/4" />
                <div className="skeleton h-4 w-1/2" />
              </div>
            </div>
          </div>
        </Section>

        <Section eyebrow="05 Status" title="Lecture status badges">
          <div className="flex flex-wrap gap-3">
            {statuses.map((s) => (
              <span key={s} className={badgeClass[s]}>{s}</span>
            ))}
          </div>
        </Section>

        <Section eyebrow="06 Space" title="Spacing, radius and elevation">
          <div className="grid gap-10 md:grid-cols-2">
            <div className="space-y-3">
              {spacing.map((s) => (
                <div key={s.cls} className="flex items-center gap-4">
                  <span className="w-20 font-mono text-xs text-fg-subtle">{s.cls.replace('w-', 'space-')}</span>
                  <div className={`${s.cls} h-4 rounded-sm bg-brand-500`} />
                  <span className="font-mono text-xs text-fg-muted">{s.px}px</span>
                </div>
              ))}
            </div>
            <div className="space-y-6">
              <div className="flex flex-wrap gap-4">
                {radii.map((r) => (
                  <div key={r.cls} className="text-center">
                    <div className={`${r.cls} mx-auto size-16 border border-line-strong bg-ink-800`} />
                    <p className="mt-2 font-mono text-xs text-fg-muted">{r.label}</p>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-4">
                <div className="rounded-lg bg-ink-900 p-4 text-sm shadow-card">shadow-card</div>
                <div className="rounded-lg bg-ink-900 p-4 text-sm shadow-pop">shadow-pop</div>
                <div className="rounded-lg bg-ink-900 p-4 text-sm shadow-glow-brand">shadow-glow-brand</div>
              </div>
            </div>
          </div>
        </Section>
      </div>
    </main>
  )
}
