# Deployment & Domain Cutover Guide — Hardware RPG Website

This guide covers Cloudflare Pages deployment, preview verification, and the zero-downtime custom domain cutover for `hardwarerpg.com`.

---

## 1. Cloudflare Pages Configuration

- **Repository:** `joecargill/hardwarerpg-redesign` (renamed to `joecargill/hardwarerpg` at 1.0 launch)
- **Production branch:** `main`
- **Build command:** `npm run build` (runs `astro build && pagefind --site dist`)
- **Build output directory:** `dist`
- **Node.js version:** `22.21.1` (pinned in `.node-version` and `.tool-versions`; set `NODE_VERSION=22.21.1` in Cloudflare Pages environment variables if needed)

> [!NOTE]
> `terminal.hardwarerpg.com` is hosted separately and must remain untouched during all website deployments and DNS updates.

> [!IMPORTANT]
> Because the Hardware RPG ruleset is openly licensed under **CC-BY-SA 4.0**, ensure Cloudflare's **Block AI Scrapers and Crawlers** and **Managed `robots.txt`** overrides are **disabled** for `hardwarerpg.com` so `public/robots.txt`, `/llms.txt`, `/llms-full.txt`, and per-page `.md` endpoints remain accessible to search and AI agents.

---

## 2. Preview Deployment Verification (`hardwarerpg-redesign.pages.dev`)

Before cutting over the custom domain, verify the Cloudflare Pages preview/production build on `*.pages.dev`:

1. Confirm `GET /` renders the Hardware hero, self-hosted fonts, and icon-only theme toggle (desktop navbar right of search, mobile menu bottom).
2. Confirm `GET /playtest/` and nested routes (e.g. `/playtest/marketplace/armory/`) render the two-column rules layout, expandable TOC, and aligned tables.
3. Confirm Pagefind search (`⌘K` / `Ctrl K` or header input) lazy-loads `/pagefind/pagefind.js` and returns results without console errors.
4. Confirm `GET /rules` returns `302` → `/playtest/`, `GET /sitemap-index.xml`, `GET /favicon.ico`, `GET /favicons/site.webmanifest`, and `GET /nonexistent-route` (custom `404.html`) resolve with expected status codes and headers.
5. Confirm `docs/`, `AGENTS.md`, `CONTRIBUTING.md`, and `rules/playtest/wip/` return `404`.

---

## 3. Zero-Downtime `hardwarerpg.com` Cutover & Repository Rename

Execute these steps in order when launching Website Redesign 1.0:

1. **Merge stacked PRs into `main`** and confirm the final `main` deployment on `hardwarerpg-redesign.pages.dev` is green and passes CI (`npm run build && npm run verify`).
2. **Add custom domain in Cloudflare Pages:**
   - In the `hardwarerpg-redesign` Pages project, add `hardwarerpg.com` (and `www.hardwarerpg.com` if redirecting `www` → apex).
   - Wait for Cloudflare SSL/TLS certificate provisioning to reach **Active** before removing the old host.
3. **Switch DNS:**
   - Update the Cloudflare DNS `CNAME` for `hardwarerpg.com` to point to `hardwarerpg-redesign.pages.dev` (proxied).
   - Verify `https://hardwarerpg.com/` and `https://terminal.hardwarerpg.com/` both serve `200 OK` with valid TLS.
4. **Archive legacy repo & rename repository:**
   - Archive `joecargill/hardwarerpg` (or rename to `hardwarerpg-legacy` first if needed).
   - Rename `joecargill/hardwarerpg-redesign` → `joecargill/hardwarerpg`.
   - Reconnect the GitHub integration in Cloudflare Pages if the rename requires re-linking, and update the GitHub repository URL in `SiteFooter.astro`.
