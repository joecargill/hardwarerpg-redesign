# Design System Guide — Hardware RPG Website

This guide is the self-contained visual specification for the **Hardware RPG** website, built on **Tailwind CSS v4** (`@theme inline`), self-hosted WOFF2 typography, and native **`color-scheme` / `light-dark()`** monochrome theming.

---

## 1. Typography (Self-Hosted WOFF2)

All fonts are self-hosted in `public/fonts/` and declared via `@font-face` with `font-display: swap`:

| Token | Font Family | Weights | Role |
| :--- | :--- | :--- | :--- |
| `--font-sans` (default) | **Barlow** | 400, 400i, 500, 600, 700 | Headings, body prose, navigation, UI labels |
| `--font-mono` | **IBM Plex Mono** | 400, 500, 600, 700 | Kickers, breadcrumbs/pager labels, `⌘K` hint, prices/dice/stats (`tabular-nums`) |
| `--font-display` | **Chakra Petch** | 600, 700 | Brand wordmark and display accents |

Do not use serif fonts (`font-serif`) anywhere in website views.

---

## 2. Geometry & Border-Based Separation

- **Sharp `0px` corners:** All containers, cards, buttons, inputs, badges, and tables use `0px` border radius (`--radius-outer: 0px`, `--radius-inner: 0px`). Do not use rounded corners or pills.
- **Module Frame (`.panel-module`):** Structural index cards and featured containers use a `2px` `--ds-line-strong` frame with a `22px` top-left chamfered bevel (`clip-path: polygon(22px 0, 100% 0, 100% 100%, 0 100%, 0 22px)`) and an inverted `.panel-module-bar` header (`background-color: var(--ds-line-strong)`, `color: var(--ds-surface)`).
- **Border discipline:**
  - `--ds-line-strong` (`1px` or `2px`): structural frames, header bar, active buttons, form inputs, index cards.
  - `--ds-line` (`1px`): table rules, TOC rail border, section dividers, subtle separators.
  - Hover states use a neutral surface shift (`--ds-control-hover`); primary CTAs use inverted solid fills (`--ds-accent` / `--ds-accent-ink`).

---

## 3. Monochrome Tokens & Light/Dark Theming

The site defaults to OS preference via `<meta name="color-scheme" content="light dark">` and `:root { color-scheme: light dark; }`. A 3-state header switcher (`System` / `Light` / `Dark`) persists to `localStorage` and updates `<meta name="color-scheme">` in `<head>` before first paint (zero FOUC).

| Semantic Token | Light Mode | Dark Mode | Usage |
| :--- | :--- | :--- | :--- |
| `--ds-canvas` / `--ds-surface` | `oklch(1 0 0)` | `oklch(0.21 0 0)` | Page and primary container backgrounds |
| `--ds-surface-raised` / `-well` | `oklch(1 0 0)` | `oklch(0.24 0 0)` | Elevated dropdowns, code blocks, striped table rows |
| `--ds-control-hover` | `oklch(0.94 0 0)` | `oklch(0.28 0 0)` | Hover feedback on nav links, buttons, search results |
| `--ds-accent` / `--ds-accent-ink` | `oklch(0.10 0 0)` / `1` | `oklch(0.88 0 0)` / `0.21` | Primary CTA buttons, active focus/scroll markers |
| `--ds-ink` / `-muted` / `-subtle` | `0.10` / `0.46` / `0.55` | `0.90` / `0.74` / `0.66` | Primary text, secondary labels, subtle hints |
| `--ds-line-strong` | `oklch(0.12 0 0)` | `oklch(0.82 0 0)` | Outer frames, primary buttons, inputs, active bars |
| `--ds-line` | `oklch(0.70 0 0)` | `oklch(0.52 0 0)` | Dividers, table borders, TOC rail |

### Dark Mode Contrast Targets

Dark mode avoids pure `#000` and `#fff` to reduce halation. Keep every pairing at or above WCAG AA against `--ds-surface` (`oklch(0.21 0 0)`):

| Pairing | Contrast | Target |
| :--- | :--- | :--- |
| `--ds-ink` (`0.90`) | ~13.2:1 | AAA body text |
| `--ds-ink-muted` (`0.74`) | ~7.7:1 | AAA body text |
| `--ds-ink-subtle` (`0.66`) | ~5.7:1 | AA body text |
| `--ds-accent-ink` on `--ds-accent` | ~12.3:1 | AAA button text |
| `--ds-line-strong` (`0.82`) | ~10.3:1 | ≥ 3:1 UI components |
| `--ds-line` (`0.52`) | ~3.2:1 | ≥ 3:1 UI components |

---

## 4. Static-Site Layout & Reading Conventions

- **Brand SVG (`logo.svg`):** Uses `fill="currentColor"` so it automatically inherits `--ds-ink` in both light and dark modes.
- **Rules 3-Column Grid:**
  - `≥ 1100px`: `250px` sticky left section sidebar | `minmax(0, 1fr)` prose column (`~68–72ch` max line length) | `230px` sticky right **"On this page"** rail.
  - `760px – 1099px`: Left sidebar collapses into the header `Menu` drawer; breadcrumbs appear above the prose column; **"On this page"** rail remains visible.
  - `< 760px`: Single column; **"On this page"** renders as a collapsible inline toggle below `<h1>`.
- **Tables:** Wrap wide tables in a horizontal-scroll container, apply `font-variant-numeric: tabular-nums` to dice/cost/stat columns, and align consecutive roll/price tables with fixed column proportions.
- **Tailwind v4 `hidden` rule:** Never place `hidden` on the same element as `flex`, `inline-flex`, `grid`, or `block`. Wrap hidden regions in a dedicated `<div class="hidden">` (or toggle via `[hidden]` with explicit CSS display rules).
