import type { EditOp } from "./types";

export type ApplyResult = { ok: true; text: string } | { ok: false; reason: string };

function allIndexes(haystack: string, needle: string): number[] {
  const out: number[] = [];
  if (!needle) return out;
  for (let i = haystack.indexOf(needle); i !== -1; i = haystack.indexOf(needle, i + 1)) {
    out.push(i);
  }
  return out;
}

/** Same text with CRLF normalised, so a Windows checkout can't break relocation. */
function lf(text: string): string {
  return text.replace(/\r\n/g, "\n");
}

/**
 * Find where an op applies in `text`. Prefers the recorded offsets; if the
 * file has changed since, looks for the original text with its context and
 * picks the match closest to the old position. Returns the start index of
 * `original`, or -1.
 */
export function locateOp(text: string, op: EditOp): number {
  const fits =
    text.slice(op.start, op.end) === op.original &&
    text.slice(op.start - op.before.length, op.start) === op.before &&
    text.slice(op.end, op.end + op.after.length) === op.after;
  if (fits) return op.start;

  // Most specific first; `lead` is how far into the needle `original` starts.
  const candidates = [
    { needle: op.before + op.original + op.after, lead: op.before.length, bare: false },
    { needle: op.before + op.original, lead: op.before.length, bare: false },
    { needle: op.original + op.after, lead: 0, bare: false },
    { needle: op.original, lead: 0, bare: true },
  ];
  for (const { needle, lead, bare } of candidates) {
    if (!needle || (bare && !op.original)) continue;
    // Context alone (an insertion with no before/after) proves nothing.
    if (!bare && needle === op.original) continue;
    const starts = allIndexes(text, needle).map((h) => h + lead);
    if (starts.length === 0) continue;
    if (bare && starts.length > 1) {
      // Ambiguous bare match: only accept if exactly one is near the old position.
      const near = starts.filter((s) => Math.abs(s - op.start) < 200);
      if (near.length !== 1) continue;
      return near[0] as number;
    }
    return starts.reduce((best, s) => (Math.abs(s - op.start) < Math.abs(best - op.start) ? s : best));
  }
  return -1;
}

/**
 * Apply a suggestion's ops to a markdown file. All-or-nothing: if any op's
 * original text can't be found, nothing is applied and the caller marks the
 * suggestion as a conflict.
 */
export function applyOps(source: string, ops: EditOp[]): ApplyResult {
  const usesCrlf = source.includes("\r\n");
  let text = usesCrlf ? lf(source) : source;
  const normalised = usesCrlf
    ? ops.map((op) => ({
        ...op,
        original: lf(op.original),
        replacement: lf(op.replacement),
        before: lf(op.before),
        after: lf(op.after),
      }))
    : ops;

  const located = normalised.map((op) => ({ op, at: locateOp(text, op) }));
  const missing = located.find((l) => l.at === -1);
  if (missing) {
    return { ok: false, reason: `The text "${missing.op.original.slice(0, 60)}" has changed since this suggestion was made.` };
  }

  located.sort((a, b) => b.at - a.at);
  for (let i = 1; i < located.length; i++) {
    const later = located[i - 1] as (typeof located)[number];
    const earlier = located[i] as (typeof located)[number];
    if (earlier.at + earlier.op.original.length > later.at) {
      return { ok: false, reason: "Two parts of this suggestion overlap." };
    }
  }
  for (const { op, at } of located) {
    text = text.slice(0, at) + op.replacement + text.slice(at + op.original.length);
  }
  return { ok: true, text: usesCrlf ? text.replace(/\n/g, "\r\n") : text };
}
