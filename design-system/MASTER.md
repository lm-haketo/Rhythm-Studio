# Rhythm Studio — Design System (`MASTER.md`)

> Synthesized via **ui-ux-pro-max** design intelligence (`Dark Mode OLED` + `Hardware DAW Console` + `Editorial Writing Studio` + `Bento Grid`) tailored for **Rhythm Studio** (Vietnamese Rap Storytelling Assistant, 100% local-first).

---

## 1. Visual Direction & Core Philosophy

- **Aesthetic**: **Obsidian Hardware Console × Editorial Writing Studio**. Deep low-glare studio canvas (`#090B10`) with tactile recessed wells for DAW controls (Transport, BPM, Timeline, Command Search) and subtly lit elevated cards for creative content (Lyrics, Story Beats, Rhymes, Adlibs).
- **Anti-Patterns (FORBIDDEN)**:
  - Flat monotonous gray boxes (`border + flat bg` with zero depth hierarchy).
  - Enterprise admin dashboard look (harsh white tables, generic blue buttons, cluttered chrome).
  - External CDN requests (NO Google Fonts CDN, NO external images/scripts — **0 outbound requests**).
  - Thin fonts (`font-weight < 400`) that break Vietnamese diacritics.
  - Emojis as structural UI icons (always use `lucide-react` SVG icons with `aria-hidden="true"` when beside text).
  - Layout-shifting hover animations (only animate `transform`, `opacity`, `border-color`, `background-color`, `box-shadow`).

---

## 2. Color Tokens & Contrast (WCAG AA >= 4.5:1)

| Token | CSS Variable | Hex | Role |
|---|---|---|---|
| **Well (Recessed)** | `--c-well` | `#06080C` | Hardware transport bar, timeline track wells, search command input |
| **Canvas** | `--c-canvas` | `#0A0D12` | App backdrop with subtle ambient amber/sky studio radial glow |
| **Panel** | `--c-panel` | `#111620` | Sidebar, Right Panel, Top Bar, Modal body |
| **Elevated** | `--c-elevated` | `#19202E` | Cards, active tabs, dropdowns, floating bars |
| **Hover** | `--c-hover` | `#232D3F` | Interactive hover surface |
| **Border / Line** | `--c-line` | `#273246` | Structural hairline dividers |
| **Ink Primary** | `--c-ink` | `#F4F6FA` | Primary headings & lyrics text (~16:1 on panel) |
| **Ink Secondary** | `--c-ink-2` | `#AEBCD1` | Body copy, descriptions, labels (~9:1 on panel) |
| **Ink Muted** | `--c-ink-3` | `#8494AD` | Metadata, hints, timestamps (~5.2:1 on panel — WCAG AA) |
| **Beat Accent** | `--c-beat` | `#F59E0B` | Primary CTA, Playhead, Downbeat, Active Studio LED |
| **Synced / OK** | `--c-ok` | `#10B981` | Local save LED, balanced flow density, success |
| **Warning** | `--c-warn` | `#F97316` | Dense flow warning, soft audio size warning |
| **Danger** | `--c-danger` | `#EF4444` | Overloaded density, destructive delete actions |
| **Info / Sky** | `--c-info` | `#38BDF8` | Phonology / Rhyme highlight accent |

### 8 Rhyme-Scheme Color Slots (`--rhyme-0` .. `--rhyme-7`)
Used consistently across Lyrics Editor, Rhyme Finder, and Flow Timeline. Always pair color with underline style (`solid` = perfect, `dashed` = near/slant, `double` = multisyllabic) for color-blind accessibility:
- `0`: `#38BDF8` (Sky) · `1`: `#F472B6` (Rose) · `2`: `#A78BFA` (Violet) · `3`: `#34D399` (Mint)
- `4`: `#FBBF24` (Gold) · `5`: `#FB7185` (Coral) · `6`: `#2DD4BF` (Teal) · `7`: `#C084FC` (Orchid)

