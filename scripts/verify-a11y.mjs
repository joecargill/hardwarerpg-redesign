import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { chromium } from "playwright";

const require = createRequire(import.meta.url);
const axeSourcePath = require.resolve("axe-core");
const axeSource = fs.readFileSync(axeSourcePath, "utf8");

const DIST_DIR = path.resolve("dist");
const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".pagefind": "application/octet-stream",
};

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url ?? "/", "http://127.0.0.1");
      let pathname = decodeURIComponent(reqUrl.pathname);

      let filePath = path.join(DIST_DIR, pathname);
      if (pathname.endsWith("/")) {
        filePath = path.join(filePath, "index.html");
      } else if (!path.extname(filePath) && fs.existsSync(path.join(filePath, "index.html"))) {
        filePath = path.join(filePath, "index.html");
      }

      if (!filePath.startsWith(DIST_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        const notFoundPath = path.join(DIST_DIR, "404.html");
        const body = fs.existsSync(notFoundPath) ? fs.readFileSync(notFoundPath) : "Not found";
        res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
        res.end(body);
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] ?? "application/octet-stream";
      res.writeHead(200, { "Content-Type": contentType });
      fs.createReadStream(filePath).pipe(res);
    });

    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function collectAllRoutes() {
  const routes = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.name.endsWith(".html")) {
        const rel = "/" + path.relative(DIST_DIR, full).replace(/\\/g, "/");
        routes.push(rel === "/404.html" ? "/404.html" : rel.replace(/\/index\.html$/, "/"));
      }
    }
  }
  walk(DIST_DIR);
  return routes.sort();
}

async function runAxeOnPage(page, contextLabel, failures) {
  await page.addScriptTag({ content: axeSource });
  const results = await page.evaluate(async (tags) => {
    return await window.axe.run(document, {
      runOnly: { type: "tag", values: tags },
    });
  }, WCAG_TAGS);

  if (results.violations.length > 0) {
    for (const v of results.violations) {
      const targets = v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join("; ");
      failures.push(`[axe] ${contextLabel}: ${v.id} (${v.impact}) - ${v.help} [${targets}]`);
    }
  }
}

async function checkOverflow(page, contextLabel, failures) {
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  if (overflow.scrollWidth > overflow.clientWidth) {
    failures.push(
      `[overflow] ${contextLabel}: scrollWidth (${overflow.scrollWidth}) > clientWidth (${overflow.clientWidth})`
    );
  }
}

const MATRIX_ROUTES = [
  "/",
  "/playtest/",
  "/playtest/character-creation/",
  "/playtest/core-rules/",
  "/playtest/marketplace/",
  "/playtest/marketplace/armory/",
  "/playtest/wounds-and-strain/",
  "/404.html",
];

const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "tablet", width: 900, height: 900 },
  { name: "phone", width: 375, height: 812 },
];

const SCHEMES = ["light", "dark"];

const { server, baseUrl } = await startStaticServer();
let browser;
const failures = [];

