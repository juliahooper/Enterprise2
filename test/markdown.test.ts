import { describe, expect, it } from "vitest";
import { CURRENCY_PLACEHOLDER, maskCurrency, restoreCurrency } from "../lib/markdown/currency";
import { renderMarkdown } from "../lib/markdown";

describe("maskCurrency", () => {
  it("masks currency dollars and keeps the string length", () => {
    const src = "Raise $2M at an $8M pre-money.";
    const masked = maskCurrency(src);
    expect(masked).toHaveLength(src.length);
    expect(masked).not.toContain("$");
    expect(restoreCurrency(masked)).toBe(src);
  });

  it("leaves LaTeX inline maths alone", () => {
    const src = "Ownership is $\\frac{1}{10}$ of the company.";
    expect(maskCurrency(src)).toBe(src);
  });

  it("handles currency and maths in the same paragraph", () => {
    const src = "Since $20M exceeds the $10M cap, use $\\frac{a}{b}$ here.";
    const masked = maskCurrency(src);
    expect(masked.indexOf("$")).toBe(src.indexOf("$\\frac"));
    expect(masked.split(CURRENCY_PLACEHOLDER)).toHaveLength(3);
  });

  it("hides escaped dollars inside maths so the span isn't cut short", () => {
    const src = "$\\frac{\\$1M}{\\$10M}$";
    const masked = maskCurrency(src);
    expect(masked.startsWith("$")).toBe(true);
    expect(masked.endsWith("$")).toBe(true);
    expect(masked.slice(1, -1)).not.toContain("$");
    expect(restoreCurrency(masked)).toBe(src);
  });

  it("does not pair dollars across paragraphs", () => {
    const src = "Costs $5.\n\nIt is $x^2$.";
    const masked = maskCurrency(src);
    expect(masked).toContain("$x^2$");
    expect(masked.startsWith("Costs " + CURRENCY_PLACEHOLDER)).toBe(true);
  });

  it("ignores dollars in code", () => {
    const src = "Run `echo $HOME` and\n\n```sh\nexport A=$B\n```\n";
    expect(maskCurrency(src)).toBe(src);
  });

  it("leaves $$ display maths for the parser", () => {
    const src = "$$\nx^2\n$$";
    expect(maskCurrency(src)).toBe(src);
  });
});

describe("renderMarkdown", () => {
  const reader = { writer: false };

  it("keeps <details> reveals", async () => {
    const { html } = await renderMarkdown("<details>\n<summary>Show</summary>\n\nAnswer\n\n</details>", reader);
    expect(html).toContain("<details>");
    expect(html).toContain("<summary>Show</summary>");
  });

  it("renders GFM tables and task lists", async () => {
    const { html } = await renderMarkdown("| a | b |\n| - | - |\n| 1 | 2 |\n\n- [ ] todo", reader);
    expect(html).toContain('<div class="table-wrap"><table>');
    expect(html).toContain('type="checkbox"');
  });

  it("renders maths with KaTeX without eating currency", async () => {
    const { html } = await renderMarkdown("Raise $5M at $\\frac{1}{2}$ dilution, then $3M more.", reader);
    expect(html).toContain('class="katex"');
    expect(html).toContain("Raise $5M");
    expect(html).toContain("then $3M more");
  });

  it("turns mermaid blocks into diagram containers", async () => {
    const { html } = await renderMarkdown("```mermaid\nflowchart LR\n A --> B\n```", reader);
    expect(html).toContain('class="mermaid-diagram"');
    expect(html).toContain('<pre class="mermaid-src">flowchart LR\n A --> B');
  });

  it("marks external links", async () => {
    const { html } = await renderMarkdown("[x](https://example.com) and [y](/local)", reader);
    expect(html).toContain('target="_blank"');
    expect(html).toContain("(opens in a new tab)");
    expect(html).toMatch(/<a href="\/local">y<\/a>/);
  });

  it("strips writer notes and empty template sections for readers", async () => {
    const src = "## Intro\n\nHello\n\n<!-- plan -->\n\n> **Final edit:** add a button\n\n## Exercise\n\n<!-- todo -->\n";
    const { html, toc } = await renderMarkdown(src, reader);
    expect(html).not.toContain("plan");
    expect(html).not.toContain("Final edit");
    expect(html).not.toContain("Exercise");
    expect(toc.map((t) => t.text)).toEqual(["Intro"]);
  });

  it("shows writer notes in the writer build", async () => {
    const src = "## Intro\n\n<!-- plan -->\n\n> **Final edit:** add a button\n";
    const { html } = await renderMarkdown(src, { writer: true });
    expect(html).toContain('<aside class="writer-note" data-kind="comment">plan</aside>');
    expect(html).toContain('data-kind="final-edit"');
  });

  it("keeps ordinary blockquotes", async () => {
    const { html } = await renderMarkdown("> **Note:** this is content", reader);
    expect(html).toContain("<blockquote>");
  });

  it("turns interactive markers into mount points", async () => {
    const { html } = await renderMarkdown("<!-- interactive: slotbook -->", reader);
    expect(html).toContain('data-interactive="slotbook"');
  });

  it("flags a page that is only template placeholders", async () => {
    const { isEmpty } = await renderMarkdown("## Introduction\n\n<!-- write here -->\n", reader);
    expect(isEmpty).toBe(true);
  });

  it("drops a leading h1 that repeats the page title", async () => {
    const { html } = await renderMarkdown("# My Title\n\nBody", { writer: false, title: "My title" });
    expect(html).not.toContain("<h1");
    const kept = await renderMarkdown("# Other\n\nBody", { writer: false, title: "My title" });
    expect(kept.html).toContain("<h1");
  });

  it("builds a table of contents from h2/h3", async () => {
    const { toc } = await renderMarkdown("## One\n\ntext\n\n### Two\n\ntext", reader);
    expect(toc).toEqual([
      { depth: 2, id: "one", text: "One" },
      { depth: 3, id: "two", text: "Two" },
    ]);
  });
});
