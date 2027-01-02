import path from "node:path";
import type { CollectionEntry } from "astro:content";
import {
  getEntrySourcePath,
  normalizePlaytestId,
  toPlaytestHref,
  type RulesNavItem,
} from "./rules-nav";

export const SITE_URL = "https://hardwarerpg.com";
export const SITE_NAME = "Hardware RPG";
export const PLAYTEST_VERSION = "0.4";
export const LICENSE_URL = "https://creativecommons.org/licenses/by-sa/4.0/";
export const CAIRN_ATTRIBUTION =
  "Adapted from Cairn by Yochai Gal (https://cairnrpg.com), CC-BY-SA 4.0";
export const TERMINAL_URL = "https://terminal.hardwarerpg.com";
export const DEFAULT_WIP_NOTICE =
  "Work in progress. These rules are incomplete or subject to change.";

export function getWipNotice(entry: CollectionEntry<"playtest">): string | null {
  if (entry.data.wip === true) return DEFAULT_WIP_NOTICE;
  if (typeof entry.data.wip === "string") {
    const trimmed = entry.data.wip.trim();
    return trimmed ? trimmed : null;
  }
  return null;
}

export const RULES_DESCRIPTIONS: Record<string, string> = {
  "": "Overview and section index for the Hardware RPG Playtest v0.4 cyberpunk tabletop roleplaying ruleset.",
  "character-creation":
    "Step-by-step character generation for Hardware RPG: backgrounds, attributes, Hit Protection, inventory slots, traits, and bonds.",
  "core-rules":
    "Core mechanics for Hardware RPG: Attributes, Saves, Stamina, Healing & Recovery, Deprivation & Fatigue, and Panic.",
  "combat-rules":
    "Tactical combat rules for Hardware RPG: rounds, actions, attacking and damage, armor, buffer, ranged combat, and panic.",
  "wounds-and-strain":
    "Wounds and Strain tables and recovery rules when taking Body damage or neural stress in Hardware RPG.",
  "cyberware-and-hacks":
    "Rules for installing cyberware, Max CTR reduction, trigger stress dice, and executing hacks.",
  "gear-tags":
    "Reference glossary of general and combat gear tags affecting inventory slots, noise, stealth, and action order.",
  "threat-index":
    "Threat index and stat blocks for street, corporate, robotic, and military adversaries in Hardware RPG.",
  marketplace:
    "Hardware RPG Marketplace index covering armory, equipment, services, cyberware, hacks, and prototypes with Cred prices.",
  "marketplace/armory":
    "Armor, buffer protection, melee weapons, handguns, rifles, and shotguns with damage, tags, and Cred prices.",
  "marketplace/equipment":
    "Field gear, medical supplies, neurodampers, and utility equipment with tags and Cred prices.",
  "marketplace/services":
    "Transport, housing, food, recovery, cyberware installation, and contractor services priced in Creds.",
  "marketplace/cyberware":
    "Purchasable cyberware implants for protection, weaponry, enhancements, and cosmetics with Cred prices.",
  "marketplace/hacks":
    "Software hacks and neural programs with stress trigger dice and Cred prices.",
  "marketplace/prototypes":
    "Rare corporate prototype implants and engrams unobtainable through normal marketplace channels.",
};

export function getRuleDescription(entry: CollectionEntry<"playtest">): string {
  const explicit = entry.data.description?.trim();
  if (explicit) return explicit;
  const cleanId = normalizePlaytestId(entry.id);
  return (
    RULES_DESCRIPTIONS[cleanId] ??
    `${entry.data.title} rules reference for ${SITE_NAME} Playtest v${PLAYTEST_VERSION}.`
  );
}

