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
  layouts/              # BaseLayout, HomeLayout, RulesLayout
  components/           # Header, SidebarNav, OnThisPage, Pager, Breadcrumbs, Search, ThemeToggle
  styles/               # Monochrome tokens, fonts, base, components, prose
  pages/                # index.astro + playtest/[...slug].astro
public/
  fonts/                # Self-hosted WOFF2 fonts
  _redirects            # Cloudflare Pages redirects (e.g. /wip -> /playtest/)
docs/                   # Engineering documentation (never published)
```

---

## 3. Content Separation Contract

1. **Pure Markdown in `rules/playtest/`:** Rules files use standard Astro minimal YAML frontmatter (`title`, optional `description`, optional `order`) validated by `src/content.config.ts` — no legacy Jekyll keys (`layout`, `parent`, `has_children`, `nav_order`, `redirect_from`), no `.mdx`, and no Astro imports or HTML/CSS layout coupling. The Astro layout renders `<h1>{entry.data.title}</h1>`, Markdown bodies start at `##`, and directory structure defines section hierarchy.
2. **URL Mapping:** All playtest rules are served under `/playtest/` (e.g. `rules/playtest/index.md` → `/playtest/`, `rules/playtest/core-rules.md` → `/playtest/core-rules/`, `rules/playtest/marketplace/armory.md` → `/playtest/marketplace/armory/`).
3. **WIP Isolation:** `rules/playtest/wip/` is ignored in `.gitignore` and excluded from `src/content.config.ts` (`!**/wip/**`).
4. **Docs Exclusion:** `AGENTS.md`, `CONTRIBUTING.md`, and `docs/` live outside `src/pages/` and `rules/`, ensuring they are never emitted into `dist/` or indexed by Pagefind.

---

## 4. Navigation & External Links

- **Landing Page (`/`):** Minimal hero with Hardware wordmark, concise intro copy, primary CTA to `/playtest/`, and secondary link to **Terminal** (`https://terminal.hardwarerpg.com`).
- **Header:** Brand logo (`/`), **Rules** dropdown (`/playtest/` and top-level sections), **Terminal** (`https://terminal.hardwarerpg.com`), search input (`⌘K` / `Ctrl K`), theme switcher, and `< 960px` full-screen mobile menu drawer.
- **Footer:** CC-BY-SA 4.0 + Cairn attribution, MIT notice for website code, and GitHub repository link.
