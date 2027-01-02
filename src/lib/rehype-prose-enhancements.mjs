function getText(node) {
  if (!node) return "";
  if (node.type === "text") return node.value ?? "";
  if (Array.isArray(node.children)) {
    return node.children.map(getText).join("");
  }
  return "";
}

function isNumericOrDice(text) {
  const t = text.trim();
  if (!t) return false;
  return /^(?:d\d+|\d+d\d+(?:[+-]\d+)?|\d{1,3}(?:,\d{3})*(?:\+)?|\d+[-–]\d+|—|-)$/i.test(
    t
  );
}

function isAllStrongRow(tr) {
  const cells = (tr.children ?? []).filter(
    (c) => c.type === "element" && (c.tagName === "td" || c.tagName === "th")
  );
  if (cells.length === 0) return false;
  return cells.every((cell) => {
    const meaningful = (cell.children ?? []).filter(
      (n) => !(n.type === "text" && !n.value.trim())
    );
    return (
      meaningful.length === 1 &&
      meaningful[0].type === "element" &&
      meaningful[0].tagName === "strong"
    );
  });
}

function enhanceTable(tableNode, tableLabel) {
  const children = tableNode.children ?? [];
  const theadIdx = children.findIndex(
    (c) => c.type === "element" && c.tagName === "thead"
  );
  const tbody = children.find(
    (c) => c.type === "element" && c.tagName === "tbody"
  );

  if (theadIdx >= 0) {
    const thead = children[theadIdx];
    const headerRow = (thead.children ?? []).find(
      (c) => c.type === "element" && c.tagName === "tr"
    );
    const ths = (headerRow?.children ?? []).filter(
      (c) => c.type === "element" && c.tagName === "th"
    );
    const isEmptyHeader = ths.every((th) => getText(th).trim() === "");

    if (isEmptyHeader) {
      const firstBodyRowIdx = (tbody?.children ?? []).findIndex(
        (c) => c.type === "element" && c.tagName === "tr"
      );
      const firstBodyRow =
        firstBodyRowIdx >= 0 ? tbody.children[firstBodyRowIdx] : null;

      if (firstBodyRow && isAllStrongRow(firstBodyRow)) {
        const promotedCells = (firstBodyRow.children ?? [])
          .filter((c) => c.type === "element" && (c.tagName === "td" || c.tagName === "th"))
          .map((cell) => {
            const strong = cell.children.find(
              (n) => n.type === "element" && n.tagName === "strong"
            );
            return {
              type: "element",
              tagName: "th",
              properties: { scope: "col" },
              children: strong?.children ?? cell.children,
            };
          });
        headerRow.children = promotedCells;
        tbody.children.splice(firstBodyRowIdx, 1);
      } else {
        children.splice(theadIdx, 1);
      }
    } else {
      for (const th of ths) {
        th.properties = { ...(th.properties ?? {}), scope: "col" };
      }
    }
  }

  if (tbody && Array.isArray(tbody.children)) {
    tbody.children = tbody.children.filter((node) => {
      if (node.type !== "element" || node.tagName !== "tr") return true;
      const cells = (node.children ?? []).filter(
        (c) => c.type === "element" && (c.tagName === "td" || c.tagName === "th")
      );
      return cells.some((cell) => getText(cell).trim() !== "");
    });
  }

  const finalThead = children.find(
    (c) => c.type === "element" && c.tagName === "thead"
  );
  const headerCells =
    finalThead?.children
      ?.find((c) => c.type === "element" && c.tagName === "tr")
      ?.children?.filter((c) => c.type === "element" && c.tagName === "th") ?? [];

  const bodyRows = (tbody?.children ?? []).filter(
    (c) => c.type === "element" && c.tagName === "tr"
  );

  const colCount =
    headerCells.length ||
    (bodyRows[0]?.children?.filter(
      (c) => c.type === "element" && (c.tagName === "td" || c.tagName === "th")
    ).length ??
      0);

  const firstHeaderText = getText(headerCells[0]).trim();
  const lastHeaderText = getText(headerCells[colCount - 1]).trim();
  const firstBodyCellText = getText(
    bodyRows[0]?.children?.find((c) => c.type === "element")
  ).trim();
  const lastBodyCellText = getText(
    bodyRows[0]?.children?.filter((c) => c.type === "element").at(-1)
  ).trim();

  const allLastColCompact =
    colCount >= 2 &&
    bodyRows.every((row) => {
      const last = (row.children ?? [])
        .filter((c) => c.type === "element" && (c.tagName === "td" || c.tagName === "th"))
        .at(-1);
      const t = getText(last).trim();
      return t === "" || isNumericOrDice(t) || t.length <= 12;
    });

  let tableKind = "data";
  if (
    /^d\d+$/i.test(firstHeaderText) ||
    /^roll$/i.test(firstHeaderText) ||
    /^d\d+$/i.test(firstBodyCellText) ||
    /^\d+$/.test(firstBodyCellText)
  ) {
    tableKind = "roll";
  } else if (
    allLastColCompact &&
    (/(cost|price|creds)/i.test(lastHeaderText) || isNumericOrDice(lastBodyCellText))
  ) {
    tableKind = "price";
  } else if (colCount === 2) {
    tableKind = "key-value";
  }

  tableNode.properties = {
    ...(tableNode.properties ?? {}),
    "data-table-kind": tableKind,
    "data-cols": String(colCount),
  };

  for (const row of bodyRows) {
    const cells = (row.children ?? []).filter(
      (c) => c.type === "element" && (c.tagName === "td" || c.tagName === "th")
    );
    cells.forEach((cell, idx) => {
      const txt = getText(cell).trim();
      const headerTxt = getText(headerCells[idx]).trim();
      if (
        isNumericOrDice(txt) ||
        (txt.length <= 12 &&
          /^(d\d+|cost|price|damage|armor|buffer|slots|uses)$/i.test(headerTxt))
      ) {
        cell.properties = { ...(cell.properties ?? {}), "data-numeric": "true" };
      }
    });
  }

  return {
    type: "element",
    tagName: "div",
    properties: {
      className: ["table-scroll"],
      tabIndex: 0,
      role: "region",
      "aria-label": tableLabel,
    },
    children: [tableNode],
  };
}

