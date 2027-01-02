import fs from "node:fs";
import path from "node:path";

const DIST_DIR = path.resolve("dist");
const errors = [];

function fail(message) {
  errors.push(message);
}

function walkFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full));
    } else {
      out.push(full);
    }
  }
  return out;
}

if (!fs.existsSync(DIST_DIR)) {
  console.error("dist/ does not exist. Run `npm run build` first.");
  process.exit(1);
}

const allFiles = walkFiles(DIST_DIR);
const relFiles = allFiles.map((f) => path.relative(DIST_DIR, f).replace(/\\/g, "/"));

// 1. Required build artifacts
const requiredArtifacts = [
  "index.html",
  "404.html",
  "playtest/index.html",
  "pagefind/pagefind.js",
  "sitemap-index.xml",
  "sitemap-0.xml",
  "favicon.ico",
  "favicons/site.webmanifest",
];

for (const rel of requiredArtifacts) {
  if (!fs.existsSync(path.join(DIST_DIR, rel))) {
    fail(`Missing required artifact in dist/: ${rel}`);
  }
}

if (fs.existsSync(path.join(DIST_DIR, "_redirects"))) {
  fail("Forbidden dist/_redirects file found (legacy /wip redirect must not be present).");
}

// 2. Zero leakage of docs/, AGENTS.md, CONTRIBUTING.md, wip/
const forbiddenPathRe = /(?:^|\/)(?:docs|wip)(?:\/|$)|(?:^|\/)(?:AGENTS|CONTRIBUTING)\.md$/i;
for (const rel of relFiles) {
  if (forbiddenPathRe.test(rel)) {
    fail(`Forbidden file leaked into dist/: ${rel}`);
  }
}

for (const xmlName of ["sitemap-index.xml", "sitemap-0.xml"]) {
  const xmlPath = path.join(DIST_DIR, xmlName);
  if (fs.existsSync(xmlPath)) {
    const xml = fs.readFileSync(xmlPath, "utf8");
    if (/\/(?:docs|wip)(?:\/|<)/i.test(xml)) {
      fail(`Forbidden path leaked into ${xmlName}`);
    }
    if (/\/404(?:\/|\.html)?(?:<|$)/.test(xml)) {
      fail(`404 route leaked into ${xmlName}`);
    }
  }
}

const pagefindEntryPath = path.join(DIST_DIR, "pagefind/pagefind-entry.json");
if (fs.existsSync(pagefindEntryPath)) {
  const entryJson = fs.readFileSync(pagefindEntryPath, "utf8");
  if (/docs|wip|AGENTS|CONTRIBUTING/i.test(entryJson)) {
    fail("Forbidden reference found in pagefind-entry.json");
  }
}

// 3. HTML crawl: internal links, heading anchors, asset paths, and SRD markup invariants
const htmlFiles = allFiles.filter((f) => f.endsWith(".html"));
const idsByRoute = new Map();

function htmlFileToRoute(filePath) {
  const rel = "/" + path.relative(DIST_DIR, filePath).replace(/\\/g, "/");
  if (rel === "/404.html") return "/404.html";
  return rel.replace(/\/index\.html$/, "/");
}

for (const filePath of htmlFiles) {
  const html = fs.readFileSync(filePath, "utf8");
  const route = htmlFileToRoute(filePath);
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
  idsByRoute.set(route, ids);
}

for (const filePath of htmlFiles) {
  const html = fs.readFileSync(filePath, "utf8");
  const route = htmlFileToRoute(filePath);

  // Rules pages must be indexed by Pagefind and have clean table headers
  if (route.startsWith("/playtest/")) {
    if (!html.includes("data-pagefind-body")) {
      fail(`${route}: missing data-pagefind-body on rules article`);
    }
    if (/<th>\s*<\/th>/i.test(html)) {
      fail(`${route}: contains empty <th></th>`);
    }
    const theadMatches = [...html.matchAll(/<thead[\s\S]*?<\/thead>/gi)];
    for (const m of theadMatches) {
      const ths = [...m[0].matchAll(/<th\b([^>]*)>/gi)];
      for (const th of ths) {
        if (!/\bscope="col"/i.test(th[1])) {
          fail(`${route}: <thead> <th> missing scope="col"`);
        }
      }
    }
  }

  // Verify internal href targets and #fragments
  for (const m of html.matchAll(/\bhref="([^"]+)"/g)) {
    const href = m[1];
    if (
      !href ||
      /^(https?:|mailto:|tel:|data:|javascript:|\/\/)/i.test(href)
    ) {
      continue;
    }

    const [rawPath, fragment] = href.split("#");

    // Static file hrefs (favicons, manifest, css, fonts, etc.)
    if (/\.(?:ico|png|svg|webmanifest|xml|woff2|css|js|txt|md)$/i.test(rawPath)) {
      const assetRel = rawPath.replace(/^\/+/, "");
      if (!fs.existsSync(path.join(DIST_DIR, assetRel))) {
        fail(`${route}: missing static href asset "${rawPath}"`);
      }
      continue;
    }

    const targetRoute =
      rawPath === ""
        ? route
        : rawPath.endsWith("/")
          ? rawPath
          : `${rawPath}/`;

    if (!idsByRoute.has(targetRoute)) {
      fail(`${route}: broken internal link "${href}" (resolved route "${targetRoute}")`);
      continue;
    }

    if (fragment) {
      const targetIds = idsByRoute.get(targetRoute);
      if (!targetIds.has(fragment)) {
        fail(`${route}: broken anchor "#${fragment}" in link "${href}"`);
      }
    }
  }

  // Verify internal src assets
  for (const m of html.matchAll(/\bsrc="([^"]+)"/g)) {
    const src = m[1];
    if (!src || /^(https?:|data:|\/\/)/i.test(src)) continue;
    const assetRel = src.replace(/^\/+/, "");
    if (!fs.existsSync(path.join(DIST_DIR, assetRel))) {
      fail(`${route}: missing src asset "${src}"`);
    }
  }
}

if (errors.length > 0) {
  console.error(`Build verification failed with ${errors.length} error(s):`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `verify:build passed (${htmlFiles.length} HTML pages, ${relFiles.length} total files in dist/).`
);