export function getMarkdownRouteSlug(entry: CollectionEntry<"playtest">): string {
  const sourcePath = getEntrySourcePath(entry);
  return sourcePath.replace(/^rules\/playtest\//, "").replace(/\.md$/i, "");
}

export function toMarkdownHref(entry: CollectionEntry<"playtest">): string {
  return `/playtest/${getMarkdownRouteSlug(entry)}.md`;
}

function normalizePlaytestUrlPath(pathname: string): string {
  let clean = pathname.replace(/\.md$/i, "").replace(/\/index$/i, "");
  if (clean === "/playtest" || clean === "/playtest/") {
    return "/playtest/";
  }
  if (!clean.endsWith("/")) {
    clean += "/";
  }
  return clean;
}

export function normalizeMarkdownLinks(
  markdown: string,
  sourceRelDir: string
): string {
  return markdown.replace(
    /(\[[^\]]+\]\()([^)\s]+)(\))/g,
    (full, prefix, rawUrl, suffix) => {
      const trimmed = rawUrl.trim();
      if (
        !trimmed ||
        trimmed.startsWith("#") ||
        /^(https?:|mailto:|tel:|\/\/)/i.test(trimmed)
      ) {
        return full;
      }

      const [rawPath, rawHash = ""] = trimmed.split("#");
      const hash = rawHash.replace(/--+/g, "-");
      const fragment = hash ? `#${hash}` : "";

      if (rawPath.startsWith("/playtest")) {
        const canonical = `${SITE_URL}${normalizePlaytestUrlPath(rawPath)}${fragment}`;
        return `${prefix}${canonical}${suffix}`;
      }

      if (/\.md$/i.test(rawPath)) {
        const joined = path.posix.normalize(
          path.posix.join("/playtest", sourceRelDir, rawPath)
        );
        const canonical = `${SITE_URL}${normalizePlaytestUrlPath(joined)}${fragment}`;
        return `${prefix}${canonical}${suffix}`;
      }

      return full;
    }
  );
}

function shiftMarkdownHeadings(markdown: string, shift: number): string {
  if (shift <= 0) return markdown;
  return markdown.replace(/^(#{1,6})(\s+)/gm, (_, hashes: string, space: string) => {
    const nextDepth = Math.min(6, hashes.length + shift);
    return `${"#".repeat(nextDepth)}${space}`;
  });
}

export interface RenderEntryMarkdownOptions {
  headingLevel?: 1 | 2;
  includeHeaderMeta?: boolean;
}

export function renderEntryMarkdown(
  entry: CollectionEntry<"playtest">,
  childItems: RulesNavItem[] = [],
  options: RenderEntryMarkdownOptions = {}
): string {
  const headingLevel = options.headingLevel ?? 1;
  const includeHeaderMeta = options.includeHeaderMeta ?? true;
  const headingPrefix = "#".repeat(headingLevel);

  const canonicalUrl = new URL(toPlaytestHref(entry.id), SITE_URL).href;
  const description = getRuleDescription(entry);
  const sourcePath = getEntrySourcePath(entry);
  const relDir = path.posix.dirname(
    sourcePath.replace(/^rules\/playtest\//, "")
  );

  const rawBody = (entry.body ?? "").trim();
  const normalizedBody = rawBody
    ? normalizeMarkdownLinks(rawBody, relDir)
    : "";
  const body =
    headingLevel > 1 && normalizedBody
      ? shiftMarkdownHeadings(normalizedBody, headingLevel - 1)
      : normalizedBody;

  const lines: string[] = [`${headingPrefix} ${entry.data.title}`];

  if (includeHeaderMeta) {
    lines.push(
      "",
      `> ${description}`,
      "",
      `- Canonical URL: ${canonicalUrl}`,
      `- Author: Joe Cargill`,
      `- License: CC-BY-SA 4.0 (${LICENSE_URL})`,
      `- Attribution: ${CAIRN_ATTRIBUTION}`
    );
  } else {
    lines.push("", `Canonical URL: ${canonicalUrl}`);
  }

  const wipNotice = getWipNotice(entry);
  if (wipNotice) {
    lines.push("", `> ${wipNotice}`);
  }

  if (body) {
    lines.push("", body);
  }

  if (childItems.length > 0) {
    const sectionPrefix = "#".repeat(Math.min(6, headingLevel + 1));
    lines.push("", `${sectionPrefix} Sections`, "");
    for (const child of childItems) {
      const childUrl = new URL(child.href, SITE_URL).href;
      lines.push(`- [${child.title}](${childUrl})`);
    }
  }

  return `${lines.join("\n").trimEnd()}\n`;
}
