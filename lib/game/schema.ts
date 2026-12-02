import { z } from "zod";

/**
 * Data format for the decision games. Each game is a YAML file in the
 * writer's own folder (content/<path>/<topic>/interactive/<id>.yaml), so
 * writers own the wording and can tune numbers without touching code.
 * Based on the scene format in startup/commercialisation/slotbook-simulator-design.md.
 */

export type Condition =
  | { flag: string }
  | { notFlag: string }
  | { chose: string }
  | { meter: string; gte?: number; lte?: number; gt?: number; lt?: number }
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition };

export const condition: z.ZodType<Condition> = z.lazy(() =>
  z.union([
    z.object({ flag: z.string() }).strict(),
    z.object({ notFlag: z.string() }).strict(),
    z.object({ chose: z.string() }).strict(),
    z
      .object({
        meter: z.string(),
        gte: z.number().optional(),
        lte: z.number().optional(),
        gt: z.number().optional(),
        lt: z.number().optional(),
      })
      .strict(),
    z.object({ all: z.array(condition) }).strict(),
    z.object({ any: z.array(condition) }).strict(),
    z.object({ not: condition }).strict(),
  ]),
);

const text = z.union([z.string(), z.array(z.string())]).transform((t) => (Array.isArray(t) ? t : [t]));

export const card = z.object({
  id: z.string(),
  text: z.string(),
  /** Weak evidence (compliments, hypotheticals): shown dashed, and can be called out later. */
  weak: z.boolean().default(false),
});

/** What happens when something is chosen. */
const outcome = z.object({
  effects: z.record(z.string(), z.number()).default({}),
  set: z.array(z.string()).default([]),
  unset: z.array(z.string()).default([]),
  cards: z.array(card).default([]),
  /** A character's reply, shown as a quote (e.g. the interviewee's answer). */
  say: z.string().optional(),
  feedback: z.string().optional(),
});

const conditional = outcome.extend({ when: condition });

const next = z.union([z.string(), z.array(z.object({ when: condition.optional(), to: z.string() }))]);

export const choice = outcome.extend({
  id: z.string(),
  label: z.string(),
  /** Only offered when this holds. */
  requires: condition.optional(),
  /** Extra outcomes that apply only when their condition holds. */
  also: z.array(conditional).default([]),
  /** Multi-select scenes: whether this option *should* be ticked (drives right/wrong feedback). */
  should: z.union([z.boolean(), condition]).optional(),
  next: next.optional(),
});

const sceneBase = z.object({
  id: z.string(),
  stage: z.string().optional(),
  title: z.string(),
  body: text.default([]),
  /** Speech shown as a quote, e.g. the support ticket. */
  quote: z.object({ who: z.string(), text: z.string() }).optional(),
  /** A code snippet or screen mock-up, shown in monospace. */
  code: z.string().optional(),
  next: next.optional(),
  /** Only show this scene when the condition holds; otherwise go straight to `next`. */
  when: condition.optional(),
});

export const choiceScene = sceneBase.extend({
  kind: z.literal("choice").default("choice"),
  choices: z.array(choice).min(1),
  /** "Pick 3 of 6": stay on the scene until this many choices are made. */
  pick: z.number().int().positive().default(1),
  /** Offer a way out of a pick-N scene. */
  skip: outcome.extend({ label: z.string(), next: next.optional() }).optional(),
});

export const multiScene = sceneBase.extend({
  kind: z.literal("multi"),
  choices: z.array(choice).min(2),
  submitLabel: z.string().default("Submit"),
  /** Meter that gets +1 per correctly ticked/unticked option. */
  scoreMeter: z.string().optional(),
});

export const outcomesScene = sceneBase.extend({
  kind: z.literal("outcomes"),
  items: z.array(z.object({ title: z.string(), when: condition, pass: z.string(), fail: z.string() })).min(1),
  passLabel: z.string().default("Pass"),
  failLabel: z.string().default("Fail"),
  /** Meter that gets +1 per passed item. */
  scoreMeter: z.string().optional(),
  continueLabel: z.string().default("Continue"),
});

export const numberScene = sceneBase.extend({
  kind: z.literal("number"),
  /** Hidden meter the answer is stored in. */
  meter: z.string(),
  label: z.string(),
  prefix: z.string().optional(),
  suffix: z.string().optional(),
  min: z.number().default(0),
  max: z.number().optional(),
  step: z.number().default(1),
  also: z.array(conditional).default([]),
});

export const cardsScene = sceneBase.extend({
  kind: z.literal("cards"),
  /** How many notebook cards to pick (e.g. the evidence for a pitch). */
  pick: z.number().int().positive(),
  /** Flag set when any picked card is weak. */
  weakFlag: z.string().optional(),
  also: z.array(conditional).default([]),
});

