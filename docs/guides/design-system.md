# Design System Guide — Hardware RPG Website

This guide is the self-contained visual specification for the **Hardware RPG** website, built on **Tailwind CSS v4** (`@theme inline`), self-hosted WOFF2 typography, and native **`color-scheme` / `light-dark()`** monochrome theming.

The site is a **content-focused reference website** designed for comfortable long-form reading and fast lookup rather than a dense interactive application. It pairs crisp monochrome typography, `oklch()` neutral tokens, sharp `0px` geometry, a clear heading hierarchy, and monospace `tabular-nums` for numerical data with understated navigation and generous whitespace around prose.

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

## 2. Geometry & Borders

- **Sharp `0px` corners:** All containers, cards, buttons, inputs, and tables use `0px` border radius (`--radius-outer: 0px`, `--radius-inner: 0px`). Do not use rounded corners or pills.
- **Restrained framing:** Keep navigation, headers, and surrounding interface elements understated—avoid dense app-style boxed panels or heavy dashboard widgets around prose. Favor whitespace, hairline dividers (`--ds-line`), and subtle left-edge structural accents (`--ds-line-strong`) for active navigation states.
- **Sparing Module Frame, Chamfered Page Title Bars & Index Cards:** Reserve 45-degree chamfered top-left corners (`clip-path: polygon(...)`) for standard rules page title bars (`.page-title-bar` inverted monochrome `<h1>` bars) and `.panel-module` accents; index pages use a larger plain display-scale `<h1>` (`.page-title-index`) without a background bar. Index page link cards (`.index-card`) use a `2px` `--ds-card-border` (`--ds-line-strong` in light mode, muted `--ds-line` in dark mode so heavy borders do not compete with text on dark backgrounds), a `4px` left border, and a `10px` bottom-right 45-degree bevel (`corner-shape: bevel` with `clip-path` + `linear-gradient` fallback), while page pagination buttons (`.pager-card`) use a uniform `1px` `--ds-line` border on all four sides (darkening to `--ds-line-strong` on hover).
- **Border & Divider Discipline:**
  - Avoid redundant horizontal rules (such as dividers under page `<h1>` titles or above bordered navigation cards).
  - `--ds-line-strong` (`1px` or `2px`): header divider, active nav bar, primary buttons, form inputs, card left-accent.
  - `--ds-line` (`1px`): section `H2` underlines, table rules, footer divider, subtle separators.
  - Hover states use a neutral surface shift (`--ds-control-hover`); primary CTAs and page title bars use inverted solid fills (`--ds-accent` / `--ds-accent-ink`).

---

## 3. Monochrome Tokens & Light/Dark Theming

The site defaults to OS preference via `<meta name="color-scheme" content="light dark">` and `:root { color-scheme: light dark; }`. An icon-only theme toggle (sun/moon icon button matching Terminal VTT, placed to the right of search in the desktop navbar and centered at the bottom of the mobile drawer) reflects the active OS preference initially, stores explicit overrides to `localStorage`, reverts to system default (`light dark`) when toggled back, and updates `<meta name="color-scheme">` in `<head>` before first paint (zero FOUC).

| Semantic Token | Light Mode | Dark Mode | Usage |
| :--- | :--- | :--- | :--- |
| `--ds-canvas` / `--ds-surface` | `oklch(1 0 0)` | `oklch(0.21 0 0)` | Page and primary container backgrounds |
| `--ds-surface-raised` / `-well` | `oklch(0.985 0 0)` / `0.965` | `oklch(0.24 0 0)` | Elevated dropdowns, code blocks, quote blocks |
| `--ds-table-head` | `oklch(0.90 0 0)` | `oklch(0.31 0 0)` | Table header row background |
| `--ds-table-stripe` | `oklch(0.965 0 0)` | `oklch(0.245 0 0)` | Alternating (even) table body row background |
| `--ds-control-hover` | `oklch(0.94 0 0)` | `oklch(0.28 0 0)` | Hover feedback on nav links, buttons, search results |
| `--ds-accent` / `--ds-accent-ink` | `oklch(0.10 0 0)` / `1` | `oklch(0.88 0 0)` / `0.21` | Primary CTA buttons, active focus/scroll markers |
| `--ds-ink` / `-muted` / `-subtle` | `0.10` / `0.42` / `0.52` | `0.90` / `0.74` / `0.66` | Primary text, secondary labels, subtle hints |
| `--ds-line-strong` | `oklch(0.12 0 0)` | `oklch(0.82 0 0)` | Outer frames, primary buttons, inputs, active bars |
| `--ds-line` | `oklch(0.70 0 0)` | `oklch(0.52 0 0)` | Dividers, table borders, sidebar border |

---

## 4. Static-Site Layout & Reading Conventions

- **Brand SVG (`BrandLogo.astro` / `logo.svg`):** Uses `fill="currentColor"` so it automatically inherits `--ds-ink` in both light and dark modes.
- **Two-Column Documentation Layout:**
  - `≥ 960px`: `280px` sticky, independently scrollable left unified TOC sidebar | generous centered prose column (`~68–72ch` prose measure, wider table container). No right-hand TOC rail.
  - `< 960px`: Single column; the sticky header `Menu` button opens the full-screen drawer hosting the exact same unified nested TOC; breadcrumbs appear above `<h1>`.
- **Tables:** Wrap wide tables in a focusable horizontal-scroll region (`tabindex="0"`, `role="region"`), apply `font-variant-numeric: tabular-nums` in IBM Plex Mono to dice/cost/stat columns, and align consecutive roll/price tables with consistent column proportions.
- **Tailwind v4 `hidden` rule:** Never place `hidden` on the same element as `flex`, `inline-flex`, `grid`, or `block`.
