// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { blockCharMap, blockText, clearDecorations, drawOp, pageText, selectionOffsets, wrapOffsets } from "../components/writer/dom";
import { diffToOps, findQuote, makeQuote } from "../lib/review/anchor";
import { applyOps } from "../lib/review/apply";
import { renderMarkdown } from "../lib/markdown";

const FRONTMATTER = "---\ntitle: Test\n---\n";

/** Render a markdown file the way the writer build does and mount it. */
async function mount(body: string) {
  const file = FRONTMATTER + body;
  const { html } = await renderMarkdown(body, { writer: true, sourceOffsets: { offset: FRONTMATTER.length } });
  const root = document.createElement("div");
  root.innerHTML = html;
  document.body.replaceChildren(root);
  return { root, file };
}

/** Simulate typing into a block: replace the text of the text node containing `find`. */
function typeInto(block: HTMLElement, find: string, replace: string) {
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = n as Text;
    if (t.data.includes(find)) {
      t.data = t.data.replace(find, replace);
      return;
    }
  }
  throw new Error(`"${find}" not found`);
}

async function suggest(body: string, selector: string, find: string, replace: string) {
  const { root, file } = await mount(body);
  const block = root.querySelector<HTMLElement>(selector) as HTMLElement;
  const { text, map } = blockCharMap(block);
  typeInto(block, find, replace);
  const result = diffToOps(text, blockText(block), map);
  if (!result.ok) return { file, result, applied: undefined };
  return { file, result, applied: applyOps(file, result.ops) };
}

describe("inline edit → markdown file", () => {
  beforeEach(() => document.body.replaceChildren());

  it("edits plain text in a paragraph", async () => {
    const { applied } = await suggest("Hello world, this is plain.\n", "p", "world", "there");
    expect(applied).toEqual({ ok: true, text: FRONTMATTER + "Hello there, this is plain.\n" });
  });

  it("edits text inside bold and keeps the markdown formatting", async () => {
    const { applied } = await suggest("Some **bold claim** here.\n", "p", "bold claim", "strong claim");
    expect(applied).toEqual({ ok: true, text: FRONTMATTER + "Some **strong claim** here.\n" });
  });

  it("edits link text without touching the URL", async () => {
    const { applied } = await suggest("Read [the guide](https://example.com) now.\n", "p", "the guide", "this guide");
    expect(applied).toEqual({ ok: true, text: FRONTMATTER + "Read [this guide](https://example.com) now.\n" });
  });

  it("edits a list item", async () => {
    const { applied } = await suggest("- first item\n- second item\n", "li:nth-child(2)", "second", "2nd");
    expect(applied).toEqual({ ok: true, text: FRONTMATTER + "- first item\n- 2nd item\n" });
  });

  it("edits a heading", async () => {
    const { applied } = await suggest("## Key Concepts\n\nText.\n", "h2", "Key", "Core");
    expect(applied).toEqual({ ok: true, text: FRONTMATTER + "## Core Concepts\n\nText.\n" });
  });

  it("edits currency text next to maths", async () => {
    const body = "Raise $5M at $\\frac{1}{2}$ dilution.\n";
    const { applied } = await suggest(body, "p", "Raise $5M", "Raise $6M");
    expect(applied).toEqual({ ok: true, text: FRONTMATTER + "Raise $6M at $\\frac{1}{2}$ dilution.\n" });
  });

  it("refuses edits to the external-link marker (not in the source)", async () => {
    const { result } = await suggest("See [x](https://example.com).\n", "p", "↗", "!");
    expect(result.ok).toBe(false);
  });

  it("tags blocks with their whole source range for Edit source", async () => {
    const { root, file } = await mount("Para one.\n\n| a | b |\n| - | - |\n| 1 | 2 |\n");
    const p = root.querySelector<HTMLElement>("p") as HTMLElement;
    expect(file.slice(Number(p.dataset.bs), Number(p.dataset.be))).toBe("Para one.");
    const table = root.querySelector<HTMLElement>("table") as HTMLElement;
    expect(file.slice(Number(table.dataset.bs), Number(table.dataset.be))).toContain("| 1 | 2 |");
  });
});

describe("drawing review marks", () => {
  it("wraps a quote in highlight marks and clears them again", async () => {
    const { root } = await mount("Alpha **beta** gamma.\n");
    const before = root.innerHTML;
    const { text } = pageText(root);
    const at = findQuote(text, makeQuote(text, text.indexOf("ha be"), text.indexOf("ha be") + 5)) as [number, number];
    const marks = wrapOffsets(root, at[0], at[1], () => {
      const m = document.createElement("mark");
      m.className = "hl hl-comment";
      return m;
    });
    expect(marks.map((m) => m.textContent).join("")).toBe("ha be");
    expect(marks).toHaveLength(2); // crosses into the <strong>
    clearDecorations(root);
    expect(root.innerHTML).toBe(before);
  });

  it("draws a suggestion as struck-out original plus inserted text", async () => {
    const { root, file } = await mount("Hello world.\n");
    const start = file.indexOf("world");
    const ok = drawOp(root, { start, end: start + 5, original: "world", replacement: "there", before: "", after: "" }, "t1");
    expect(ok).toBe(true);
    expect(root.querySelector("del.sugg-del")?.textContent).toBe("world");
    expect(root.querySelector("ins.sugg-ins")?.textContent).toBe("there");
    // Inserted text isn't part of the page text used for quotes.
    expect(pageText(root).text).toContain("Hello world.");
    clearDecorations(root);
    expect(root.querySelector("del, ins")).toBeNull();
  });

  it("draws a pure insertion", async () => {
    const { root, file } = await mount("Hello world.\n");
    const at = file.indexOf(" world");
    expect(drawOp(root, { start: at, end: at, original: "", replacement: " big", before: "", after: "" }, "t2")).toBe(true);
    expect(root.textContent).toContain("Hello big world.");
  });

  it("reports ops it can't place", async () => {
    const { root } = await mount("Hello.\n");
    expect(drawOp(root, { start: 9999, end: 10000, original: "x", replacement: "y", before: "", after: "" }, "t3")).toBe(false);
  });

  it("converts a selection into page-text offsets", async () => {
    const { root } = await mount("First para.\n\nSecond para.\n");
    const second = root.querySelectorAll("p")[1]?.firstChild?.firstChild as Text;
    const range = document.createRange();
    range.setStart(second, 0);
    range.setEnd(second, 6);
    const offsets = selectionOffsets(root, range) as [number, number];
    expect(pageText(root).text.slice(offsets[0], offsets[1])).toBe("Second");
  });
});
