# OpenWeights Design System Specification

A single, unified UI specification synthesized from six industry design systems and tailored to OpenWeights' **Alpine Editorial Atlas** identity.

| Source System | What OpenWeights Adopts |
|---|---|
| **Apple HIG** *(Base)* | Clarity, deference, hierarchy, accessible typography, >=44px touch targets on primary mobile controls, crisp focus & modal behavior, WCAG AA+ contrast. |
| **Microsoft Fluent 2** | Strict 4px micro-unit foundation, semantic surface/stroke/elevation tokens, unified border-radius ladder, consistent interactive state ramps. |
| **Atlassian Design System** | 8px macro whitespace rhythm (`8 / 16 / 24 / 32 / 48 / 64px`), generous breathing room between content groups, scannable card interiors. |
| **IBM Carbon** | Disciplined spacing tokens, crisp 1px hairlines, `tabular-nums` alignment for all numeric/technical telemetry, dense-data table legibility. |
| **Google Material 3** | Responsive layout breakpoints (Compact `<640px`, Medium `640–1023px`, Expanded `>=1024px`), adaptive margins (`16 / 24 / 32px`), clear pane hierarchy. |
| **Ant Design** | Structured 12/24-column dashboard & catalog grids, consistent `16px` / `24px` gutters, disciplined filter-bar + card-grid + detail-drawer alignment. |

---

## 1. Spacing Scale (Strict 4px / 8px — ZERO Mixed Scales)

Every margin, padding, and gap MUST come from this exact ladder. **Never use arbitrary off-scale values** (`7px`, `9px`, `13px`, `15px`, `18px`, `22px`, `31px`, `33px`, `p-3.5`, `py-2.5`, `gap-2.5`, `gap-1.5` on macro layouts, etc.).

| Token | Value | Tailwind | Usage |
|---|---|---|---|
| `--space-1` | `4px` | `1` | Tight icon-to-label micro gap, badge padding-y |
| `--space-2` | `8px` | `2` | Inline chip gap, compact control padding, label-to-input |
| `--space-3` | `12px` | `3` | Dense card internal spacing, form control padding-x |
| `--space-4` | `16px` | `4` | Standard mobile page gutter, grid gutter (compact/medium), sub-card padding |
| `--space-6` | `24px` | `6` | Primary card padding, desktop grid gutter, tablet page margin, subsection gap |
| `--space-8` | `32px` | `8` | Desktop page margin, major block spacing within a section |
| `--space-12` | `48px` | `12` | Vertical rhythm between major page sections |
| `--space-16` | `64px` | `16` | Footer top separation, major page breathing room |

**Rule:** Inside compact inline controls/badges, `4px / 8px / 12px` (`1 / 2 / 3`). Between cards, grids, and sections, ONLY the 8px macro steps (`16 / 24 / 32 / 48 / 64px` = `4 / 6 / 8 / 12 / 16`).

---

## 2. Layout Grid & Responsive Rules (Material 3 + Ant Design + Carbon)

### Canonical Page Container
Every page uses **ONE** outer container width so navigation, heroes, grids, and footers align vertically along the exact same rails across the entire site:
- **Container:** `mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-8` (`--container-max: 1200px`)
- **Narrow reading/article container** (only for single-column long-form text like `GuideArticlePage`, `NotFoundPage`): `mx-auto w-full max-w-[800px] px-4 sm:px-6`
- **Page vertical padding:** `py-6 sm:py-8 lg:py-12` with `space-y-8 lg:space-y-12` between major sections.

### Breakpoints & Columns
| Window Class | Width | Columns | Gutter | Margin |
|---|---|---|---|---|
| **Compact** (Phone) | `< 640px` | 1 col (4-col conceptual) | `16px` (`gap-4`) | `16px` (`px-4`) |
| **Medium** (Tablet) | `640px – 1023px` | 2 col (8-col conceptual) | `16px` (`gap-4`) | `24px` (`px-6`) |
| **Expanded** (Desktop) | `>= 1024px` | 3–4 col / 12-col dashboard | `24px` (`gap-6`) | `32px` (`px-8`) |

- **Zero horizontal overflow (`scrollWidth <= innerWidth`)** at `390px` and `1440px` on every route.
- Wide tables and code blocks scroll internally inside a bordered container with `tabIndex={0}` and `aria-label`.

---

## 3. Typography System (Apple HIG + Carbon)

Three families, zero drift:
- **Display & Headings (`--font-display`):** `"Plus Jakarta Sans", "Inter", -apple-system, sans-serif` — use `font-display` on ALL page and section headings (replace legacy `font-serif` drift on cards/headings so headings are 100% consistent site-wide; reserve italic serif ONLY for the hero `<em>AI Atlas.</em>` signature mark).
- **UI & Body (`--font-sans`):** `"Inter", -apple-system, sans-serif`
- **Telemetry & Code (`--font-mono`):** `"JetBrains Mono", ui-monospace, monospace` — ALWAYS paired with `tabular-nums` for numbers, VRAM, tok/s, download sizes, and counts.

