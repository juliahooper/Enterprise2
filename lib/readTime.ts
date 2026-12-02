import { stripTags } from "./homeSections";

export const WORDS_PER_MINUTE = 200;

export function wordCount(html: string): number {
  const text = stripTags(html);
  return text ? text.split(" ").length : 0;
}

/** Minutes to read, words ÷ 200 rounded, at least 1. */
export function readMinutes(html: string): number {
  return Math.max(1, Math.round(wordCount(html) / WORDS_PER_MINUTE));
}
