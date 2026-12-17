# padhAI design system

The tokens live in [`theme.css`](theme.css). In Tailwind v4 the `@theme` block is the Tailwind config, and every token becomes a utility class (`bg-ink-900`, `text-brand-400`, `rounded-lg`, `font-mono`).

## The idea

The app has a **dark ink canvas** taken from the reference site: hairline grid lines, mono labels and orange markers. The colours come from **our logo**: navy, blue and orange.

Light **paper** surfaces are used for the things you read or focus on: sign-in dialogs, long notes and flashcards. Paper is the same colour as the logo's background (`#F5F9FC`), so `logo.jpeg` blends in there. On ink it shows up as a light tile.

## Colours

| Token | Hex | Use |
|---|---|---|
| `ink-950` | `#0B0F17` | Page background |
| `ink-900` | `#141B27` | Cards, nav, panels |
| `ink-800` | `#1B2433` | Inputs, hover rows |
| `ink-700` | `#202B3D` | Logo navy: pressed or selected |
| `line` / `line-strong` | `#2A3548` / `#3A4760` | Borders, grid |
| `fg` / `fg-muted` / `fg-subtle` | `#E8EDF5` / `#9AA6B8` / `#7D8899` | Text: 16:1 / 7:1 / 4.8:1 on ink |
| `paper` / `on-paper` | `#F5F9FC` / `#202B3D` | Light surface + its text (13.5:1) |
| `brand-600` | `#2B63EA` | **Primary buttons** (white text 5.2:1) |
| `brand-500` | `#3980F6` | Logo blue: icons, focus ring. **Not** for button backgrounds with white text (3.8:1) |
| `brand-400` | `#5B9BFF` | Links and blue text on ink |
| `spark-500` | `#E95C14` | Logo orange: eyebrow squares, dots, progress |
| `spark-400` | `#FF7A3D` | Orange text on ink |
| `danger-on-paper` / `success-on-paper` | `#B91C1C` / `#047857` | Error and success text on paper (6.1:1 / 5.2:1). The `danger` and `success` colours are for ink only |

**Rule: orange means "AI is working".** Use it for the `generating` status, progress and small markers, and never for a big button. Blue is the action colour.

### Lecture status → badge

| Status | Class | Colour |
|---|---|---|
| `uploaded` | `badge badge-uploaded` | grey |
| `transcribing` | `badge badge-transcribing` | blue |
| `generating` | `badge badge-generating` | orange |
| `ready` | `badge badge-ready` | green |
| `failed` | `badge badge-failed` | red |

Always show the status word, and add an icon if you can. Colour alone is not enough.

## Fonts

- **Geist** (`font-sans`): headings and body. It's a clean grotesk, close to the reference.
- **Geist Mono** (`font-mono`): eyebrow labels, badges, timestamps, durations, quiz numbers like `01 / 10`. Use `tabular-nums` for timers.
- **Noto Sans Devanagari** is the fallback, so Hindi or Hinglish lecture notes render properly.

Type scale (Tailwind defaults): `text-xs` 12 · `text-sm` 14 · `text-base` 16 (body, minimum on mobile) · `text-lg` 18 · `text-2xl` 24 · `text-4xl` 36 · `text-6xl` 60 (hero only). Headings use 600 weight with tight tracking, body uses 400, labels use 500.

## Spacing and layout

- Spacing uses the 4px Tailwind scale. Stick to `2 3 4 6 8 12 16 24` (8–96px).
- Inside a card: `p-6`. Gaps between cards: `gap-4` on mobile, `gap-6` on desktop. Between sections: `py-16 md:py-24`.
- Wrap pages in `.page` (max 1152px, 16px side padding, 32px from 768px up).
- Keep notes text inside `max-w-prose` (~70 characters per line).
- Breakpoints: Tailwind defaults. Design at 375px first.

## Components

```html
<button class="btn btn-primary">Upload lecture</button>   <!-- one per screen -->
<button class="btn btn-secondary">Download PDF</button>
<button class="btn btn-ghost btn-sm">Cancel</button>
<button class="btn btn-danger">Delete</button>

<div class="card">…</div>                       <!-- default surface -->
<a class="card card-interactive">…</a>          <!-- lecture row / clickable -->
<div class="card card-ai">…</div>               <!-- AI output highlight, max one per view -->
<div class="paper p-8">…</div>                  <!-- dialogs, notes, flashcards -->

<span class="eyebrow">Flashcards</span>
<label class="label" for="email">Email</label><input id="email" class="input" type="email" autocomplete="email">
<span class="badge badge-generating">Generating</span>
<div class="skeleton h-4 w-2/3"></div>
<div aria-hidden="true" class="bg-grid absolute inset-0 -z-10"></div>  <!-- decorative only -->
```

- Buttons and inputs are at least 44px tall. Every button has a hover, press, disabled and `aria-busy` state.
- Radius is crisp: 4px for chips, 6px for buttons and inputs, 10px for cards, 14px for dialogs.
- Shadows are only for floating things (`shadow-pop`). Everything else uses borders.
- Icons: use one outline set (Lucide or Phosphor) at a 1.5px stroke. No emoji as icons.
- Motion: 150ms for hover, `ease-out-soft` for entering. `prefers-reduced-motion` is handled globally.
  - `animate-fade-up` for page-load entrance (stagger with `animationDelay` in steps of ~80ms).
  - `<Reveal delay={…}>` (in `src/components/Reveal.tsx`) for scroll-in fade-up.
  - `animate-float`, `animate-wave`, `animate-flow` (SVG dashes), `animate-travel` for decorative motion. Use one or two per view.
  - `.flip` / `.flip-inner` / `.flip-front` / `.flip-back` with `data-flipped` for flashcards.

## Don'ts

- No raw hex in components. Use tokens.
- No white text on `brand-500` or `spark-500`.
- No big gradients or glassmorphism. The reference gets its feel from lines and restraint.
- No grey text darker than `fg-subtle` on ink.
