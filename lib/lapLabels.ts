/** Short labels for the topic page's lap bar, built from the article's h2 headings. */

const RULES: Array<[RegExp, string]> = [
  [/^intro(duction)?\b/i, "Intro"],
  [/^key concepts?\b/i, "Key concepts"],
  [/^case stud(y|ies)\b/i, "Case study"],
  [/^exercises?\b/i, "Exercise"],
  [/^(try it|interactive element|play it|mini-?game)\b/i, "Mini-game"],
  [/^(additional resources|go deeper|further reading|resources)\b/i, "Resources"],
  [/^references?\b|^sources?\b/i, "Sources"],
];

export const MAX_LAP_LABEL = 16;

export function shortenLabel(text: string, max = MAX_LAP_LABEL): string {
  const clean = text.replace(/\s+/g, " ").trim();
  for (const [re, label] of RULES) if (re.test(clean)) return label;
  // "Declaration of Generative AI and..." -> keep the start, cut at a word boundary
  const head = clean.split(/[:(–—]/)[0]?.trim() || clean;
  if (head.length <= max) return head;
  const cut = head.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

export interface LapItem {
  id: string;
  label: string;
  full: string;
}

export function lapItems(toc: Array<{ depth: number; id: string; text: string }>): LapItem[] {
  return toc.filter((t) => t.depth === 2).map((t) => ({ id: t.id, label: shortenLabel(t.text), full: t.text }));
}
