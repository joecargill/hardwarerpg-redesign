import { getCollection, render, type CollectionEntry } from "astro:content";

export interface RulesHeading {
  depth: 2 | 3;
  slug: string;
  text: string;
}

export interface RulesNavItem {
  id: string;
  slug: string;
  title: string;
  href: string;
  order: number;
  isIndex: boolean;
  headings: RulesHeading[];
  children: RulesNavItem[];
}

export function getEntrySourcePath(entry: CollectionEntry<"playtest">): string {
  const raw = entry.filePath?.replace(/\\/g, "/");
  if (raw) return raw;
  return `rules/playtest/${entry.id}.md`;
}

export function isIndexEntry(entry: CollectionEntry<"playtest">): boolean {
  const sourcePath = getEntrySourcePath(entry);
  return (
    entry.id === "index" ||
    entry.id.endsWith("/index") ||
    sourcePath.endsWith("/index.md")
  );
}

export function normalizePlaytestId(id: string): string {
  return id.replace(/(?:^|\/)index$/, "");
}

export function toPlaytestHref(id: string): string {
  const cleanId = normalizePlaytestId(id);
  return cleanId === "" ? "/playtest/" : `/playtest/${cleanId}/`;
}

export function sortRulesEntries(
  a: CollectionEntry<"playtest">,
  b: CollectionEntry<"playtest">
): number {
  return (
    (a.data.order ?? 999) - (b.data.order ?? 999) ||
    a.data.title.localeCompare(b.data.title)
  );
}

export function selectTocHeadings(
  headings: ReadonlyArray<{ depth: number; slug: string; text: string }>
): RulesHeading[] {
  const h2Count = headings.filter((h) => h.depth === 2).length;
  const includeH3 = h2Count <= 2;

  return headings
    .filter(
      (h): h is RulesHeading =>
        h.depth === 2 || (includeH3 && h.depth === 3)
    )
    .map((h) => ({
      depth: h.depth,
      slug: h.slug,
      text: h.text.replace(/#$/, "").trim(),
    }));
}

export function buildRulesNavTree(
  entries: CollectionEntry<"playtest">[],
  headingsById: Map<string, RulesHeading[]> = new Map()
): {
  root: RulesNavItem | null;
  sections: RulesNavItem[];
  flatPages: RulesNavItem[];
} {
  const sorted = [...entries].sort(sortRulesEntries);
  const byCleanId = new Map<string, RulesNavItem>();

  for (const entry of sorted) {
    const cleanId = normalizePlaytestId(entry.id);
    byCleanId.set(cleanId, {
      id: entry.id,
      slug: cleanId,
      title: entry.data.title,
      href: toPlaytestHref(entry.id),
      order: entry.data.order ?? 999,
      isIndex: isIndexEntry(entry),
      headings: headingsById.get(entry.id) ?? [],
      children: [],
    });
  }

  const root = byCleanId.get("") ?? null;
  const sections: RulesNavItem[] = [];

  for (const item of byCleanId.values()) {
    if (item.slug === "") continue;
    if (!item.slug.includes("/")) {
      sections.push(item);
    } else {
      const parentSlug = item.slug.slice(0, item.slug.lastIndexOf("/"));
      const parent = byCleanId.get(parentSlug);
      if (parent) {
        parent.children.push(item);
      } else {
        sections.push(item);
      }
    }
  }

  const flatPages: RulesNavItem[] = [];
  if (root) flatPages.push(root);
  for (const section of sections) {
    flatPages.push(section);
    for (const child of section.children) {
      flatPages.push(child);
    }
  }

  return { root, sections, flatPages };
}

export async function loadRulesNavWithHeadings() {
  const entries = await getCollection("playtest");
  const headingsById = new Map<string, RulesHeading[]>();

  await Promise.all(
    entries.map(async (entry) => {
      const { headings } = await render(entry);
      headingsById.set(entry.id, selectTocHeadings(headings));
    })
  );

  const tree = buildRulesNavTree(entries, headingsById);
  return { entries, ...tree };
}