### 7 Adlib Category Tokens (`--adlib-*`)
- `hype`: `#F59E0B` · `echo`: `#38BDF8` · `response`: `#A78BFA` · `emphasis`: `#FB7185`
- `background`: `#94A3B8` · `atmospheric`: `#2DD4BF` · `breath_pause`: `#64748B` (dashed border)

---

## 3. Typography (Self-Hosted Only)

- **UI & Lyrics**: `Be Vietnam Pro` (`@fontsource/be-vietnam-pro` weights `400, 500, 600, 700`).
  - Lyrics Editor line-height: `1.8` for clean rhyme highlights & Vietnamese tone marks.
  - Display headings: `font-bold tracking-tight text-ink`.
- **DAW Telemetry**: `JetBrains Mono` (`@fontsource/jetbrains-mono` weights `400, 500, 600`) with `.tabular-nums` for BPM, `Bar.Beat.Tick`, syllable counts, phonetic scores, and percentages.

---

## 4. Shared Studio Utility Classes (`src/styles/index.css`)

All Wave 2 modules (`rhyme-finder`, `rhyme-bank`, `flow-lab`, `workspace`, `adlib-studio`) SHOULD use these shared classes for instant visual cohesion:

| Class | Purpose |
|---|---|
| `.studio-well` | Recessed dark hardware console container (`#06080C`, inset shadow, crisp hairline border) |
| `.studio-card` | Elevated studio card with subtle vertical gradient + top specular rim (`inset 0 1px 0 rgba(255,255,255,0.06)`) |
| `.studio-card-interactive` | `.studio-card` with smooth `150ms` hover border/elevation glow & subtle active press feedback |
| `.studio-glass` | Translucent dark surface (`backdrop-blur-[8px]`) for popovers and sticky headers |
| `.studio-ledger` | Hairline top/bottom bordered list with `divide-y divide-line` |
| `.studio-ledger-row` | Interactive ledger row (`hover:bg-hover/60`) |
| `.studio-section-head` | Uppercase section header with bottom hairline divider |
| `.studio-readout` | Hardware LCD readout pill (`JetBrains Mono`, `tabular-nums`, recessed well, amber/info glow) |
| `.studio-label` | Uppercase console micro-label (`11px`, `tracking-[0.08em]`, `font-semibold`, `text-ink-3`) |
| `.studio-tab-rail` | Segmented switch container (recessed well with `p-1` gap) |
| `.studio-tab` / `.studio-tab-active` | Segmented switch button & active elevated pill |
| `.studio-led` | `6px` glowing hardware status indicator dot (combine with `bg-ok`, `bg-beat`, `bg-danger`) |
| `.studio-kbd` | Tactile keyboard shortcut keycap (`Space`, `S`, `R`, `←/→`) |
| `.studio-input` | Unified dark input/select styling with recessed background & warm amber focus ring |

---

## 5. Motion, Spacing & Accessibility Rules

- **Spacing Rhythm**: 4px/8px grid (`gap-2`, `gap-3`, `p-4`, `p-5`, `space-y-5`).
- **Motion Timing**:
  - Micro-interactions (hover, toggle, chip select): `150ms cubic-bezier(0.22, 1, 0.36, 1)`.
  - Drawers / Modals: `200ms cubic-bezier(0.22, 1, 0.36, 1)`.
  - 60fps Playhead: `requestAnimationFrame` + DOM `transform: translateX(...)` (0 React re-renders).
  - Always respect `@media (prefers-reduced-motion: reduce)`.
- **Accessibility & Responsive**:
  - Visible `:focus-visible` amber ring on every interactive element.
  - Decorative `lucide-react` icons inside labeled buttons carry `aria-hidden="true"`.
  - Icon-only buttons carry explicit `aria-label`.
  - Verified zero horizontal overflow (`scrollWidth - innerWidth <= 2px`) at `1440px`, `768px`, `390px`.
  - Do NOT nest `<main>` inside `<main>` (feature pages use `<div>` or `<section>`).
