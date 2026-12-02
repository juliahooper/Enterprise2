/** Fit-check scoring: each answer is worth 0–2 points; the score is a percentage of the maximum. */

export interface FitQuestion {
  q: string;
  options: Array<{ label: string; points: number }>;
}

export interface FitResult {
  min: number;
  title: string;
  text: string;
}

/** Maximum points available: the best option of every question. */
export function maxPoints(questions: FitQuestion[]): number {
  return questions.reduce((sum, q) => sum + Math.max(0, ...q.options.map((o) => o.points)), 0);
}

/**
 * Score from 0 to 100. `answers[i]` is the chosen option index for question i.
 * With the standard six questions this is points ÷ 12 × 100, rounded.
 */
export function scoreFit(questions: FitQuestion[], answers: Array<number | undefined>): number {
  const max = maxPoints(questions);
  if (max === 0) return 0;
  const points = questions.reduce((sum, q, i) => {
    const a = answers[i];
    return sum + (a === undefined ? 0 : (q.options[a]?.points ?? 0));
  }, 0);
  return Math.round((points / max) * 100);
}

/** The result with the highest `min` that the score reaches (falls back to the lowest band). */
export function pickResult<T extends FitResult>(results: T[], score: number): T | undefined {
  const sorted = [...results].sort((a, b) => b.min - a.min);
  return sorted.find((r) => score >= r.min) ?? sorted[sorted.length - 1];
}
