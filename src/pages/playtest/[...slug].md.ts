import type { APIRoute } from "astro";
import { getCollection } from "astro:content";
import { buildRulesNavTree, normalizePlaytestId } from "../../lib/rules-nav";
import { getMarkdownRouteSlug, renderEntryMarkdown } from "../../lib/rules-meta";

export async function getStaticPaths() {
  const entries = await getCollection("playtest");
  const { sections } = buildRulesNavTree(entries);
  const childrenById = new Map(sections.map((s) => [s.id, s.children]));

  return entries.map((entry) => {
    const cleanId = normalizePlaytestId(entry.id);
    const childItems =
      cleanId === "" ? sections : (childrenById.get(entry.id) ?? []);

    return {
      params: { slug: getMarkdownRouteSlug(entry) },
      props: { entry, childItems },
    };
  });
}

export const GET: APIRoute = async ({ props }) => {
  const { entry, childItems } = props;
  const markdown = renderEntryMarkdown(entry, childItems, {
    headingLevel: 1,
    includeHeaderMeta: true,
  });

  return new Response(markdown, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
    },
  });
};
