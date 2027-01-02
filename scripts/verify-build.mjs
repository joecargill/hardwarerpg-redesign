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
  "robots.txt",
  "llms.txt",
  "llms-full.txt",
  "playtest/index.html",
  "pagefind/pagefind.js",
  "sitemap-index.xml",
  "sitemap-0.xml",
  "favicon.ico",
  "favicon.svg",
  "favicons/favicon-16x16.png",
  "favicons/favicon-32x32.png",
  "favicons/apple-touch-icon.png",
  "favicons/android-chrome-192x192.png",
  "favicons/android-chrome-512x512.png",
  "favicons/safari-pinned-tab.svg",
  "favicons/mstile-150x150.png",
  "favicons/site.webmanifest",
  "favicons/browserconfig.xml",
  "_redirects",
];

for (const rel of requiredArtifacts) {
  if (!fs.existsSync(path.join(DIST_DIR, rel))) {
    fail(`Missing required artifact in dist/: ${rel}`);
  }
}

const redirectsPath = path.join(DIST_DIR, "_redirects");
if (fs.existsSync(redirectsPath)) {
  const redirectsContent = fs.readFileSync(redirectsPath, "utf8");
  if (!/^\/rules\s+\/playtest\/\s+302$/m.test(redirectsContent) || !/^\/rules\/\s+\/playtest\/\s+302$/m.test(redirectsContent)) {
    fail("dist/_redirects must redirect /rules and /rules/ to /playtest/ with status 302.");
  }
  if (/\/wip\b/i.test(redirectsContent)) {
    fail("Forbidden /wip redirect found in dist/_redirects.");
  }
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

// 2b. Validate robots.txt, llms.txt, llms-full.txt, and per-page .md files
const robotsPath = path.join(DIST_DIR, "robots.txt");
if (fs.existsSync(robotsPath)) {
  const robots = fs.readFileSync(robotsPath, "utf8");
  if (!/User-agent:\s*\*/i.test(robots) || !/Allow:\s*\//i.test(robots)) {
    fail("robots.txt must allow all user-agents (User-agent: * / Allow: /).");
  }
  if (!/Sitemap:\s*https:\/\/hardwarerpg\.com\/sitemap-index\.xml/i.test(robots)) {
    fail("robots.txt missing Sitemap: https://hardwarerpg.com/sitemap-index.xml.");
  }
}

const forbiddenContentRe =
  /\b(?:operation-arachne|burned-asset|pregen-characters|playtest-run-\d+)\b|rules\/playtest\/wip|AGENTS\.md|CONTRIBUTING\.md/i;

for (const llmFile of ["llms.txt", "llms-full.txt"]) {
  const llmPath = path.join(DIST_DIR, llmFile);
  if (fs.existsSync(llmPath)) {
    const content = fs.readFileSync(llmPath, "utf8");
    if (content.trim().length < 100) {
      fail(`${llmFile} is unexpectedly empty.`);
    }
    if (!content.includes("https://creativecommons.org/licenses/by-sa/4.0/")) {
      fail(`${llmFile} missing CC-BY-SA 4.0 license URL.`);
    }
    if (forbiddenContentRe.test(content)) {
      fail(`Forbidden leakage detected in ${llmFile}.`);
    }
  }
}

const mdFiles = relFiles.filter((rel) => rel.endsWith(".md"));
if (mdFiles.length < 15) {
  fail(`Expected at least 15 generated .md files in dist/playtest/, found ${mdFiles.length}.`);
}
for (const mdRel of mdFiles) {
  const mdText = fs.readFileSync(path.join(DIST_DIR, mdRel), "utf8");
  if (mdText.trimStart().startsWith("---")) {
    fail(`${mdRel}: generated Markdown must not start with raw YAML frontmatter.`);
  }
  if (forbiddenContentRe.test(mdText)) {
    fail(`${mdRel}: forbidden leakage detected.`);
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

  // Canonical, description, and JSON-LD checks for indexable pages
  if (route !== "/404.html") {
    if (!/<link\s+rel="canonical"\s+href="https:\/\/hardwarerpg\.com\//i.test(html)) {
      fail(`${route}: missing <link rel="canonical">`);
    }
    if (!/<meta\s+name="description"\s+content="[^"]+"/i.test(html)) {
      fail(`${route}: missing non-empty <meta name="description">`);
    }
    const ldMatch = html.match(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/i);
    if (!ldMatch) {
      fail(`${route}: missing Schema.org JSON-LD script`);
    } else {
      try {
        const parsed = JSON.parse(ldMatch[1]);
        const serialized = JSON.stringify(parsed);
        if (!serialized.includes("https://creativecommons.org/licenses/by-sa/4.0/")) {
          fail(`${route}: JSON-LD missing CC-BY-SA 4.0 license URL`);
        }
      } catch (err) {
        fail(`${route}: invalid JSON-LD (${err.message})`);
      }
    }
  }

  // Rules pages must be indexed by Pagefind, have clean table headers, and link alternate .md
  if (route.startsWith("/playtest/")) {
    const altMdMatch = html.match(
      /<link\s+rel="alternate"\s+type="text\/markdown"\s+href="([^"]+)"/i
    );
    if (!altMdMatch) {
      fail(`${route}: missing <link rel="alternate" type="text/markdown">`);
    } else {
      const mdAssetRel = altMdMatch[1].replace(/^\/+/, "");
      if (!fs.existsSync(path.join(DIST_DIR, mdAssetRel))) {
        fail(`${route}: referenced alternate Markdown "${altMdMatch[1]}" missing from dist/`);
      }
    }

    const llmsTxtPath = path.join(DIST_DIR, "llms.txt");
    if (fs.existsSync(llmsTxtPath)) {
      const llmsTxt = fs.readFileSync(llmsTxtPath, "utf8");
      const canonicalRoute = `https://hardwarerpg.com${route}`;
      if (!llmsTxt.includes(canonicalRoute)) {
        fail(`llms.txt missing published route ${canonicalRoute}`);
      }
    }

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
