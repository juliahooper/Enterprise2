import { describe, expect, it } from "vitest";
import { diffToOps, findQuote, makeQuote, type CharMap } from "../lib/review/anchor";
import { applyOps, locateOp } from "../lib/review/apply";
import { computeInbox } from "../lib/review/inbox";
import type { EditOp, Thread } from "../lib/review/types";
import type { SectionInfo } from "../lib/content";

const op = (o: Partial<EditOp>): EditOp => ({
  start: 0,
  end: 0,
  original: "",
  replacement: "",
  before: "",
  after: "",
  ...o,
});

describe("applyOps", () => {
  const src = "The quick brown fox jumps over the lazy dog.";

  it("applies an op at its recorded offsets", () => {
    const r = applyOps(src, [op({ start: 10, end: 15, original: "brown", replacement: "red" })]);
    expect(r).toEqual({ ok: true, text: "The quick red fox jumps over the lazy dog." });
  });

  it("applies several ops in one go", () => {
    const r = applyOps(src, [
      op({ start: 4, end: 9, original: "quick", replacement: "slow" }),
      op({ start: 35, end: 39, original: "lazy", replacement: "sleepy" }),
    ]);
    expect(r).toEqual({ ok: true, text: "The slow brown fox jumps over the sleepy dog." });
  });

  it("relocates an op when the file has moved on", () => {
    const moved = "NEW LINE\n" + src;
    const r = applyOps(moved, [op({ start: 10, end: 15, original: "brown", replacement: "red", before: "quick ", after: " fox" })]);
    expect(r.ok && r.text).toBe("NEW LINE\nThe quick red fox jumps over the lazy dog.");
  });

  it("relocates an insertion by its context", () => {
    const moved = "Intro. " + src;
    const r = applyOps(moved, [op({ start: 9, end: 9, replacement: " very", before: "The quick", after: " brown" })]);
    expect(r.ok && r.text).toBe("Intro. The quick very brown fox jumps over the lazy dog.");
  });

  it("reports a conflict when the original text is gone", () => {
    const r = applyOps("Something else entirely.", [op({ start: 10, end: 15, original: "brown", replacement: "red" })]);
    expect(r.ok).toBe(false);
  });

  it("refuses ambiguous bare matches far from the old position", () => {
    const text = "x x x x x";
    expect(locateOp(text, op({ start: 500, end: 501, original: "x" }))).toBe(-1);
  });

  it("refuses overlapping ops", () => {
    const r = applyOps(src, [
      op({ start: 4, end: 15, original: "quick brown", replacement: "a" }),
      op({ start: 10, end: 19, original: "brown fox", replacement: "b" }),
    ]);
    expect(r.ok).toBe(false);
  });

  it("keeps CRLF line endings", () => {
    const crlf = "Line one\r\nLine two\r\n";
    const r = applyOps(crlf, [op({ start: 15, end: 18, original: "two", replacement: "2", before: "Line ", after: "\n" })]);
    expect(r.ok && r.text).toBe("Line one\r\nLine 2\r\n");
  });
});

describe("text quotes", () => {
  const text = "alpha beta gamma beta delta";

  it("round-trips a quote", () => {
    const q = makeQuote(text, 17, 21); // second "beta"
    expect(findQuote(text, q)).toEqual([17, 21]);
  });

  it("uses context to pick the right occurrence", () => {
    const q = makeQuote(text, 6, 10); // first "beta"
    expect(findQuote(text, q)).toEqual([6, 10]);
  });

  it("returns undefined when the text is gone", () => {
    expect(findQuote("nothing here", { exact: "beta", prefix: "", suffix: "" })).toBeUndefined();
    expect(findQuote(text, { exact: "", prefix: "", suffix: "" })).toBeUndefined();
  });
});

describe("diffToOps", () => {
  // "Hello world" where every char maps to source offset 100 + i.
  const text = "Hello world";
  const map: CharMap = Array.from(text, (_, i) => 100 + i);

  it("turns a replacement into a source op", () => {
    const r = diffToOps(text, "Hello there", map);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.ops).toHaveLength(1);
    expect(r.ops[0]).toMatchObject({ start: 106, end: 111, original: "world", replacement: "there", before: "Hello " });
  });

  it("turns an insertion into a zero-width op", () => {
    const r = diffToOps(text, "Hello big world", map);
    expect(r.ok && r.ops[0]).toMatchObject({ start: 106, end: 106, original: "", replacement: "big " });
  });

  it("fails when the edit touches unmapped text", () => {
    const partial: CharMap = [...map.slice(0, 6), null, null, null, null, null];
    const r = diffToOps(text, "Hello there", partial);
    expect(r.ok).toBe(false);
  });

  it("fails when nothing changed or the map is stale", () => {
    expect(diffToOps(text, text, map).ok).toBe(false);
    expect(diffToOps(text, "x", []).ok).toBe(false);
  });

  it("fails when a deletion spans non-contiguous source", () => {
    const gappy: CharMap = Array.from(text, (_, i) => (i < 6 ? i : 50 + i));
    expect(diffToOps(text, "Hellorld", gappy).ok).toBe(false);
  });
});

describe("computeInbox", () => {
  const sections: SectionInfo[] = [
    { page: "/founder/finance", file: "content/founder/finance/content.md", path: "founder", title: "Finance", authorId: "nathan-dobbyn" },
  ];
  const base: Thread = {
    id: "t",
    page: "/founder/finance",
    file: "content/founder/finance/content.md",
    contentSha: "0".repeat(40),
    label: "comment",
    quote: { exact: "x", prefix: "", suffix: "" },
    body: "",
    authorId: "julia-hooper",
    status: "open",
    createdAt: "2026-11-01T00:00:00Z",
    updatedAt: "2026-11-01T00:00:00Z",
    replies: [],
  };

  it("sorts threads into the right sections", () => {
    const threads: Thread[] = [
      { ...base, id: "comment-by-julia" },
      { ...base, id: "suggestion-by-julia", label: "suggestion", ops: [] },
      {
        ...base,
        id: "nathan-replied",
        replies: [{ id: "r", threadId: "nathan-replied", authorId: "nathan-dobbyn", body: "ok", createdAt: "2026-11-02T00:00:00Z" }],
        updatedAt: "2026-11-02T00:00:00Z",
      },
    ];

    const nathan = computeInbox("nathan-dobbyn", threads, sections);
    expect(nathan.onMySections.map((t) => t.id)).toEqual(["nathan-replied", "comment-by-julia", "suggestion-by-julia"]);
    expect(nathan.awaitingDecision.map((t) => t.id)).toEqual(["suggestion-by-julia"]);

    const julia = computeInbox("julia-hooper", threads, sections);
    expect(julia.repliesToMe.map((t) => t.id)).toEqual(["nathan-replied"]);
    expect(julia.mySuggestions.map((t) => t.id)).toEqual(["suggestion-by-julia"]);
    expect(julia.awaitingDecision).toEqual([]); // her own suggestion

    const andy = computeInbox("andy-cao", threads, sections);
    expect(andy.awaitingDecision).toEqual([]); // no permission
  });
});
