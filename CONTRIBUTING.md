# Contributing to the Hardware RPG Website

Welcome! Before making website code or design changes, read [AGENTS.md](AGENTS.md) and the guides under [docs/guides/](docs/guides/) for the project's architecture and design system invariants.

---

## Commit Messages

Every commit in this repository is validated locally by [.githooks/commit-msg](.githooks/commit-msg).

### Website Changes (Conventional Commits v1.0.0)

Website commits **MUST** follow the [Conventional Commits v1.0.0 specification](https://www.conventionalcommits.org/en/v1.0.0/#specification):

```text
<type>[optional scope][!]: <description>

[optional body]

[optional footer(s)]
```

- **Header (`<type>[optional scope][!]: <description>`)**:
  - Lowercase `type` from the allowed list below.
  - Optional lowercase `(scope)` identifying the affected area.
  - Optional `!` immediately before `:` to indicate a breaking change.
  - Colon followed by a single space (`: `) and a short, imperative description with **no trailing period**.
- **Body & Footers:** Separate from the header by **one blank line**.

#### Allowed Types

| Type | When to use |
| :--- | :--- |
| `feat` | A new user-facing website feature |
| `fix` | A website bug fix |
| `docs` | Documentation-only changes (`AGENTS.md`, `CONTRIBUTING.md`, `docs/guides/`) |
| `style` | Visual/CSS polish or formatting with no functional behavior change |
| `refactor` | Code restructuring that neither fixes a bug nor adds a feature |
| `perf` | A change that improves build or runtime performance |
| `test` | Adding or updating automated checks and tests |
| `build` | Changes affecting the build system or dependencies (`package.json`, `astro.config.mjs`) |
| `ci` | Changes to CI configuration files and scripts (`.github/workflows/`) |
| `chore` | Maintenance, tooling, deployment config, or git hooks |
| `revert` | Reverts a previous commit |

#### Common Website Scopes

- `site` — landing page, routing, content loading
- `ui` — design tokens, typography, theming, shared UI primitives
- `layout` — header, footer, 3-column rules shell, mobile drawer
- `nav` — sidebar navigation, breadcrumbs, "On this page" TOC, pager
- `prose` — Markdown typography, heading anchors, table alignment
- `search` — Pagefind indexing and header search UI
- `deploy` — Cloudflare Pages config, redirects, sitemap, SEO metadata
- `docs` / `agents` / `contributing` — repository documentation
- `git` / `repo` / `ci` / `test` / `deps` — hooks, templates, CI, tests, dependencies

#### Examples

**Good:**

```text
feat(ui): set up Tailwind CSS v4 and monochrome design tokens
fix(nav): restore focus to menu button when closing mobile drawer
docs(agents): document design system tokens and contrast targets
chore(repo): initialize barebones Astro project and git hooks
```

**Bad:**

```text
Update styles                             # missing type and colon-space prefix
feat:no space after colon                 # missing space after colon
feat(): empty scope                       # empty scope is invalid
FEAT(ui): capitalize type                 # type must be lowercase
fix(nav): fix mobile menu.                # trailing period in header description
```

### Ruleset Changes

Commits that update the RPG ruleset under `rules/` use the `rules(<version>):` prefix instead of Conventional Commits:

```text
rules(v0.4): import playtest v0.4 rules markdown
```

---

## Git Hooks

A zero-dependency POSIX `commit-msg` hook lives in [.githooks/commit-msg](.githooks/commit-msg) and validates both website Conventional Commits and `rules(<version>):` headers.

Enable it in your local clone:

```sh
git config --local core.hooksPath .githooks
```

---

## Issues & Pull Requests

### Issues & Milestones

- Check open milestones (`gh api repos/<owner>/<repo>/milestones?state=open`) and assign the matching milestone when creating or triaging website issues.
- Keep issues modular with a clear scope and acceptance criteria.

### Pull Requests

- Website PR titles **MUST** follow the same Conventional Commits v1.0.0 header format (`<type>[optional scope][!]: <description>`).
- Branch off `main`, fill out [.github/pull_request_template.md](.github/pull_request_template.md), and link resolved issues with `Closes #N`.
- Verify `npm run build && npm run verify` succeeds with zero build, link, or WCAG 2.2 AA accessibility errors before requesting review or merging.
