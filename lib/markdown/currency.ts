/**
 * Writers use `$` both for money ("$20M exceeds the $10M cap") and for inline
 * LaTeX ("$\frac{a}{b}$"), sometimes in the same paragraph. A math parser
 * pairs every two `$` signs, which turns currency into garbled maths.
 *
 * Rather than editing anyone's text, we mask currency dollars before parsing:
 * a `$...$` pair only counts as maths when its contents look like LaTeX.
 * Every other `$` is swapped for a single placeholder character (same
 * length, so source offsets are unchanged) and restored after parsing.
 */

export const CURRENCY_PLACEHOLDER = "";
/**
 * `\$` inside inline maths (e.g. `$\frac{\$1M}{\$10M}$`): the math parser has
 * no escapes, so the inner `$` would close the span early. The `$` is hidden
 * here and put back before KaTeX sees it, leaving `\$` (a literal dollar).
 */
export const MATH_DOLLAR_PLACEHOLDER = "";

const LATEX_MARKERS = /\\[a-zA-Z]|[\^_{}]/;

/** Ranges of the source that are code (fenced blocks and inline spans). */
function codeRanges(src: string): Array<[number, number]> {
  const ranges: Array<[number, number]> = [];
  const fence = /^( {0,3})(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^\1\2[^\n]*$|(?![\s\S]))/gm;
  for (const m of src.matchAll(fence)) {
    ranges.push([m.index, m.index + m[0].length]);
  }
  const inline = /(`+)(?!`)[\s\S]*?[^`]\1(?!`)/g;
  for (const m of src.matchAll(inline)) {
    const start = m.index;
    if (!ranges.some(([a, b]) => start >= a && start < b)) {
      ranges.push([start, start + m[0].length]);
    }
  }
  return ranges;
}

function isEscaped(src: string, i: number): boolean {
  let backslashes = 0;
  for (let j = i - 1; j >= 0 && src[j] === "\\"; j--) backslashes++;
  return backslashes % 2 === 1;
}

/** Index of the next unescaped single `$` in the same paragraph, or -1. */
function nextDollar(src: string, from: number, inCode: (i: number) => boolean): number {
  for (let i = from; i < src.length; i++) {
    if (src[i] === "\n" && /^\n[ \t]*\n/.test(src.slice(i))) return -1; // blank line ends the paragraph
    if (src[i] === "$" && !isEscaped(src, i) && !inCode(i)) return i;
  }
  return -1;
}

export function maskCurrency(src: string): string {
  const ranges = codeRanges(src);
  const inCode = (i: number) => ranges.some(([a, b]) => i >= a && i < b);
  const out = src.split("");

  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (ch !== "$" || isEscaped(src, i) || inCode(i)) {
      i++;
      continue;
    }
    // `$$` display maths: leave the whole block for the math parser.
    if (src[i + 1] === "$") {
      const close = src.indexOf("$$", i + 2);
      i = close === -1 ? i + 2 : close + 2;
      continue;
    }
    const close = nextDollar(src, i + 1, inCode);
    if (close !== -1) {
      const inner = src.slice(i + 1, close);
      const looksLikeMath =
        LATEX_MARKERS.test(inner) && !/^\s/.test(inner) && !/\s$/.test(inner);
      if (looksLikeMath) {
        for (let j = i + 1; j < close; j++) {
          if (src[j] === "$") out[j] = MATH_DOLLAR_PLACEHOLDER;
        }
        i = close + 1;
        continue;
      }
    }
    out[i] = CURRENCY_PLACEHOLDER;
    i++;
  }
  return out.join("");
}

const PLACEHOLDERS = new RegExp(`[${CURRENCY_PLACEHOLDER}${MATH_DOLLAR_PLACEHOLDER}]`, "g");

export function restoreCurrency(text: string): string {
  return text.replace(PLACEHOLDERS, "$");
}
