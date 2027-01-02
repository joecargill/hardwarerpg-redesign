# Site Architecture Guide — Hardware RPG Website

This guide documents the static-site architecture, content separation contract, and Cloudflare Pages deployment pipeline for the **Hardware RPG** website.

---

## 1. Stack & Deployment

- **Framework:** Astro (static output)
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`)
- **Search:** Pagefind static search index (`astro build && pagefind --site dist`)
- **Runtime:** Node.js `22.21.1` (`.tool-versions`, `.node-version`)
- **Hosting:** Cloudflare Pages (`npm run build` → `dist/`)

---

## 2. Repository Layout

```text
rules/
  playtest/             # Pure Markdown ruleset (CC-BY-SA 4.0)
    wip/                # Local-only uncommitted drafts (gitignored, excluded from build)
src/
  content.config.ts     # Astro Content Layer loader for rules/playtest/
  layouts/              # BaseLayout, RulesLayout
  components/           # SiteHeader, MobileDrawer, RulesToc, SiteSearch, SiteFooter, ThemeToggle, BrandLogo
  lib/                  # rules-nav, remark-playtest-links, rehype-prose-enhancements
  styles/               # fonts, tokens, base, prose, global
  pages/                # index.astro + playtest/[...slug].astro
public/
  _redirects            # Cloudflare Pages redirects (/rules -> /playtest/ 302)
  favicons/             # Favicons, Apple touch icon, and web app manifest
  fonts/                # Self-hosted WOFF2 fonts
  img/                  # Brand SVG logo
docs/                   # Engineering documentation (never published)
```

---

## 3. Content Separation Contract

1. **Pure Markdown in `rules/playtest/`:** Rules files use standard Astro minimal YAML frontmatter (`title`, optional `description`, optional `order`, optional `wip` boolean or custom notice string) validated by `src/content.config.ts` — no third-party layout or CMS frontmatter keys (`layout`, `parent`, `has_children`, `nav_order`, `redirect_from`), no `.mdx`, and no Astro imports or HTML/CSS layout coupling. The Astro layout renders `<h1>{entry.data.title}</h1>`, Markdown bodies start at `##`, and directory structure defines section hierarchy.
2. **URL Mapping:** All playtest rules are served under `/playtest/` (e.g. `rules/playtest/index.md` → `/playtest/`, `rules/playtest/core-rules.md` → `/playtest/core-rules/`, `rules/playtest/marketplace/armory.md` → `/playtest/marketplace/armory/`).
3. **WIP Isolation:** `rules/playtest/wip/` is ignored in `.gitignore` and excluded from `src/content.config.ts` (`!**/wip/**`).
4. **Docs Exclusion:** `AGENTS.md`, `CONTRIBUTING.md`, and `docs/` live outside `src/pages/` and `rules/`, ensuring they are never emitted into `dist/` or indexed by Pagefind.

---

## 4. Navigation & Two-Column Layout

- **Landing Page (`/`):** Minimal hero with Hardware wordmark, concise intro copy, and primary CTA to `/playtest/`.
- **Header:** Brand logo (`/`), **Rules** link (`/playtest/` on click, section dropdown on hover), **Resources** dropdown (**Character Sheet** on Itch.io and an unclickable **Terminal VTT** placeholder with a `Coming soon` badge), search input (`⌘K` / `Ctrl K`), desktop icon-only theme toggle (`>= 960px`), and `< 960px` menu trigger.
- **Two-Column Rules Layout (`RulesLayout.astro`):**
  - `>= 960px`: Sticky, independently scrollable left sidebar (`280px`) hosting `RulesToc` | generous centered prose column (no right-hand TOC rail).
  - `< 960px`: Single column; the sticky header menu button opens `MobileDrawer` displaying the Hardware logo, expandable **Rules** first (hosting `RulesToc` with active page auto-expanded and one-tap subsection jumps), expandable **Resources** (**Character Sheet** and unclickable **Terminal VTT** `Coming soon`) after **Rules**, and a centered icon-only theme toggle separated at the bottom, with breadcrumbs above `<h1>`.
- **Footer:** License section (CC-BY-SA 4.0 rules attribution and GitHub source link).