| Role | Size | Line Height | Weight | Tracking |
|---|---|---|---|---|
| **Hero Display** | `clamp(2.25rem, 4.5vw, 4rem)` (`36–64px`) | `1.08` | `700` | `-0.035em` |
| **Page H1** | `clamp(1.875rem, 3.2vw, 3rem)` (`30–48px`) | `1.10` | `700` | `-0.03em` |
| **Section H2** | `clamp(1.25rem, 1.8vw, 1.5rem)` (`20–24px`) | `1.25` | `700` | `-0.025em` |
| **Card H3** | `1rem – 1.125rem` (`16–18px`) | `1.30` | `600` | `-0.015em` |
| **Body** | `0.9375rem` (`15px`) or `0.875rem` (`14px`) | `1.55` | `400` | `0` |
| **Meta / Caption** | `0.75rem` (`12px`) | `1.40` | `500` | `0` |
| **Overline / Eyebrow** | `0.6875rem` (`11px`) | `1.20` | `600` | `+0.12em` (mono uppercase) |

- Never use unreadable micro-text under `11px` (`text-[8.5px]`, `text-[9px]`, `text-[9.5px]`, `text-[10px]` are banned — minimum text size is `11px` for mono badges/overlines and `12px` for readable labels!).

---

## 4. Radii, Elevation & Color Tokens (Fluent 2 + Alpine Editorial Atlas)

### Border Radius Scale (Exact 6 Values — ZERO random `7px`, `9px`, `15px`, `30px`)
- `--radius-xs: 4px` (`rounded`) — `<kbd>`, inline code snippets
- `--radius-sm: 8px` (`rounded-lg`) — Buttons, inputs, selects, header controls
- `--radius-md: 12px` (`rounded-xl`) — Nested sub-cards, terminals, callouts, list rows
- `--radius-lg: 16px` (`rounded-2xl`) — Primary cards, panels, modals, dialogs
- `--radius-xl: 24px` (`rounded-3xl`) — Dark Alpine Hero Plates
- `--radius-pill: 9999px` (`rounded-full`) — Filter chips, fit badges, status pills, primary pill CTAs

### Elevation & Surfaces
- **Level 0 (`--bg-page`):** Canvas (`#f5f3ee` light / `#111110` dark)
- **Level 1 (`--bg-surface` + `1px solid var(--border-hairline)` + `--shadow-card`):** Top-level cards & panels (`#ffffff` light / `#1a1917` dark)
- **Level 2 (`--bg-subtle` + `1px solid var(--border-hairline)`, zero shadow):** Recessed sub-cards, table headers, segmented controls (`#f1efe9` light / `#252421` dark)
- **Level 3 (`--bg-surface` + `1px solid var(--border-strong)` + `--shadow-studio`):** Modals, drawers, elevated hero cards
- **Terminal (`ow-terminal-surface`):** Warm charcoal `#161513` with `#2e2c28` border in BOTH themes.

### Mineral Pigment Palette (Strict WCAG AA Contrast)
- **Signal (Primary Action / Active Indicator):** `#a83b1c` light (`>= 5.6:1` on stone/white), `#e86a42` dark text/icons, `#c24620` dark button fill with `#ffffff` text (`>= 4.8:1`) — OR `#e86a42` with `#141311` ink.
- **Forest (Runs Great / Verified / Connected):** `#175745` light / `#3db893` dark
- **Ochre (Tight Fit / Companion Tool / Caution):** `#8f5e11` light (`>= 5.0:1`) / `#e0a84b` dark
- **Ultra (Category / Technical Accent):** `#1e3f8a` light / `#7aa2ff` dark
- **Plum (Won't Fit / Retired):** `#7f2f4c` light / `#e07b9d` dark
- **Muted text:** `#5c584f` light (`>= 6.2:1` on `#f5f3ee`) / `#b0aaa0` dark (`>= 7.4:1` on `#1a1917`).
- **Banned:** ZERO emojis, ZERO `bg-clip-text` gradients, ZERO Tailwind `blue-*`/`sky-*`/`cyan-*`/`indigo-*` utility classes.

---

## 5. Interactive Controls & Accessibility (Apple HIG Base)

- **Control Heights (Uniform Ladder):**
  - Primary CTA button / main inputs: `min-h-[44px]` on mobile, `h-10` (`40px`) or `h-11` (`44px`) on desktop.
  - Standard secondary button / segmented tab / header action: `min-h-[36px]` (`h-9`) on desktop, `min-h-[40px]` or `min-h-[44px]` on mobile where space allows (header icon row `h-9 w-9` = `36px` so `390px` header fits 5 controls with zero overflow).
  - Compact filter chip / badge action: `min-h-[32px]` (`py-1.5 px-3`) on desktop, `min-h-[36px]` on mobile.
- **Focus Ring:** `2px solid var(--link-wiki)` with `2px` offset (`:focus-visible`) on every interactive element and `tabIndex={0}` scrollable region.
- **Color is Never the Only Signal:** Every fit status (`Runs Great`, `Tight Fit`, `Won't Fit`, `Retired`) pairs color with a clear text label and/or icon.
- **Motion:** Single curve `--ease-atlas: cubic-bezier(0.22, 1, 0.36, 1)`, durations `150ms` (hover/press) and `240ms` (panel/drawer), fully disabled under `prefers-reduced-motion: reduce`.
