import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { buildRulesNavTree } from "../lib/rules-nav";
import {
  CAIRN_ATTRIBUTION,
  LICENSE_URL,
  PLAYTEST_VERSION,
  SITE_NAME,
  SITE_URL,
  TERMINAL_URL,
  getRuleDescription,
  toMarkdownHref,
} from "../lib/rules-meta";

export const GET: APIRoute = async () => {
  const entries = await getCollection("playtest");
  const entryById = new Map(entries.map((entry) => [entry.id, entry]));
  const { root, sections } = buildRulesNavTree(entries);

  const lines: string[] = [
    `# ${SITE_NAME}`,
    "",
    `> Hardware is a cyberpunk tabletop roleplaying game of survival in a dark future of criminals, corporations, opportunity, and a city that grinds away your humanity. Playtest v${PLAYTEST_VERSION} ruleset.`,
    "",
    `- Canonical Site: ${SITE_URL}/`,
    `- Full Ruleset (Single Markdown): ${SITE_URL}/llms-full.txt`,
    `- Sitemap: ${SITE_URL}/sitemap-index.xml`,
    `- Author: Joe Cargill`,
    `- License: CC-BY-SA 4.0 (${LICENSE_URL})`,
    `- Attribution: ${CAIRN_ATTRIBUTION}`,
    `- Terminal VTT: ${TERMINAL_URL}`,
    "",
    `## Playtest v${PLAYTEST_VERSION} Rules`,
    "",
  ];

  if (root) {
    const rootEntry = entryById.get(root.id);
    const rootUrl = new URL(root.href, SITE_URL).href;
    const rootMdUrl = rootEntry
      ? new URL(toMarkdownHref(rootEntry), SITE_URL).href
      : "";
    const rootDesc = rootEntry ? getRuleDescription(rootEntry) : "";
    lines.push(
      `- [${root.title}](${rootUrl})${rootMdUrl ? ` ([Markdown](${rootMdUrl}))` : ""}: ${rootDesc}`
    );
  }

  for (const section of sections) {
    const sectionEntry = entryById.get(section.id);
    const sectionUrl = new URL(section.href, SITE_URL).href;
    const sectionMdUrl = sectionEntry
      ? new URL(toMarkdownHref(sectionEntry), SITE_URL).href
      : "";
    const sectionDesc = sectionEntry ? getRuleDescription(sectionEntry) : "";

    if (section.children.length === 0) {
      lines.push(
        `- [${section.title}](${sectionUrl})${sectionMdUrl ? ` ([Markdown](${sectionMdUrl}))` : ""}: ${sectionDesc}`
      );
      continue;
    }

    lines.push(
      "",
      `### ${section.title}`,
      "",
      `- [${section.title} Overview](${sectionUrl})${sectionMdUrl ? ` ([Markdown](${sectionMdUrl}))` : ""}: ${sectionDesc}`
    );

    for (const child of section.children) {
      const childEntry = entryById.get(child.id);
      const childUrl = new URL(child.href, SITE_URL).href;
      const childMdUrl = childEntry
        ? new URL(toMarkdownHref(childEntry), SITE_URL).href
        : "";
      const childDesc = childEntry ? getRuleDescription(childEntry) : "";
      lines.push(
        `- [${child.title}](${childUrl})${childMdUrl ? ` ([Markdown](${childMdUrl}))` : ""}: ${childDesc}`
      );
    }
  }

  return new Response(`${lines.join("\n").trimEnd()}\n`, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
};