try {
  browser = await chromium.launch({ headless: true });

  // 1. Matrix audit across representative routes, viewports, and light/dark schemes
  for (const scheme of SCHEMES) {
    for (const vp of VIEWPORTS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        colorScheme: scheme,
      });
      const page = await context.newPage();

      page.on("pageerror", (err) => {
        failures.push(`[pageerror] (${scheme}/${vp.name}): ${err.message}`);
      });
      page.on("console", (msg) => {
        if (msg.type() === "error") {
          failures.push(`[console.error] (${scheme}/${vp.name}): ${msg.text()}`);
        }
      });

      for (const route of MATRIX_ROUTES) {
        const label = `${route} [${scheme}, ${vp.width}px]`;
        await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle" });
        await checkOverflow(page, label, failures);
        await runAxeOnPage(page, label, failures);
      }

      await context.close();
    }
  }

  // 2. Remaining built HTML routes at desktop 1280px in light & dark
  const allRoutes = collectAllRoutes();
  const remainingRoutes = allRoutes.filter((r) => !MATRIX_ROUTES.includes(r));

  for (const scheme of SCHEMES) {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      colorScheme: scheme,
    });
    const page = await context.newPage();

    page.on("pageerror", (err) => {
      failures.push(`[pageerror] (${scheme}/remaining): ${err.message}`);
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        failures.push(`[console.error] (${scheme}/remaining): ${msg.text()}`);
      }
    });

    for (const route of remainingRoutes) {
      const label = `${route} [${scheme}, 1280px]`;
      await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle" });
      await checkOverflow(page, label, failures);
      await runAxeOnPage(page, label, failures);
    }

    await context.close();
  }

  // 3. Interactive mobile drawer check (375px)
  {
    const context = await browser.newContext({
      viewport: { width: 375, height: 812 },
      colorScheme: "dark",
    });
    const page = await context.newPage();
    await page.goto(`${baseUrl}/playtest/core-rules/`, { waitUntil: "networkidle" });

    const mobileHeaderChecks = await page.evaluate(() => {
      const logoLink = document.querySelector('header a[aria-label="Hardware RPG home"]');
      const menuBtn = document.getElementById("mobile-menu-open");
      const closeBtn = document.getElementById("mobile-menu-close");
      const searchInput = document.getElementById("site-search-input");
      return {
        menuText: menuBtn?.textContent?.trim() ?? "",
        menuLabel: menuBtn?.getAttribute("aria-label") ?? "",
        closeText: closeBtn?.textContent?.trim() ?? "",
        closeLabel: closeBtn?.getAttribute("aria-label") ?? "",
        logoRect: logoLink?.getBoundingClientRect().toJSON() ?? null,
        menuRect: menuBtn?.getBoundingClientRect().toJSON() ?? null,
        searchRect: searchInput?.getBoundingClientRect().toJSON() ?? null,
        searchFontSize: searchInput ? parseFloat(getComputedStyle(searchInput).fontSize) : 0,
      };
    });

    if (mobileHeaderChecks.menuText !== "" || !mobileHeaderChecks.menuLabel) {
      failures.push(`[header 375px] #mobile-menu-open must be icon-only with aria-label (text="${mobileHeaderChecks.menuText}")`);
    }
    if (mobileHeaderChecks.closeText !== "" || !mobileHeaderChecks.closeLabel) {
      failures.push(`[header 375px] #mobile-menu-close must be icon-only with aria-label (text="${mobileHeaderChecks.closeText}")`);
    }
    if (
      !mobileHeaderChecks.logoRect ||
      mobileHeaderChecks.logoRect.height < 44 ||
      !mobileHeaderChecks.menuRect ||
      mobileHeaderChecks.menuRect.width < 44 ||
      mobileHeaderChecks.menuRect.height < 44
    ) {
      failures.push(
        `[header 375px] Header touch targets must be >= 44px (logo=${JSON.stringify(mobileHeaderChecks.logoRect)}, menu=${JSON.stringify(mobileHeaderChecks.menuRect)})`
      );
    }
    if (
      !mobileHeaderChecks.menuRect ||
      !mobileHeaderChecks.searchRect ||
      mobileHeaderChecks.searchRect.y < mobileHeaderChecks.menuRect.y + mobileHeaderChecks.menuRect.height - 1 ||
      mobileHeaderChecks.searchRect.width < 300 ||
      mobileHeaderChecks.searchRect.height < 44 ||
      mobileHeaderChecks.searchFontSize < 16
    ) {
      failures.push(
        `[header 375px] #site-search-input must span full width below logo/menu row with >= 44px height and >= 16px font (got width=${mobileHeaderChecks.searchRect?.width}, height=${mobileHeaderChecks.searchRect?.height}, fontSize=${mobileHeaderChecks.searchFontSize}, y=${mobileHeaderChecks.searchRect?.y})`
      );
    }

    await page.click("#mobile-menu-open");
    await page.waitForSelector("#mobile-nav-drawer:not([hidden])");

    const shellInert = await page.evaluate(() =>
      Boolean(document.getElementById("page-shell")?.inert)
    );
    if (!shellInert) {
      failures.push("[drawer] #page-shell did not receive inert when mobile drawer opened");
    }

    const rulesDrawerCheck = await page.evaluate(() => {
      const trigger = document.getElementById("mobile-rules-trigger");
      const panel = document.getElementById("mobile-rules-panel");
      const activePage = document.querySelector('#mobile-nav-drawer a[aria-current="page"]');
      const activeRow = activePage?.parentElement;
      return {
        rulesExpanded: trigger?.getAttribute("aria-expanded") ?? "",
        panelHidden: Boolean(panel?.hidden),
        activeText: activePage?.textContent?.trim() ?? "",
        rowHasAccent: activeRow?.classList.contains("bg-accent") ?? false,
        rowHasToggle: Boolean(activeRow?.querySelector(".toc-toggle")),
      };
    });
    if (
      rulesDrawerCheck.rulesExpanded !== "true" ||
      rulesDrawerCheck.panelHidden ||
      rulesDrawerCheck.activeText !== "Core Rules" ||
      !rulesDrawerCheck.rowHasAccent ||
      !rulesDrawerCheck.rowHasToggle
    ) {
      failures.push(`[drawer /playtest/core-rules/] Expected Rules auto-expanded with unified active Core Rules row: ${JSON.stringify(rulesDrawerCheck)}`);
    }

    const coreRulesDrawerTouchIssues = await page.evaluate(() => {
      return Array.from(document.querySelectorAll("#mobile-nav-drawer a, #mobile-nav-drawer button"))
        .map((el) => {
          const r = el.getBoundingClientRect();
          const fontSize = parseFloat(getComputedStyle(el).fontSize);
          return {
            text: (el.textContent || el.getAttribute("aria-label") || "").trim(),
            w: r.width,
            h: r.height,
            fontSize,
          };
        })
        .filter((item) => item.w > 0 && item.h > 0 && (item.w < 44 || item.h < 44 || item.fontSize < 14));
    });
    if (coreRulesDrawerTouchIssues.length > 0) {
      failures.push(
        `[drawer /playtest/core-rules/] Touch targets < 44px or font < 14px: ${JSON.stringify(coreRulesDrawerTouchIssues.slice(0, 5))}`
      );
    }

    await runAxeOnPage(page, "mobile-drawer-open [dark, 375px]", failures);
    await page.keyboard.press("Escape");
    await page.waitForSelector("#mobile-nav-drawer[hidden]", { state: "attached" });

    const focusedId = await page.evaluate(() => document.activeElement?.id ?? "");
    if (focusedId !== "mobile-menu-open") {
      failures.push(`[drawer] Focus did not restore to #mobile-menu-open (got "${focusedId}")`);
    }

    // Verify mobile drawer structure on "/" (logo header, no "Navigation"/"Home", Rules first & expandable, Terminal VTT after)
    await page.goto(`${baseUrl}/`, { waitUntil: "networkidle" });
    await page.click("#mobile-menu-open");
    await page.waitForSelector("#mobile-nav-drawer:not([hidden])");

    const drawerHomeCheck = await page.evaluate(() => {
      const drawer = document.getElementById("mobile-nav-drawer");
      const logoLink = drawer?.querySelector('a[aria-label="Hardware RPG home"]');
      const homeLink = Array.from(drawer?.querySelectorAll("a") ?? []).find(
        (a) => a.textContent?.trim() === "Home"
      );
      const rulesBtn = document.getElementById("mobile-rules-trigger");
      const rulesPanel = document.getElementById("mobile-rules-panel");
      const resourcesBtn = document.getElementById("mobile-resources-trigger");
      const resourcesPanel = document.getElementById("mobile-resources-panel");
      return {
        hasLogo: Boolean(logoLink),
        hasNavigationText: drawer?.textContent?.includes("Navigation") ?? false,
        hasHomeLink: Boolean(homeLink),
        rulesText: rulesBtn?.textContent?.trim() ?? "",
        rulesExpanded: rulesBtn?.getAttribute("aria-expanded") ?? "",
        panelHidden: Boolean(rulesPanel?.hidden),
        resourcesText: resourcesBtn?.textContent?.trim() ?? "",
        resourcesExpanded: resourcesBtn?.getAttribute("aria-expanded") ?? "",
        resourcesPanelHidden: Boolean(resourcesPanel?.hidden),
        rulesY: rulesBtn?.getBoundingClientRect().y ?? 0,
        resourcesY: resourcesBtn?.getBoundingClientRect().y ?? 0,
      };
    });

    if (!drawerHomeCheck.hasLogo || drawerHomeCheck.hasNavigationText || drawerHomeCheck.hasHomeLink) {
      failures.push(`[drawer /] Invalid header/home links: ${JSON.stringify(drawerHomeCheck)}`);
    }
    if (
      drawerHomeCheck.rulesText !== "Rules" ||
      drawerHomeCheck.rulesExpanded !== "false" ||
      !drawerHomeCheck.panelHidden ||
      drawerHomeCheck.resourcesText !== "Resources" ||
      drawerHomeCheck.resourcesExpanded !== "false" ||
      !drawerHomeCheck.resourcesPanelHidden ||
      drawerHomeCheck.rulesY >= drawerHomeCheck.resourcesY
    ) {
      failures.push(`[drawer /] Invalid Rules/Resources ordering or state: ${JSON.stringify(drawerHomeCheck)}`);
    }

    await page.click("#mobile-rules-trigger");
    const expandedAfterTap = await page.getAttribute("#mobile-rules-trigger", "aria-expanded");
    if (expandedAfterTap !== "true") {
      failures.push(`[drawer /] Clicking #mobile-rules-trigger did not expand Rules`);
    }
    await page.click("#mobile-resources-trigger");
    const resourcesExpandedAfterTap = await page.getAttribute("#mobile-resources-trigger", "aria-expanded");
    const mobileResourcesCheck = await page.evaluate(() => {
      const sheetLink = Array.from(document.querySelectorAll("#mobile-resources-panel a")).find(
        (a) => a.textContent?.includes("Character Sheet")
      );
      const vttItem = Array.from(document.querySelectorAll("#mobile-resources-panel a")).find(
        (a) => a.textContent?.includes("Terminal VTT")
      );
      return {
        sheetHref: sheetLink?.getAttribute("href") ?? null,
        vttHref: vttItem?.getAttribute("href") ?? null,
        vttDataHref: vttItem?.getAttribute("data-href") ?? null,
        vttDisabled: vttItem?.getAttribute("aria-disabled") ?? null,
        vttBadge: vttItem?.querySelector(".status-label")?.textContent?.trim() ?? null,
      };
    });
    if (
      resourcesExpandedAfterTap !== "true" ||
      mobileResourcesCheck.sheetHref !== "https://joecargill.itch.io/hardware-rpg-character-sheet" ||
      mobileResourcesCheck.vttHref !== null ||
      mobileResourcesCheck.vttDataHref !== "https://terminal.hardwarerpg.com" ||
      mobileResourcesCheck.vttDisabled !== "true" ||
      mobileResourcesCheck.vttBadge !== "Coming soon"
    ) {
      failures.push(`[drawer /] Invalid Resources menu state: ${JSON.stringify(mobileResourcesCheck)}`);
    }
    const homeRulesLinkCount = await page.evaluate(
      () => document.querySelectorAll("#mobile-rules-panel a[href]").length
    );
    if (homeRulesLinkCount < 8) {
      failures.push(`[drawer /] Expected >= 8 rules links inside #mobile-rules-panel, got ${homeRulesLinkCount}`);
    }
    const homeDrawerTouchIssues = await page.evaluate(() => {
      return Array.from(document.querySelectorAll("#mobile-nav-drawer a, #mobile-nav-drawer button"))
        .map((el) => {
          const r = el.getBoundingClientRect();
          const fontSize = parseFloat(getComputedStyle(el).fontSize);
          return {
            text: (el.textContent || el.getAttribute("aria-label") || "").trim(),
            w: r.width,
            h: r.height,
            fontSize,
          };
        })
        .filter((item) => item.w > 0 && item.h > 0 && (item.w < 44 || item.h < 44 || item.fontSize < 14));
    });
    if (homeDrawerTouchIssues.length > 0) {
      failures.push(
        `[drawer /] Touch targets < 44px or font < 14px: ${JSON.stringify(homeDrawerTouchIssues.slice(0, 5))}`
      );
    }
    await runAxeOnPage(page, "mobile-drawer-home-expanded [dark, 375px]", failures);
    await context.close();
  }

  // 3b. Desktop Rules hover dropdown & direct link check (1280px)
  {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      colorScheme: "light",
    });
    const page = await context.newPage();
    await page.goto(`${baseUrl}/`, { waitUntil: "networkidle" });

    const rulesHref = await page.getAttribute("#header-rules-link", "href");
    if (rulesHref !== "/playtest/") {
      failures.push(`[header 1280px] #header-rules-link href="${rulesHref}" expected "/playtest/"`);
    }

    const hasSeparateChevron = await page.evaluate(() =>
      Boolean(document.getElementById("header-rules-trigger"))
    );
    if (hasSeparateChevron) {
      failures.push("[header 1280px] #header-rules-trigger chevron button should not exist");
    }

    const navButtonHeights = await page.evaluate(() => {
      const searchHeight = document.getElementById("site-search-input")?.getBoundingClientRect().height ?? 0;
      const rulesHeight = document.getElementById("header-rules-link")?.getBoundingClientRect().height ?? 0;
      const resourcesHeight = document.getElementById("header-resources-trigger")?.getBoundingClientRect().height ?? 0;
      return { searchHeight, rulesHeight, resourcesHeight };
    });
    if (
      Math.abs(navButtonHeights.rulesHeight - navButtonHeights.searchHeight) > 1 ||
      Math.abs(navButtonHeights.resourcesHeight - navButtonHeights.searchHeight) > 1
    ) {
      failures.push(
        `[header 1280px] Navbar button heights must match search bar: ${JSON.stringify(navButtonHeights)}`
      );
    }

    await page.hover("[data-rules-dropdown]");
    await page.waitForSelector("#header-rules-menu:not([hidden])");

    const rulesExpandedOnHover = await page.getAttribute("#header-rules-link", "aria-expanded");
    if (rulesExpandedOnHover !== "true") {
      failures.push(`[header 1280px] #header-rules-link aria-expanded="${rulesExpandedOnHover}" expected "true" on hover`);
    }

    const dropdownText = await page.textContent("#header-rules-menu");
    if (dropdownText?.includes("Playtest Overview")) {
      failures.push("[header 1280px] #header-rules-menu should not include 'Playtest Overview'");
    }

    await runAxeOnPage(page, "desktop-rules-dropdown-open [light, 1280px]", failures);

    await page.hover("[data-resources-dropdown]");
    await page.waitForSelector("#header-resources-menu:not([hidden])");

    const resourcesExpandedOnHover = await page.getAttribute("#header-resources-trigger", "aria-expanded");
    const desktopResourcesCheck = await page.evaluate(() => {
      const sheetLink = Array.from(document.querySelectorAll("#header-resources-menu a")).find(
        (a) => a.textContent?.includes("Character Sheet")
      );
      const vttItem = Array.from(document.querySelectorAll("#header-resources-menu a")).find(
        (a) => a.textContent?.includes("Terminal VTT")
      );
      return {
        sheetHref: sheetLink?.getAttribute("href") ?? null,
        vttHref: vttItem?.getAttribute("href") ?? null,
        vttDataHref: vttItem?.getAttribute("data-href") ?? null,
        vttDisabled: vttItem?.getAttribute("aria-disabled") ?? null,
        vttBadge: vttItem?.querySelector(".status-label")?.textContent?.trim() ?? null,
      };
    });
    if (
      resourcesExpandedOnHover !== "true" ||
      desktopResourcesCheck.sheetHref !== "https://joecargill.itch.io/hardware-rpg-character-sheet" ||
      desktopResourcesCheck.vttHref !== null ||
      desktopResourcesCheck.vttDataHref !== "https://terminal.hardwarerpg.com" ||
      desktopResourcesCheck.vttDisabled !== "true" ||
      desktopResourcesCheck.vttBadge !== "Coming soon"
    ) {
      failures.push(`[header 1280px] #header-resources-menu mismatch: ${JSON.stringify(desktopResourcesCheck)}`);
    }

    await runAxeOnPage(page, "desktop-resources-dropdown-open [light, 1280px]", failures);

    await page.goto(`${baseUrl}/playtest/core-rules/`, { waitUntil: "networkidle" });
    await page.hover("[data-rules-dropdown]");
    await page.waitForSelector("#header-rules-menu:not([hidden])");

    const activeDropdownCheck = await page.evaluate(() => {
      const active = document.querySelector('#header-rules-menu a[aria-current="page"]');
      return {
        text: active?.textContent?.trim() ?? null,
        hasAccentBg: active?.classList.contains("bg-accent") ?? false,
        hasAccentInk: active?.classList.contains("text-accent-ink") ?? false,
      };
    });
    if (
      activeDropdownCheck.text !== "Core Rules" ||
      !activeDropdownCheck.hasAccentBg ||
      !activeDropdownCheck.hasAccentInk
    ) {
      failures.push(
        `[header 1280px] #header-rules-menu active item highlight mismatch: ${JSON.stringify(activeDropdownCheck)}`
      );
    }

    await runAxeOnPage(page, "desktop-rules-dropdown-active [light, 1280px]", failures);
    await context.close();
  }

  // 4. Interactive Pagefind search check (1280px & 375px)
  for (const vp of [
    { name: "desktop", width: 1280, height: 800, scheme: "light" },
    { name: "phone", width: 375, height: 812, scheme: "dark" },
  ]) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      colorScheme: vp.scheme,
    });
    const page = await context.newPage();

    let pagefindFetchedBeforeInput = false;
    let pagefindFetchedTotal = 0;
    page.on("request", (req) => {
      if (req.url().includes("/pagefind/pagefind.js")) {
        pagefindFetchedTotal += 1;
      }
    });

    await page.goto(`${baseUrl}/playtest/`, { waitUntil: "networkidle" });
    if (pagefindFetchedTotal > 0) {
      pagefindFetchedBeforeInput = true;
    }
    if (pagefindFetchedBeforeInput) {
      failures.push(`[search ${vp.name}] /pagefind/pagefind.js was fetched before user interaction`);
    }

    await page.keyboard.press("Control+k");
    await page.fill("#site-search-input", "Armor");
    await page.waitForSelector('#site-search-results a[role="option"]');

    const expanded = await page.getAttribute("#site-search-input", "aria-expanded");
    if (expanded !== "true") {
      failures.push(`[search ${vp.name}] aria-expanded was "${expanded}" instead of "true"`);
    }

    await page.keyboard.press("ArrowDown");
    const activeDesc = await page.getAttribute("#site-search-input", "aria-activedescendant");
    if (activeDesc !== "site-search-opt-0") {
      failures.push(`[search ${vp.name}] aria-activedescendant was "${activeDesc}" instead of "site-search-opt-0"`);
    }

    await checkOverflow(page, `search-open [${vp.scheme}, ${vp.width}px]`, failures);
    await runAxeOnPage(page, `search-open [${vp.scheme}, ${vp.width}px]`, failures);

    await page.keyboard.press("Escape");
    const expandedAfterEsc = await page.getAttribute("#site-search-input", "aria-expanded");
    if (expandedAfterEsc !== "false") {
      failures.push(`[search ${vp.name}] Escape did not close search dropdown`);
    }

    await context.close();
  }

  // 5. Navbar & mobile drawer icon-only theme toggle checks (reflecting OS preference initially)
  for (const scheme of SCHEMES) {
    // 5a. Desktop navbar toggle (right of search, none in footer)
    {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 800 },
        colorScheme: scheme,
      });
      const page = await context.newPage();
      await page.goto(`${baseUrl}/`, { waitUntil: "networkidle" });

      const readDesktopState = () =>
        page.evaluate(() => {
          const footerCount = document.querySelectorAll("footer [data-theme-toggle]").length;
          const buttons = Array.from(document.querySelectorAll("header [data-theme-toggle]"));
          const btn = buttons[0];
          const sun = btn?.querySelector('[data-theme-icon="sun"]');
          const moon = btn?.querySelector('[data-theme-icon="moon"]');
          const searchInput = document.getElementById("site-search-input");
          return {
            footerCount,
            count: buttons.length,
            text: btn?.textContent?.trim() ?? null,
            pressed: btn?.getAttribute("aria-pressed") ?? null,
            label: btn?.getAttribute("aria-label") ?? null,
            title: btn?.getAttribute("title") ?? null,
            sunDisplay: sun ? getComputedStyle(sun).display : null,
            moonDisplay: moon ? getComputedStyle(moon).display : null,
            toggleRect: btn?.getBoundingClientRect().toJSON() ?? null,
            searchRect: searchInput?.getBoundingClientRect().toJSON() ?? null,
            meta: document.querySelector('meta[name="color-scheme"]')?.getAttribute("content") ?? null,
            stored: localStorage.getItem("color-scheme"),
          };
        });

      const initialState = await readDesktopState();
      const initialIsDark = scheme === "dark";
      const expectedInitialLabel = initialIsDark ? "Switch to light theme" : "Switch to dark theme";

      if (
        initialState.footerCount !== 0 ||
        initialState.count !== 1 ||
        initialState.text !== "" ||
        initialState.pressed !== String(initialIsDark) ||
        initialState.label !== expectedInitialLabel ||
        initialState.title !== expectedInitialLabel ||
        (initialIsDark ? initialState.sunDisplay !== "none" : initialState.sunDisplay === "none") ||
        (initialIsDark ? initialState.moonDisplay === "none" : initialState.moonDisplay !== "none") ||
        !initialState.toggleRect ||
        !initialState.searchRect ||
        initialState.toggleRect.x < initialState.searchRect.x + initialState.searchRect.width - 1 ||
        Math.abs(initialState.toggleRect.height - initialState.searchRect.height) > 1 ||
        Math.abs(initialState.toggleRect.width - initialState.toggleRect.height) > 1 ||
        initialState.meta !== "light dark" ||
        initialState.stored !== null
      ) {
        failures.push(
          `[theme desktop ${scheme}] Initial navbar toggle state mismatch: ${JSON.stringify(initialState)}`
        );
      }

      const expectedOther = scheme === "light" ? "dark" : "light";
      await page.click("header [data-theme-toggle]");
      const afterFirstClick = await readDesktopState();
      const firstClickIsDark = expectedOther === "dark";
      const expectedFirstLabel = firstClickIsDark ? "Switch to light theme" : "Switch to dark theme";

      if (
        afterFirstClick.meta !== expectedOther ||
        afterFirstClick.stored !== expectedOther ||
        afterFirstClick.pressed !== String(firstClickIsDark) ||
        afterFirstClick.label !== expectedFirstLabel ||
        afterFirstClick.title !== expectedFirstLabel ||
        (firstClickIsDark ? afterFirstClick.sunDisplay !== "none" : afterFirstClick.sunDisplay === "none") ||
        (firstClickIsDark ? afterFirstClick.moonDisplay === "none" : afterFirstClick.moonDisplay !== "none")
      ) {
        failures.push(
          `[theme desktop ${scheme}] First click did not override to ${expectedOther}: ${JSON.stringify(afterFirstClick)}`
        );
      }

      await page.click("header [data-theme-toggle]");
      const afterSecondClick = await readDesktopState();

      if (
        afterSecondClick.meta !== "light dark" ||
        afterSecondClick.stored !== null ||
        afterSecondClick.pressed !== String(initialIsDark) ||
        afterSecondClick.label !== expectedInitialLabel ||
        afterSecondClick.title !== expectedInitialLabel ||
        (initialIsDark ? afterSecondClick.sunDisplay !== "none" : afterSecondClick.sunDisplay === "none") ||
        (initialIsDark ? afterSecondClick.moonDisplay === "none" : afterSecondClick.moonDisplay !== "none")
      ) {
        failures.push(
          `[theme desktop ${scheme}] Second click did not revert to system default: ${JSON.stringify(afterSecondClick)}`
        );
      }

      await context.close();
    }

    // 5b. Mobile drawer toggle (centered at bottom of menu, header toggle hidden)
    {
      const context = await browser.newContext({
        viewport: { width: 375, height: 812 },
        colorScheme: scheme,
      });
      const page = await context.newPage();
      await page.goto(`${baseUrl}/`, { waitUntil: "networkidle" });

      const headerToggleRect = await page.evaluate(() =>
        document.querySelector("header [data-theme-toggle]")?.getBoundingClientRect().toJSON() ?? null
      );
      if (headerToggleRect && (headerToggleRect.width !== 0 || headerToggleRect.height !== 0)) {
        failures.push(
          `[theme mobile ${scheme}] header [data-theme-toggle] should be hidden at 375px: ${JSON.stringify(headerToggleRect)}`
        );
      }

      await page.click("#mobile-menu-open");
      await page.waitForSelector("#mobile-nav-drawer:not([hidden])");

      const readDrawerState = () =>
        page.evaluate(() => {
          const btn = document.querySelector("#mobile-nav-drawer [data-theme-toggle]");
          const resourcesTrigger = document.getElementById("mobile-resources-trigger");
          const drawerHidden = Boolean(document.getElementById("mobile-nav-drawer")?.hidden);
          return {
            drawerHidden,
            rect: btn?.getBoundingClientRect().toJSON() ?? null,
            resourcesY: resourcesTrigger?.getBoundingClientRect().y ?? 0,
            pressed: btn?.getAttribute("aria-pressed") ?? null,
            meta: document.querySelector('meta[name="color-scheme"]')?.getAttribute("content") ?? null,
            stored: localStorage.getItem("color-scheme"),
          };
        });

      const initialDrawer = await readDrawerState();
      const centerDiff = initialDrawer.rect
        ? Math.abs(initialDrawer.rect.x + initialDrawer.rect.width / 2 - 375 / 2)
        : 999;

      if (
        !initialDrawer.rect ||
        initialDrawer.rect.width < 44 ||
        initialDrawer.rect.height < 44 ||
        Math.abs(initialDrawer.rect.width - initialDrawer.rect.height) > 1 ||
        initialDrawer.rect.y <= initialDrawer.resourcesY ||
        initialDrawer.rect.y >= 400 ||
        centerDiff > 2
      ) {
        failures.push(
          `[theme mobile ${scheme}] Drawer toggle positioning/size mismatch: ${JSON.stringify(initialDrawer)}`
        );
      }

      const expectedOther = scheme === "light" ? "dark" : "light";
      await page.click("#mobile-nav-drawer [data-theme-toggle]");
      const afterDrawerClick = await readDrawerState();
      if (
        afterDrawerClick.drawerHidden ||
        afterDrawerClick.meta !== expectedOther ||
        afterDrawerClick.stored !== expectedOther ||
        afterDrawerClick.pressed !== String(expectedOther === "dark")
      ) {
        failures.push(
          `[theme mobile ${scheme}] Drawer toggle click failed: ${JSON.stringify(afterDrawerClick)}`
        );
      }

      await context.close();
    }
  }
} finally {
  if (browser) await browser.close();
  await new Promise((resolve) => server.close(resolve));
}

if (failures.length > 0) {
  console.error(`Accessibility & responsive verification failed (${failures.length}):`);
  for (const f of failures) {
    console.error(`  - ${f}`);
  }
  process.exit(1);
}

console.log(
  `verify:a11y passed (${MATRIX_ROUTES.length} matrix routes × 3 viewports × 2 schemes + remaining routes + drawer & search checks, 0 axe violations).`
);
