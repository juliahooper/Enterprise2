import type { Card, Choice, Condition, DecisionGame, Ending, Next, Outcome, Scene } from "./schema";

/**
 * Pure game engine: every function takes a state and returns a new one, so
 * the UI is a thin renderer and the rules are unit-tested.
 */

export interface Feedback {
  /** What the player chose. */
  title: string;
  lines: string[];
  say?: string;
  deltas: Record<string, number>;
}

export interface HistoryEntry {
  scene: string;
  choice: string;
  label: string;
}

export interface GameState {
  /** Current scene, or null once an ending is reached. */
  scene: string | null;
  meters: Record<string, number>;
  flags: string[];
  cards: Card[];
  history: HistoryEntry[];
  /** Choices already taken in the current pick-N scene. */
  picked: string[];
  ending: string | null;
  last: Feedback | null;
}

export interface OutcomeResult {
  title: string;
  passed: boolean;
  text: string;
}

export interface Grade {
  skill: string;
  grade: string;
  text: string;
}

/* ---------------- Conditions ---------------- */

export function check(cond: Condition | undefined, state: GameState): boolean {
  if (!cond) return true;
  if ("flag" in cond) return state.flags.includes(cond.flag);
  if ("notFlag" in cond) return !state.flags.includes(cond.notFlag);
  if ("chose" in cond) return state.history.some((h) => h.choice === cond.chose);
  if ("all" in cond) return cond.all.every((c) => check(c, state));
  if ("any" in cond) return cond.any.some((c) => check(c, state));
  if ("not" in cond) return !check(cond.not, state);
  const v = state.meters[cond.meter] ?? 0;
  return (
    (cond.gte === undefined || v >= cond.gte) &&
    (cond.lte === undefined || v <= cond.lte) &&
    (cond.gt === undefined || v > cond.gt) &&
    (cond.lt === undefined || v < cond.lt)
  );
}

/* ---------------- Helpers ---------------- */

