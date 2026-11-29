"use client";

import type { CharMap } from "@/lib/review/anchor";
import type { EditOp } from "@/lib/review/types";

/**
 * DOM helpers for drawing review marks over a section's rendered HTML.
 * The article HTML comes from dangerouslySetInnerHTML, so React never
 * re-renders inside it and these mutations are safe.
 */

/** Text we never anchor to: diagrams, KaTeX's hidden MathML copy, inserted suggestion text, review UI. */
const SKIP = "svg, .katex-mathml, ins.sugg-ins, .review-ui, .interactive-slot";

function textNodes(root: Node): Text[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) =>
      node.parentElement?.closest(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  const out: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) out.push(n as Text);
  return out;
}

interface Indexed {
  text: string;
  nodes: Array<{ node: Text; start: number }>;
}

/** The page's plain text, as used for highlight quotes. */
export function pageText(root: HTMLElement): Indexed {
  let text = "";
  const nodes: Indexed["nodes"] = [];
  for (const node of textNodes(root)) {
    nodes.push({ node, start: text.length });
    text += node.data;
  }
  return { text, nodes };
}

/** Page-text offset of a DOM boundary point (e.g. one end of the user's selection). */
function offsetOf(root: HTMLElement, index: Indexed, container: Node, offset: number): number {
  const before = document.createRange();
  before.setStart(root, 0);
  before.setEnd(container, offset);
  let count = 0;
  for (const { node } of index.nodes) {
    if (!before.intersectsNode(node)) continue;
    count += node === container ? Math.min(offset, node.length) : node.length;
  }
  return count;
}

export function selectionOffsets(root: HTMLElement, range: Range): [number, number] | undefined {
  if (!root.contains(range.commonAncestorContainer)) return undefined;
  const index = pageText(root);
  const start = offsetOf(root, index, range.startContainer, range.startOffset);
  const end = offsetOf(root, index, range.endContainer, range.endOffset);
  return end > start ? [start, end] : undefined;
}

/** Wrap page-text [start, end) in elements made by `make` (one per text node touched). */
export function wrapOffsets(root: HTMLElement, start: number, end: number, make: () => HTMLElement): HTMLElement[] {
  const { nodes } = pageText(root);
  const made: HTMLElement[] = [];
  for (let i = nodes.length - 1; i >= 0; i--) {
    const { node, start: s } = nodes[i] as Indexed["nodes"][number];
    const e = s + node.length;
    if (e <= start || s >= end) continue;
    made.unshift(wrapText(node, Math.max(start, s) - s, Math.min(end, e) - s, make));
  }
  return made;
}

function wrapText(node: Text, a: number, b: number, make: () => HTMLElement): HTMLElement {
  let target = node;
  if (b < target.length) target.splitText(b);
  if (a > 0) target = target.splitText(a);
  const wrapper = make();
  target.parentNode?.insertBefore(wrapper, target);
  wrapper.appendChild(target);
  return wrapper;
}

/** Remove every review mark and restore the original text nodes. */
export function clearDecorations(root: HTMLElement) {
  root.querySelectorAll("ins.sugg-ins").forEach((el) => el.remove());
  root.querySelectorAll("mark.hl, del.sugg-del").forEach((el) => {
    el.replaceWith(...Array.from(el.childNodes));
  });
  root.normalize();
}

/**
 * A block's text plus, for every character, its offset in the markdown file
 * (null where the text isn't a verbatim copy of the source).
 */
export function blockCharMap(block: HTMLElement): { text: string; map: CharMap } {
  let text = "";
  const map: CharMap = [];
  for (const node of textNodes(block)) {
    const span = node.parentElement?.closest<HTMLElement>("span[data-s]");
    const s = span && block.contains(span) ? Number(span.dataset.s) : NaN;
    // Offset of this text node inside its source span (spans can be split by marks).
    let within = 0;
    if (span && !Number.isNaN(s)) {
      for (const n of textNodes(span)) {
        if (n === node) break;
        within += n.length;
      }
    }
    for (let i = 0; i < node.length; i++) map.push(Number.isNaN(s) ? null : s + within + i);
    text += node.data;
  }
  return { text, map };
}

export function blockText(block: HTMLElement): string {
  return textNodes(block).map((n) => n.data).join("");
}

/**
 * Draw a suggestion's op in place: the original text struck through, the
 * replacement inserted after it. Returns false if the text isn't on the
 * page as rendered (e.g. it's inside a diagram or the file has changed).
 */
export function drawOp(root: HTMLElement, op: EditOp, threadId: string): boolean {
  const spans = Array.from(root.querySelectorAll<HTMLElement>("span[data-s]"));
  let anchor: Node | undefined;

  if (op.end > op.start) {
    for (const span of spans) {
      const s = Number(span.dataset.s);
      const e = Number(span.dataset.e);
      if (e <= op.start || s >= op.end) continue;
      let pos = s;
      for (const node of textNodes(span)) {
        const ns = pos;
        const ne = pos + node.length;
        pos = ne;
        if (ne <= op.start || ns >= op.end) continue;
        anchor = wrapText(node, Math.max(op.start, ns) - ns, Math.min(op.end, ne) - ns, () => {
          const del = document.createElement("del");
          del.className = "sugg-del";
          del.dataset.thread = threadId;
          return del;
        });
      }
    }
  } else {
    for (const span of spans) {
      const s = Number(span.dataset.s);
      const e = Number(span.dataset.e);
      if (op.start < s || op.start > e) continue;
      let pos = s;
      for (const node of textNodes(span)) {
        if (op.start <= pos + node.length) {
          const rest = node.splitText(op.start - pos);
          anchor = document.createTextNode("");
          rest.parentNode?.insertBefore(anchor, rest);
          break;
        }
        pos += node.length;
      }
      if (anchor) break;
    }
  }

  if (!anchor) return false;
  if (op.replacement) {
    const ins = document.createElement("ins");
    ins.className = "sugg-ins";
    ins.dataset.thread = threadId;
    ins.textContent = op.replacement;
    anchor.parentNode?.insertBefore(ins, anchor.nextSibling);
  }
  return true;
}
