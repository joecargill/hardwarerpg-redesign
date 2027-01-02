import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { buildRulesNavTree } from "../lib/rules-nav";
import {
  CAIRN_ATTRIBUTION,
  LICENSE_URL,
  PLAYTEST_VERSION,
  SITE_NAME,
  SITE_URL,
  renderEntryMarkdown,
} from "../lib/rules-meta";

export const GET: APIRoute = async () => {
  const entries = await getCollection("playtest");
  const entryById = new Map(entries.map((entry) => [entry.id, entry]));
  const { sections, flatPages } = buildRulesNavTree(entries);
  const childrenById = new Map(sections.map((s) => [s.id, s.children]));

  const headerLines: string[] = [
    `# ${SITE_NAME} — Complete Playtest v${PLAYTEST_VERSION} Ruleset`,
    "",
    `> Hardware is a cyberpunk tabletop roleplaying game of survival in a dark future of criminals, corporations, opportunity, and a city that grinds away your humanity.`,
    "",
    `- Canonical Site: ${SITE_URL}/`,
    `- Index: ${SITE_URL}/llms.txt`,
    `- Author: Joe Cargill`,
    `- License: CC-BY-SA 4.0 (${LICENSE_URL})`,
    `- Attribution: ${CAIRN_ATTRIBUTION}`,
    "",
    "## Contents",
    "",
    ...flatPages.map((page) => `- [${page.title}](${new URL(page.href, SITE_URL).href})`),
  ];

  const compiledSections = flatPages
    .map((page) => {
      const entry = entryById.get(page.id);
      if (!entry) return null;
      const childItems = page.slug === "" ? sections : (childrenById.get(page.id) ?? []);
      return renderEntryMarkdown(entry, childItems, {
        headingLevel: 2,
        includeHeaderMeta: false,
      }).trimEnd();
    })
    .filter((section): section is string => Boolean(section));

  const documentBody = [headerLines.join("\n"), ...compiledSections].join("\n\n---\n\n");

  return new Response(`${documentBody}\n`, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
};