function createSlugger() {
  const counts = new Map();
  return (text) => {
    const base = text
      .toLowerCase()
      .trim()
      .replace(/[^\p{L}\p{N}\s_-]/gu, "")
      .replace(/\s+/g, "-");
    const count = counts.get(base) ?? 0;
    counts.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  };
}

export default function rehypeProseEnhancements() {
  return (tree) => {
    let lastHeading = "";
    const slugify = createSlugger();

    function transformChildren(parent) {
      if (!parent || !Array.isArray(parent.children)) return;
      const next = [];

      for (const child of parent.children) {
        if (child.type === "element") {
          if (/^h[2-5]$/.test(child.tagName)) {
            const headingText = getText(child).trim();
            if (headingText) lastHeading = headingText;

            const id = child.properties?.id || slugify(headingText);
            if (id) {
              child.properties = { ...(child.properties ?? {}), id };
              child.children = [
                ...(child.children ?? []),
                {
                  type: "element",
                  tagName: "a",
                  properties: {
                    className: ["heading-anchor"],
                    href: `#${id}`,
                    "aria-label": `Link to ${headingText}`,
                    "data-pagefind-ignore": "",
                  },
                  children: [
                    {
                      type: "element",
                      tagName: "span",
                      properties: { "aria-hidden": "true" },
                      children: [{ type: "text", value: "#" }],
                    },
                  ],
                },
              ];
            }
            next.push(child);
            continue;
          }

          if (child.tagName === "a" && typeof child.properties?.href === "string") {
            const href = child.properties.href;
            if ((href.startsWith("/playtest/") || href.startsWith("#")) && href.includes("--")) {
              const [p, h] = href.split("#");
              if (h) {
                child.properties.href = `${p}#${h.replace(/--+/g, "-")}`;
              }
            }
          }

          if (child.tagName === "table") {
            const label = lastHeading ? `${lastHeading} table` : "Rules table";
            next.push(enhanceTable(child, label));
            continue;
          }

          transformChildren(child);
        }

        next.push(child);
      }

      parent.children = next;
    }

    transformChildren(tree);
  };
}