export function getScene(game: DecisionGame, id: string): Scene {
  const s = game.scenes.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown scene ${id}`);
  return s;
}

function resolveNext(n: Next | undefined, state: GameState): string {
  if (n === undefined) return "end";
  if (typeof n === "string") return n;
  return n.find((x) => check(x.when, state))?.to ?? "end";
}

function clamp(game: DecisionGame, id: string, value: number): number {
  const m = game.meters.find((x) => x.id === id);
  if (!m) return value;
  return Math.min(m.max ?? Infinity, Math.max(m.min ?? -Infinity, value));
}

/** Apply one outcome (effects, flags, cards) and collect what it says. */
function applyOutcome(game: DecisionGame, state: GameState, o: Outcome, fb: Feedback): GameState {
  const meters = { ...state.meters };
  for (const [id, delta] of Object.entries(o.effects)) {
    const before = meters[id] ?? 0;
    meters[id] = clamp(game, id, before + delta);
    fb.deltas[id] = (fb.deltas[id] ?? 0) + (meters[id] - before);
  }
  const flags = state.flags.filter((f) => !o.unset.includes(f));
  for (const f of o.set) if (!flags.includes(f)) flags.push(f);
  const cards = [...state.cards];
  for (const c of o.cards) if (!cards.some((x) => x.id === c.id)) cards.push(c);
  if (o.say) fb.say = o.say;
  if (o.feedback) fb.lines.push(o.feedback);
  return { ...state, meters, flags, cards };
}

function applyChoice(game: DecisionGame, state: GameState, c: Choice, fb: Feedback): GameState {
  let s = applyOutcome(game, state, c, fb);
  s = { ...s, history: [...s.history, { scene: state.scene ?? "", choice: c.id, label: c.label }] };
  for (const extra of c.also) if (check(extra.when, s)) s = applyOutcome(game, s, extra, fb);
  return s;
}

export function evaluateEnding(game: DecisionGame, state: GameState): Ending {
  return game.endings.find((e) => check(e.when, state)) ?? (game.endings[game.endings.length - 1] as Ending);
}

/** The ending a meter threshold forces right now, if any. */
function thresholdEnding(game: DecisionGame, state: GameState): string | null {
  for (const m of game.meters) {
    if (m.failBelow !== undefined && (state.meters[m.id] ?? 0) < m.failBelow) {
      return m.failEnding ?? evaluateEnding(game, state).id;
    }
  }
  for (const m of game.meters) {
    if (m.endAtOrBelow !== undefined && (state.meters[m.id] ?? 0) <= m.endAtOrBelow) {
      return evaluateEnding(game, state).id;
    }
  }
  return null;
}

/**
 * Move to `target`, unless a meter threshold ends the game first.
 * Scenes with an unmet `when` are skipped.
 */
function goTo(game: DecisionGame, state: GameState, target: string): GameState {
  const forced = thresholdEnding(game, state);
  if (forced) return { ...state, scene: null, picked: [], ending: forced };
  let to = target;
  const seen = new Set<string>();
  while (to !== "end") {
    if (seen.has(to)) break;
    seen.add(to);
    const s = getScene(game, to);
    if (check(s.when, state)) return { ...state, scene: to, picked: [] };
    to = resolveNext(s.next, state);
  }
  return { ...state, scene: null, picked: [], ending: evaluateEnding(game, state).id };
}

/* ---------------- Public API ---------------- */

export function newGame(game: DecisionGame): GameState {
  const state: GameState = {
    scene: null,
    meters: Object.fromEntries(game.meters.map((m) => [m.id, m.start])),
    flags: [],
    cards: [],
    history: [],
    picked: [],
    ending: null,
    last: null,
  };
  return goTo(game, state, game.start);
}

export function currentScene(game: DecisionGame, state: GameState): Scene | null {
  return state.scene ? getScene(game, state.scene) : null;
}

/** Choices the player can take right now (respecting `requires` and already-picked). */
export function availableChoices(game: DecisionGame, state: GameState): Choice[] {
  const s = currentScene(game, state);
  if (!s || (s.kind !== "choice" && s.kind !== "multi")) return [];
  return s.choices.filter((c) => check(c.requires, state) && !state.picked.includes(c.id));
}

export function choose(game: DecisionGame, state: GameState, choiceId: string): GameState {
  const s = currentScene(game, state);
  if (!s || s.kind !== "choice") throw new Error("Not a choice scene");
  const c = availableChoices(game, state).find((x) => x.id === choiceId);
  if (!c) throw new Error(`Choice ${choiceId} isn't available`);
  const fb: Feedback = { title: c.label, lines: [], deltas: {} };
  let next = applyChoice(game, state, c, fb);
  next = { ...next, last: fb };

  const picked = [...state.picked, c.id];
  const remaining = s.choices.filter((x) => check(x.requires, next) && !picked.includes(x.id));
  if (picked.length < s.pick && remaining.length > 0) {
    const forced = thresholdEnding(game, next);
    return forced ? { ...next, scene: null, picked: [], ending: forced } : { ...next, picked };
  }
  return goTo(game, next, resolveNext(s.pick === 1 && c.next ? c.next : s.next, next));
}

export function skip(game: DecisionGame, state: GameState): GameState {
  const s = currentScene(game, state);
  if (!s || s.kind !== "choice" || !s.skip) throw new Error("Nothing to skip");
  const fb: Feedback = { title: s.skip.label, lines: [], deltas: {} };
  const next = { ...applyOutcome(game, state, s.skip, fb), last: fb };
  return goTo(game, next, resolveNext(s.skip.next ?? s.next, next));
}

/** Tick-all-that-apply: per-option right/wrong feedback when options say what they `should` be. */
export function submitMulti(game: DecisionGame, state: GameState, ids: string[]): GameState {
  const s = currentScene(game, state);
  if (!s || s.kind !== "multi") throw new Error("Not a multi-select scene");
  const fb: Feedback = { title: "Your selection", lines: [], deltas: {} };
  let next = state;
  let correct = 0;
  for (const c of s.choices.filter((x) => check(x.requires, state))) {
    const ticked = ids.includes(c.id);
    if (ticked) next = applyChoice(game, next, { ...c, feedback: undefined }, fb);
    if (c.should === undefined) {
      if (ticked && c.feedback) fb.lines.push(`${c.label}: ${c.feedback}`);
      continue;
    }
    const should = typeof c.should === "boolean" ? c.should : check(c.should, state);
    const right = ticked === should;
    if (right) correct++;
    const verdict = right ? (ticked ? "Right to include" : "Right to leave out") : ticked ? "Shouldn't be included" : "Missed";
    fb.lines.push(`${verdict}: ${c.label}.${c.feedback ? ` ${c.feedback}` : ""}`);
  }
  if (s.scoreMeter) {
    const before = next.meters[s.scoreMeter] ?? 0;
    next = { ...next, meters: { ...next.meters, [s.scoreMeter]: clamp(game, s.scoreMeter, before + correct) } };
    fb.deltas[s.scoreMeter] = (fb.deltas[s.scoreMeter] ?? 0) + correct;
  }
  next = { ...next, last: fb };
  return goTo(game, next, resolveNext(s.next, next));
}

