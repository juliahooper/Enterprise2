import type { Element, ElementContent, Root, RootContent } from "hast";
import { toString } from "hast-util-to-string";
import { SKIP, visit } from "unist-util-visit";
import type { VFile } from "vfile";
import { restoreCurrency } from "./currency";

export interface TocItem {
  depth: 2 | 3;
  id: string;
  text: string;
}

const INTERACTIVE_MARKER = /^\s*interactive:\s*([\w-]+)\s*$/;

function el(
  tagName: string,
  properties: Element["properties"],
  children: ElementContent[] = [],
): Element {
  return { type: "element", tagName, properties, children };
}

function isHeading(node: RootContent | undefined): node is Element {
  return node?.type === "element" && /^h[1-6]$/.test(node.tagName);
}

function headingLevel(node: Element): number {
  return Number(node.tagName.slice(1));
}

function isBlank(node: RootContent): boolean {
  return node.type === "text" && node.value.trim() === "";
}

/** `> **Final edit:** ...` blockquotes are notes for the web team, not content. */
function isFinalEditNote(node: Element): boolean {
  if (node.tagName !== "blockquote") return false;
  const firstPara = node.children.find((c) => c.type === "element");
  if (firstPara?.type !== "element" || firstPara.tagName !== "p") return false;
  const firstInline = firstPara.children.find((c) => !(c.type === "text" && !c.value.trim()));
  return (
    firstInline?.type === "element" &&
    firstInline.tagName === "strong" &&
    /^final edit/i.test(toString(firstInline).trim())
  );
}

/**
 * HTML comments and "Final edit" blockquotes become writer notes. In the
 * writer build they render as grey asides (hidden in reader mode by CSS);
 * in the public build they are removed entirely.
 * `<!-- interactive: id -->` comments become mount points for interactives.
 */
export function rehypeWriterNotes(options: { writer: boolean }) {
  return (tree: Root) => {
    visit(tree, (node, index, parent) => {
      if (!parent || index === undefined) return;

      if (node.type === "comment") {
        const marker = INTERACTIVE_MARKER.exec(node.value);
        if (marker) {
          parent.children[index] = el("div", {
            className: ["interactive-slot"],
            dataInteractive: marker[1],
          });
          return SKIP;
        }
        if (options.writer && node.value.trim()) {
          // Keep indentation in multi-line planning notes; trim one-liners.
          const value = node.value.replace(/^[ \t]*\n/, "").replace(/\s+$/, "");
          parent.children[index] = el(
            "aside",
            { className: ["writer-note"], dataKind: "comment" },
            [{ type: "text", value: value.includes("\n") ? value : value.trim() }],
          );
          return SKIP;
        }
        parent.children.splice(index, 1);
        return [SKIP, index];
      }

      if (node.type === "element" && isFinalEditNote(node)) {
        if (options.writer) {
          parent.children[index] = el(
            "aside",
            { className: ["writer-note"], dataKind: "final-edit" },
            node.children,
          );
          return SKIP;
        }
        parent.children.splice(index, 1);
        return [SKIP, index];
      }
      return undefined;
    });
  };
}

const SOURCE_BLOCKS = new Set([
  "p", "li", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "pre", "table", "td", "th", "details",
]);

/**
 * Writer build only: record where rendered text came from in the markdown
 * file, so inline edits and "Edit source" can be turned back into exact
 * file changes.
 * - Text runs that are a verbatim copy of their source get wrapped in
 *   `<span data-s data-e>` (raw-file offsets). Text behind escapes or
 *   entities doesn't match its source slice and is left unwrapped.
 * - Block elements get `data-bs`/`data-be` covering their whole source.
 */
export function rehypeSourceOffsets(options: { body: string; offset: number }) {
  return (tree: Root) => {
    visit(tree, (node, index, parent) => {
      const pos = node.position;
      const s = pos?.start?.offset;
      const e = pos?.end?.offset;
      if (s === undefined || e === undefined) return;

      if (node.type === "element" && SOURCE_BLOCKS.has(node.tagName)) {
        node.properties.dataBs = s + options.offset;
        node.properties.dataBe = e + options.offset;
        return;
      }
      if (node.type === "text" && parent && index !== undefined && node.value.trim()) {
        if (options.body.slice(s, e) !== node.value) return;
        parent.children[index] = el("span", { dataS: s + options.offset, dataE: e + options.offset }, [
          { type: "text", value: node.value },
        ]);
        return SKIP;
      }
      return undefined;
    });
  };
}

const SPEC_HEADING = /^interactive element/i;
const END_HEADINGS = /^(additional resources|go deeper|further reading|references)/i;

function slot(id: string): Element {
  return el("div", { className: ["interactive-slot"], dataInteractive: id });
}

/**
 * Put built games on the page.
 * - `<!-- interactive: id -->` markers are already slots (see rehypeWriterNotes).
 * - Any other game for the page replaces the body of its "Interactive
 *   Element" section: the writer's spec becomes a writer note, and the
 *   heading becomes "Try it: <game>".
 * - With no such section, games go in a "Try it" section before the
 *   resources/references at the end.
 */
