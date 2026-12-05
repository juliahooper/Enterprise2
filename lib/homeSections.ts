/**
 * Splits a rendered path home page (home.md) into the parts the path page places separately.
 * Each part is found by its h2, under the page's own heading or the older brief name:
 *   "Before you read" or "Pre-reading Questions"   -> preReading
 *   "Real-world stories" or "Anecdotes"            -> anecdotes
 *   "Finish line" or "Reflection Questions"        -> reflection
 *   "Additional resources"                         -> resources
 * Any other h2 goes in `other` (shown under Additional resources with its own heading).
 * Works on the HTML from lib/markdown (h2s carry ids, comments are already stripped).
 */

export interface HtmlSection {
  id: string;
  title: string;
  html: string;
}

export interface HomeSections {
  /** Anything before the first h2. */
  intro: string;
  preReading?: HtmlSection;
  anecdotes?: HtmlSection;
  reflection?: HtmlSection;
  resources?: HtmlSection;
  other: HtmlSection[];
}

export function stripTags(html: string): string {
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

const H2 = /<h2(?:\s[^>]*)?>([\s\S]*?)<\/h2>/g;

export function splitHomeSections(html: string): HomeSections {
  const out: HomeSections = { intro: "", other: [] };
  const matches = [...html.matchAll(H2)];
  out.intro = (matches[0] ? html.slice(0, matches[0].index) : html).trim();
  matches.forEach((m, i) => {
    const start = (m.index ?? 0) + m[0].length;
    const end = matches[i + 1]?.index ?? html.length;
    const id = m[0].match(/\sid="([^"]*)"/)?.[1] ?? "";
    const title = stripTags(m[1] ?? "");
    const section: HtmlSection = { id, title, html: html.slice(start, end).trim() };
    if (/pre-?reading|before you read/i.test(title) && !out.preReading) out.preReading = section;
    else if (/anecdote|stories/i.test(title) && !out.anecdotes) out.anecdotes = section;
    else if (/reflection|finish line/i.test(title) && !out.reflection) out.reflection = section;
    else if (/additional resources/i.test(title) && !out.resources) out.resources = section;
    else out.other.push(section);
  });
  return out;
}

/**
 * Finds the first top-level <ol>/<ul> in a section and returns its items (inner HTML),
 * plus whatever HTML sits before and after the list.
 */
export function parseQuestions(html: string): { before: string; items: string[]; after: string } {
  const open = html.match(/<(ol|ul)(?:\s[^>]*)?>/);
  if (!open || open.index === undefined) return { before: html.trim(), items: [], after: "" };
  const tag = open[1] as string;
  const tokens = /<(\/?)(ol|ul|li)(?:\s[^>]*)?>/g;
  tokens.lastIndex = open.index + open[0].length;
  const items: string[] = [];
  let listDepth = 1;
  let liStart = -1;
  let liDepth = 0;
  let end = html.length;
  for (let t = tokens.exec(html); t; t = tokens.exec(html)) {
    const closing = t[1] === "/";
    const name = t[2];
    if (name === "li") {
      if (!closing && listDepth === 1 && liDepth === 0) {
        liStart = t.index + t[0].length;
        liDepth = 1;
      } else if (closing && listDepth === 1 && liDepth === 1) {
        items.push(html.slice(liStart, t.index).trim());
        liDepth = 0;
      }
      continue;
    }
    listDepth += closing ? -1 : 1;
    if (listDepth === 0 && name === tag) {
      end = t.index + t[0].length;
      break;
    }
  }
  return { before: html.slice(0, open.index).trim(), items, after: html.slice(end).trim() };
}

export interface Anecdote {
  title: string;
  bodyHtml: string;
}

/**
 * Anecdotes are paragraphs that open with a bold lead-in:
 * "**The co-founder who got diluted (Facebook, 2005).** Eduardo Saverin…".
 * The bold text becomes the card title; the rest (and any following
 * paragraphs without a lead-in) becomes the body.
 */
export function parseAnecdotes(html: string): Anecdote[] {
  const out: Anecdote[] = [];
  const blocks = html.match(/<p>[\s\S]*?<\/p>/g) ?? [];
  for (const block of blocks) {
    const inner = block.slice(3, -4).trim();
    const lead = inner.match(/^<strong>([\s\S]*?)<\/strong>/);
    if (lead) {
      const title = stripTags(lead[1] ?? "").replace(/[.:]\s*$/, "");
      const rest = inner.slice(lead[0].length).trim();
      out.push({ title, bodyHtml: rest ? `<p>${rest}</p>` : "" });
    } else if (out.length > 0) {
      const last = out[out.length - 1] as Anecdote;
      last.bodyHtml += block;
    }
  }
  return out;
}

/** True when a section has nothing a reader would see. */
export function isBlank(html: string | undefined): boolean {
  return !html || stripTags(html) === "";
}
