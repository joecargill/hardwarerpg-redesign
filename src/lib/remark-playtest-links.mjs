import path from "node:path";

function walk(node, fn) {
  if (!node || typeof node !== "object") return;
  fn(node);
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      walk(child, fn);
    }
  }
}

function normalizePlaytestPathname(pathname) {
  let clean = pathname.replace(/\.md$/i, "");
  clean = clean.replace(/\/index$/i, "");
  if (clean === "/playtest" || clean === "/playtest/") {
    return "/playtest/";
  }
  if (!clean.endsWith("/")) {
    clean += "/";
  }
  return clean;
}

export default function remarkPlaytestLinks() {
  return (tree, file) => {
    const filePath = file?.history?.[0] ?? "";
    const normalizedFilePath = filePath.replace(/\\/g, "/");
    const marker = "/rules/playtest/";
    const idx = normalizedFilePath.lastIndexOf(marker);
    const relDir =
      idx >= 0
        ? path.posix.dirname(normalizedFilePath.slice(idx + marker.length))
        : ".";

    walk(tree, (node) => {
      if (node.type !== "link" || typeof node.url !== "string") return;
      const raw = node.url.trim();
      if (
        !raw ||
        raw.startsWith("#") ||
        /^(https?:|mailto:|tel:|\/\/)/i.test(raw)
      ) {
        return;
      }

      const [rawPath, rawHash = ""] = raw.split("#");
      const hash = rawHash.replace(/--+/g, "-");
      const fragment = hash ? `#${hash}` : "";

      if (rawPath.startsWith("/playtest")) {
        node.url = `${normalizePlaytestPathname(rawPath)}${fragment}`;
        return;
      }

      if (/\.md$/i.test(rawPath)) {
        const joined = path.posix.normalize(
          path.posix.join("/playtest", relDir, rawPath)
        );
        node.url = `${normalizePlaytestPathname(joined)}${fragment}`;
      }
    });
  };
}
