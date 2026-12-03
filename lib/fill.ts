/**
 * Fills {name} slots in a line of site text: fill("Topic {n}", { n: 2 }) -> "Topic 2".
 * A slot with no value is left as it is, so a typo shows up on the page instead of vanishing.
 */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) =>
    Object.hasOwn(values, name) ? String(values[name]) : slot,
  );
}

/** "Becoming a founder" -> "becoming a founder", for use mid-sentence. */
export function midSentence(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}
