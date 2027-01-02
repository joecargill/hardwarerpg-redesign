# AGENTS.md — Hardware RPG Website

This repository hosts the static website for **Hardware RPG** (`https://hardwarerpg.com`), built with **Astro**, **Tailwind CSS v4**, and **Pagefind**, and deployed to **Cloudflare Pages**.

---

## Navigation — Read Before Editing

This file holds project invariants only. Before working on a task, read the relevant guide(s):

| When working on... | Read first |
| :--- | :--- |
| UI tokens, typography, light/dark mode, geometry, prose/tables | [docs/guides/design-system.md](docs/guides/design-system.md) |
| Astro layout/routing, `rules/playtest/` content contract, Pagefind, Cloudflare Pages | [docs/guides/site-architecture.md](docs/guides/site-architecture.md) |
| Commit messages, git hooks, PR & issue workflow, contributing | [CONTRIBUTING.md](CONTRIBUTING.md) |

---

## Non-Negotiable Invariants

1. **Website Scope Only (Do Not Edit Rules Content):** Never author, rewrite, or rebalance RPG rules text or mechanics under `rules/`. Website work touches `src/`, `public/`, `docs/`, config, and — only when explicitly requested — non-prose frontmatter metadata.
2. **Keep Rules Separate from Implementation:** Keep `rules/` pure, framework-agnostic Markdown (no `.mdx`, no Astro components or JS/CSS imports inside `rules/`). Never publish `docs/`, `AGENTS.md`, `CONTRIBUTING.md`, or `rules/playtest/wip/` into `dist/` or the search index.
3. **Monochrome Design System:** Follow [docs/guides/design-system.md](docs/guides/design-system.md) (self-hosted WOFF2 fonts, monochrome `oklch()` tokens, `0px` corners, Module Frame bevels, native `color-scheme` / `light-dark()`, no raw Tailwind color scales).
4. **Commit Conventions:** Website commits follow Conventional Commits v1.0.0; rules updates use `rules(<version>): <description>` — enforced locally by `.githooks/commit-msg` (see [CONTRIBUTING.md](CONTRIBUTING.md)).
5. **Minimal Dependencies:** Prefer Astro static rendering, CSS-first styling, and small vanilla JS modules over heavy client frameworks or third-party doc themes.

---

## Local Commands

Requires **Node.js 22.21.1** (pinned in `.tool-versions` and `.node-version`).

```sh
# Install dependencies and enable git hooks
npm install
git config --local core.hooksPath .githooks

# Start local dev server
npm run dev

# Build static site and Pagefind search index to dist/
npm run build

# Run build, link, and WCAG 2.2 AA accessibility checks
npm run verify

# Preview built site locally
npm run preview
```

---

## Quality Bar Before Committing

- `npm run build && npm run verify` succeeds with 0 errors and 0 axe-core WCAG 2.2 AA violations.
- No RPG rules prose under `rules/` is modified by website changes.
- `docs/`, `AGENTS.md`, `CONTRIBUTING.md`, and `rules/playtest/wip/` are excluded from `dist/`.
- Commit messages follow [CONTRIBUTING.md](CONTRIBUTING.md) and pass `.githooks/commit-msg`.
- Commit logical, self-contained chunks as work progresses rather than letting large multi-feature diffs accumulate.