export function rehypeInteractives(options: { games: Array<{ id: string; title: string }>; writer: boolean }) {
  return (tree: Root) => {
    if (options.games.length === 0) return;
    const placed = new Set<string>();
    visit(tree, "element", (node) => {
      const id = node.properties.dataInteractive;
      if (typeof id === "string") placed.add(id);
    });
    const games = options.games.filter((g) => !placed.has(g.id));
    if (games.length === 0) return;

    const kids = tree.children;
    const heading = (title: string): Element =>
      el("h2", {}, [{ type: "text", value: title }]);
    const title = games.length === 1 ? `Try it: ${(games[0] as { title: string }).title}` : "Try it";
    const at = kids.findIndex((n) => n.type === "element" && n.tagName === "h2" && SPEC_HEADING.test(toString(n).trim()));

    if (at === -1) {
      let end = kids.findIndex((n) => n.type === "element" && n.tagName === "h2" && END_HEADINGS.test(toString(n).trim()));
      if (end === -1) end = kids.length;
      kids.splice(end, 0, heading(title), ...games.map((g) => slot(g.id)));
      return;
    }

    let stop = at + 1;
    while (stop < kids.length && !(kids[stop]?.type === "element" && (kids[stop] as Element).tagName === "h2")) stop++;
    const spec = kids.slice(at + 1, stop).filter((n) => !isBlank(n)) as ElementContent[];
    const replacement: RootContent[] = [heading(title)];
    if (options.writer && spec.length > 0) {
      replacement.push(el("aside", { className: ["writer-note"], dataKind: "spec" }, spec));
    }
    replacement.push(...games.map((g) => slot(g.id)));
    kids.splice(at, stop - at, ...replacement);
  };
}

/** Put back the `$` signs that `maskCurrency` hid from the math parser. */
export function rehypeRestoreCurrency() {
  return (tree: Root) => {
    visit(tree, "text", (node) => {
      node.value = restoreCurrency(node.value);
    });
  };
}

/**
 * Reader view: drop headings whose section has nothing under it (e.g. an
 * unfilled template "Interactive Element (optional)" once its comment is gone).
 * Walks backwards so a parent heading whose only children were empty
 * subheadings is removed too.
 */
export function rehypeDropEmptySections() {
  return (tree: Root) => {
    const kids = tree.children;
    for (let i = kids.length - 1; i >= 0; i--) {
      const node = kids[i];
      if (!isHeading(node) || node.tagName === "h1") continue;
      let j = i + 1;
      while (j < kids.length && isBlank(kids[j] as RootContent)) j++;
      const next = kids[j];
      if (next === undefined || (isHeading(next) && headingLevel(next) <= headingLevel(node))) {
        kids.splice(i, j - i);
      }
    }
  };
}

function normalise(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/** The page renders the title as its own h1, so drop a matching leading h1 in the body. */
export function rehypeDropLeadingTitle(options: { title?: string }) {
  return (tree: Root) => {
    if (!options.title) return;
    const idx = tree.children.findIndex((c) => c.type === "element");
    const first = tree.children[idx];
    if (first?.type === "element" && first.tagName === "h1") {
      if (normalise(toString(first)) === normalise(options.title)) {
        tree.children.splice(idx, 1);
      }
    }
  };
}

/** ```mermaid blocks become a container the client-side Mermaid component renders. */
export function rehypeMermaid() {
  return (tree: Root) => {
    visit(tree, "element", (node, index, parent) => {
      if (!parent || index === undefined || node.tagName !== "pre") return;
      const code = node.children.find((c): c is Element => c.type === "element");
      const classes = code?.properties?.className;
      if (!code || !Array.isArray(classes) || !classes.includes("language-mermaid")) return;
      parent.children[index] = el("div", { className: ["mermaid-diagram"], dataBs: node.properties.dataBs, dataBe: node.properties.dataBe }, [
        el("pre", { className: ["mermaid-src"] }, [{ type: "text", value: toString(code) }]),
      ]);
      return SKIP;
    });
  };
}

/** External links open in a new tab and say so. Wide tables get a scroll wrapper. */
export function rehypeLinksAndTables() {
  return (tree: Root) => {
    visit(tree, "element", (node) => {
      if (node.tagName !== "a" || typeof node.properties.href !== "string") return;
      if (!/^https?:\/\//.test(node.properties.href)) return;
      node.properties.target = "_blank";
      node.properties.rel = ["noopener", "noreferrer"];
      node.children.push(
        el("span", { className: ["ext"], ariaHidden: "true" }, [{ type: "text", value: " ↗" }]),
        el("span", { className: ["sr-only"] }, [{ type: "text", value: " (opens in a new tab)" }]),
      );
      return SKIP;
    });
    visit(tree, "element", (node, index, parent) => {
      if (node.tagName !== "table" || !parent || index === undefined) return;
      parent.children[index] = el("div", { className: ["table-wrap"] }, [node]);
      return SKIP;
    });
  };
}

/** Collect h2/h3 headings for the "On this page" list, and flag empty pages. */
export function rehypeCollectToc() {
  return (tree: Root, file: VFile) => {
    const toc: TocItem[] = [];
    visit(tree, "element", (node) => {
      if ((node.tagName === "h2" || node.tagName === "h3") && typeof node.properties.id === "string") {
        toc.push({
          depth: node.tagName === "h2" ? 2 : 3,
          id: node.properties.id,
          text: toString(node).trim(),
        });
      }
    });
    const hasContent = tree.children.some(
      (c) =>
        c.type === "element" &&
        !(Array.isArray(c.properties.className) && c.properties.className.includes("writer-note")),
    );
    file.data.toc = toc;
    file.data.isEmpty = !hasContent;
  };
}
