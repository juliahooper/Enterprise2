import DiffMatchPatch from "diff-match-patch";
import type { EditOp, TextQuote } from "./types";

const CONTEXT = 32;

/** Build a text quote for [start, end) of the page text. */
export function makeQuote(text: string, start: number, end: number): TextQuote {
  return {
    exact: text.slice(start, end),
    prefix: text.slice(Math.max(0, start - CONTEXT), start),
    suffix: text.slice(end, end + CONTEXT),
  };
}

/**
 * Find a quote in the page text. Prefers the occurrence whose surrounding
 * text matches best; returns [start, end) or undefined if the text is gone.
 */
export function findQuote(text: string, quote: TextQuote): [number, number] | undefined {
  if (!quote.exact) return undefined;
  let best: { at: number; score: number } | undefined;
  for (let at = text.indexOf(quote.exact); at !== -1; at = text.indexOf(quote.exact, at + 1)) {
    let score = 0;
    const before = text.slice(0, at);
    const after = text.slice(at + quote.exact.length);
    while (score < quote.prefix.length && before[before.length - 1 - score] === quote.prefix[quote.prefix.length - 1 - score]) score++;
    let s2 = 0;
    while (s2 < quote.suffix.length && after[s2] === quote.suffix[s2]) s2++;
    score += s2;
    if (!best || score > best.score) best = { at, score };
  }
  return best ? [best.at, best.at + quote.exact.length] : undefined;
}

/**
 * `map[i]` is the raw-file offset of character i of a block's rendered text,
 * or null when that character doesn't come straight from the markdown
 * (KaTeX output, link "↗" markers, characters behind escapes).
 */
export type CharMap = Array<number | null>;

export type DiffResult = { ok: true; ops: EditOp[] } | { ok: false; reason: string };

/**
 * Source text immediately around the edit (only characters that sit right
 * next to it in the file), for relocating the op if the file changes.
 */
function context(
  oldText: string,
  map: CharMap,
  a: number,
  b: number,
  [start, end]: [number, number],
): { before: string; after: string } {
  let i = a;
  while (i > 0 && a - i < CONTEXT && map[i - 1] === start - (a - i + 1)) i--;
  let j = b;
  while (j < oldText.length && j - b < CONTEXT && map[j] === end + (j - b)) j++;
  return { before: oldText.slice(i, a), after: oldText.slice(b, j) };
}

/** Raw-file offset for an edit at old-text position a..b, or undefined if unmapped. */
function sourceRange(map: CharMap, a: number, b: number): [number, number] | undefined {
  if (b > a) {
    for (let i = a; i < b; i++) {
      if (map[i] == null) return undefined;
      if (i > a && map[i] !== (map[i - 1] as number) + 1) return undefined;
    }
    return [map[a] as number, (map[b - 1] as number) + 1];
  }
  // Pure insertion: attach to the character before, else the one after.
  const prev = a > 0 ? map[a - 1] : null;
  if (prev != null) return [prev + 1, prev + 1];
  const next = map[a];
  if (next != null) return [next, next];
  return undefined;
}

/**
 * Turn an inline text edit into markdown edit ops. Only changes to text that
 * maps 1:1 onto the source can be expressed; anything else fails and the UI
 * offers "Edit source" instead.
 */
export function diffToOps(oldText: string, newText: string, map: CharMap): DiffResult {
  if (map.length !== oldText.length) return { ok: false, reason: "Character map is out of date." };
  const dmp = new DiffMatchPatch();
  const diffs = dmp.diff_main(oldText, newText);
  dmp.diff_cleanupSemantic(diffs);

  // Merge each run of deletes/inserts into one replacement at an old-text range.
  const edits: Array<{ a: number; b: number; replacement: string }> = [];
  let pos = 0;
  for (const [kind, chunk] of diffs) {
    if (kind === DiffMatchPatch.DIFF_EQUAL) {
      pos += chunk.length;
      continue;
    }
    const last = edits[edits.length - 1];
    const open = last && last.b === pos;
    if (kind === DiffMatchPatch.DIFF_DELETE) {
      if (open) last.b += chunk.length;
      else edits.push({ a: pos, b: pos + chunk.length, replacement: "" });
      pos += chunk.length;
    } else {
      if (open) last.replacement += chunk;
      else edits.push({ a: pos, b: pos, replacement: chunk });
    }
  }
  if (edits.length === 0) return { ok: false, reason: "Nothing changed." };

  const ops: EditOp[] = [];
  for (const e of edits) {
    const range = sourceRange(map, e.a, e.b);
    if (!range) {
      return { ok: false, reason: "Part of this edit touches formatting or generated text. Use “Edit source” instead." };
    }
    ops.push({
      start: range[0],
      end: range[1],
      original: oldText.slice(e.a, e.b),
      replacement: e.replacement,
      ...context(oldText, map, e.a, e.b, range),
    });
  }
  return { ok: true, ops };
}