export function submitNumber(game: DecisionGame, state: GameState, value: number): GameState {
  const s = currentScene(game, state);
  if (!s || s.kind !== "number") throw new Error("Not a number scene");
  const fb: Feedback = { title: `${s.label}: ${s.prefix ?? ""}${value.toLocaleString("en-IE")}${s.suffix ?? ""}`, lines: [], deltas: {} };
  let next: GameState = { ...state, meters: { ...state.meters, [s.meter]: value } };
  for (const extra of s.also) if (check(extra.when, next)) next = applyOutcome(game, next, extra, fb);
  next = { ...next, last: fb };
  return goTo(game, next, resolveNext(s.next, next));
}

/** Pick evidence cards from the notebook (e.g. for a pitch). Sets `pitched:<cardId>` flags. */
export function pickCards(game: DecisionGame, state: GameState, cardIds: string[]): GameState {
  const s = currentScene(game, state);
  if (!s || s.kind !== "cards") throw new Error("Not a card scene");
  const chosen = state.cards.filter((c) => cardIds.includes(c.id));
  if (chosen.length !== Math.min(s.pick, state.cards.length)) throw new Error(`Pick ${s.pick} cards`);
  const fb: Feedback = { title: `Evidence: ${chosen.map((c) => c.text).join("; ") || "none"}`, lines: [], deltas: {} };
  const flags = [...state.flags, ...chosen.map((c) => `pitched:${c.id}`)];
  if (s.weakFlag && chosen.some((c) => c.weak)) flags.push(s.weakFlag);
  let next: GameState = { ...state, flags };
  for (const extra of s.also) if (check(extra.when, next)) next = applyOutcome(game, next, extra, fb);
  next = { ...next, last: fb };
  return goTo(game, next, resolveNext(s.next, next));
}

export function evaluateOutcomes(game: DecisionGame, state: GameState): OutcomeResult[] {
  const s = currentScene(game, state);
  if (!s || s.kind !== "outcomes") return [];
  return s.items.map((i) => {
    const passed = check(i.when, state);
    return { title: i.title, passed, text: passed ? i.pass : i.fail };
  });
}

/** Continue past an outcomes scene (scores it first). */
export function advance(game: DecisionGame, state: GameState): GameState {
  const s = currentScene(game, state);
  if (!s || s.kind !== "outcomes") throw new Error("Nothing to continue");
  let next: GameState = { ...state, last: null };
  if (s.scoreMeter) {
    const passed = evaluateOutcomes(game, state).filter((r) => r.passed).length;
    next = { ...next, meters: { ...next.meters, [s.scoreMeter]: clamp(game, s.scoreMeter, (next.meters[s.scoreMeter] ?? 0) + passed) } };
  }
  return goTo(game, next, resolveNext(s.next, next));
}

export function scorecard(game: DecisionGame, state: GameState): Grade[] {
  return game.scorecard.map((s) => {
    const g = s.grades.find((x) => check(x.when, state)) ?? s.grades[s.grades.length - 1];
    return { skill: s.skill, grade: g?.grade ?? "", text: g?.text ?? "" };
  });
}

/** "−1 day, +10 Evidence" */
export function describeDeltas(game: DecisionGame, deltas: Record<string, number>): string {
  return Object.entries(deltas)
    .filter(([, d]) => d !== 0)
    .flatMap(([id, d]) => {
      const m = game.meters.find((x) => x.id === id);
      if (!m || m.hidden) return [];
      const sign = d > 0 ? "+" : "−";
      const n = Math.abs(d).toLocaleString("en-IE");
      if (m.unit) return [`${sign}${n} ${m.unit}${Math.abs(d) === 1 ? "" : "s"}`];
      return [`${sign}${m.prefix ?? ""}${n}${m.suffix ?? ""} ${m.label}`];
    })
    .join(", ");
}