export const scene = z.discriminatedUnion("kind", [
  choiceScene,
  multiScene,
  outcomesScene,
  numberScene,
  cardsScene,
]);

export const meter = z.object({
  id: z.string(),
  label: z.string(),
  start: z.number(),
  min: z.number().optional(),
  max: z.number().optional(),
  hidden: z.boolean().default(false),
  prefix: z.string().optional(),
  suffix: z.string().optional(),
  /** The game ends (endings are evaluated) when this meter drops to this value or below. */
  endAtOrBelow: z.number().optional(),
  /** Below this, the game ends at `failEnding`. */
  failBelow: z.number().optional(),
  failEnding: z.string().optional(),
  /** Unit for change messages, e.g. "day" → "−1 day", "+2 days". */
  unit: z.string().optional(),
});

export const ending = z.object({
  id: z.string(),
  title: z.string(),
  when: condition.optional(),
  text: text,
});

export const score = z.object({
  skill: z.string(),
  grades: z.array(z.object({ grade: z.string(), when: condition.optional(), text: z.string() })).min(1),
});

/** A decision game (data-driven). */
export const decisionGame = z.object({
  id: z.string(),
  title: z.string(),
  intro: text,
  /** Set when Claude drafted the text and the section author hasn't reviewed it yet. Not shown on the site. */
  draft_by: z.string().optional(),
  startLabel: z.string().default("Start"),
  start: z.string(),
  meters: z.array(meter).default([]),
  scenes: z.array(scene).min(1),
  endings: z.array(ending).min(1),
  scorecard: z.array(score).default([]),
  closing: z.string().optional(),
});

/** A hand-built simulator (React component) registered by name. */
export const componentGame = z.object({
  id: z.string(),
  title: z.string(),
  component: z.string(),
  draft_by: z.string().optional(),
});

export const interactive = z.union([componentGame, decisionGame]);

export type Card = z.infer<typeof card>;
export type Choice = z.infer<typeof choice>;
export type Scene = z.infer<typeof scene>;
export type Meter = z.infer<typeof meter>;
export type Ending = z.infer<typeof ending>;
export type DecisionGame = z.infer<typeof decisionGame>;
export type ComponentGame = z.infer<typeof componentGame>;
export type Interactive = z.infer<typeof interactive>;
export type Next = z.infer<typeof next>;
export type Outcome = z.infer<typeof outcome>;

export function isComponentGame(g: Interactive): g is ComponentGame {
  return "component" in g;
}

/** Parse and validate a game; also checks every scene/ending reference resolves. */
export function parseInteractive(data: unknown): Interactive {
  const game = interactive.parse(data);
  if (isComponentGame(game)) return game;

  const sceneIds = new Set(game.scenes.map((s) => s.id));
  const endingIds = new Set(game.endings.map((e) => e.id));
  const meterIds = new Set(game.meters.map((m) => m.id));
  const problems: string[] = [];
  const checkNext = (n: Next | undefined, where: string) => {
    if (n === undefined) return;
    for (const to of typeof n === "string" ? [n] : n.map((x) => x.to)) {
      if (to !== "end" && !sceneIds.has(to)) problems.push(`${where}: unknown scene "${to}"`);
    }
  };
  if (!sceneIds.has(game.start)) problems.push(`start: unknown scene "${game.start}"`);
  if (sceneIds.size !== game.scenes.length) problems.push("duplicate scene ids");
  for (const s of game.scenes) {
    checkNext(s.next, `scene ${s.id}`);
    if (s.kind === "choice" || s.kind === "multi") {
      for (const c of s.choices) {
        checkNext(c.next, `choice ${s.id}/${c.id}`);
        for (const m of Object.keys(c.effects)) if (!meterIds.has(m)) problems.push(`choice ${c.id}: unknown meter "${m}"`);
      }
    }
    if (s.kind === "choice" && s.skip) checkNext(s.skip.next, `skip ${s.id}`);
    if ((s.kind === "number" || s.kind === "multi" || s.kind === "outcomes") && "meter" in s && s.meter && !meterIds.has(s.meter)) {
      problems.push(`scene ${s.id}: unknown meter "${s.meter}"`);
    }
  }
  for (const m of game.meters) {
    if (m.failEnding && !endingIds.has(m.failEnding)) problems.push(`meter ${m.id}: unknown ending "${m.failEnding}"`);
  }
  if (problems.length) throw new Error(`Game "${game.id}" has broken references:\n- ${problems.join("\n- ")}`);
  return game;
}
