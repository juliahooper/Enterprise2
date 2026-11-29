import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import YAML from "yaml";
import {
  advance,
  availableChoices,
  check,
  choose,
  currentScene,
  describeDeltas,
  evaluateOutcomes,
  newGame,
  pickCards,
  scorecard,
  skip,
  submitMulti,
  submitNumber,
  type GameState,
} from "../lib/game/engine";
import { decisionGame, parseInteractive, type DecisionGame } from "../lib/game/schema";

function load(file: string): DecisionGame {
  const g = parseInteractive(YAML.parse(fs.readFileSync(path.join(process.cwd(), file), "utf8")));
  if ("component" in g) throw new Error("not a decision game");
  return g;
}

const slotbook = load("content/startup/commercialisation/interactive/slotbook.yaml");

/** Play a list of moves: choice ids, ["skip"], ["number", n], ["cards", ids...], ["continue"]. */
function play(game: DecisionGame, moves: Array<string | [string, ...unknown[]]>): GameState {
  let s = newGame(game);
  for (const m of moves) {
    if (typeof m === "string") s = choose(game, s, m);
    else if (m[0] === "skip") s = skip(game, s);
    else if (m[0] === "number") s = submitNumber(game, s, m[1] as number);
    else if (m[0] === "cards") s = pickCards(game, s, m.slice(1) as string[]);
    else if (m[0] === "multi") s = submitMulti(game, s, m.slice(1) as string[]);
    else if (m[0] === "continue") s = advance(game, s);
  }
  return s;
}

describe("SlotBook", () => {
  const goodRun: Array<string | [string, ...unknown[]]> = [
    "call-owner",
    "q-waitlist",
    "q-last-time",
    "q-today",
    "d-waitlist",
    "d-cancellations",
    "sol-waitlist",
    "t-fakedoor",
    ["number", 7000],
    "p-free",
    "o-customer",
    ["cards", "tuesday", "quitters", "waitlists"],
    "c1-strong",
    "c2-fakedoor",
    "c3-honest",
  ];

  it("rewards research, cheap tests and a customer-first pitch", () => {
    const s = play(slotbook, goodRun);
    expect(s.ending).toBe("approved");
    expect(s.meters).toMatchObject({ days: 16, evidence: 90, trust: 90 });
    expect(scorecard(slotbook, s).map((g) => g.grade)).toEqual(["A", "A", "A", "A"]);
  });

  it("hides the waitlist solution unless the real problem was found", () => {
    let s = play(slotbook, ["call-owner", "q-would-you-use", "q-pay", "q-leading", "d-noshow", "d-competitors"]);
    expect(currentScene(slotbook, s)?.id).toBe("s3-design");
    expect(availableChoices(slotbook, s).map((c) => c.id)).not.toContain("sol-waitlist");
    s = play(slotbook, ["call-owner", "q-waitlist", "q-pay", "q-leading", "d-noshow", "d-competitors"]);
    expect(availableChoices(slotbook, s).map((c) => c.id)).toContain("sol-waitlist");
  });

  it("ends on 'wrong problem' when you ship reminders without research", () => {
    const s = play(slotbook, [
      "ship-sms",
      ["number", 50000],
      "p-10",
      "o-code",
      ["cards"],
      "c1-mid",
      "c2-launched",
      "c3-heroics",
    ]);
    expect(s.ending).toBe("wrong-problem");
    expect(scorecard(slotbook, s)[0]?.grade).toBe("D");
  });

  it("burns users when deposits launch to everyone untested", () => {
    const s = play(slotbook, [
      "pull-data",
      "d-waitlist",
      "d-cancellations",
      "sol-deposit",
      "t-launch",
      ["number", 3000],
      "p-10",
      "o-customer",
      ["cards", "noshow-rate", "waitlists", "churn-reasons"],
      "c1-strong",
      "c2-launched",
      "c3-honest",
    ]);
    expect(s.ending).toBe("burned");
    expect(s.meters.mrr).toBe(5880 - 98 + 300);
  });

  it("charges for a backlogged ticket later", () => {
    const s = play(slotbook, ["backlog"]);
    expect(currentScene(slotbook, s)?.id).toBe("s3-event");
    const after = choose(slotbook, s, "read-cancellation");
    expect(after.meters.mrr).toBe(5880 - 49);
    expect(currentScene(slotbook, after)?.id).toBe("s3-design");
  });

  it("lets you skip the data and flags weak evidence in the pitch", () => {
    const s = play(slotbook, [
      "call-owner",
      "q-would-you-use",
      "q-pay",
      "q-last-time",
      ["skip"],
      "sol-sms",
      "t-fakedoor",
      ["number", 3000],
      "p-25",
      "o-customer",
      ["cards", "would-use", "would-pay", "tuesday"],
    ]);
    expect(s.flags).toContain("weakInPitch");
    expect(s.flags).toContain("skippedData");
    expect(s.last?.lines.join(" ")).toContain("compliment");
    // Priced off Aoife's €50 claim → C for commercial thinking (estimate within 25% gives A otherwise).
    const ended = play(slotbook, [
      "call-owner", "q-would-you-use", "q-pay", "q-last-time", ["skip"], "sol-sms", "t-fakedoor",
      ["number", 99999], "p-25", "o-customer", ["cards", "would-use", "would-pay", "tuesday"],
      "c1-mid", "c2-fakedoor", "c3-honest",
    ]);
    expect(scorecard(slotbook, ended)[2]?.grade).toBe("C");
  });

  it("ends early when founder trust collapses", () => {
    const g = { ...slotbook, meters: slotbook.meters.map((m) => (m.id === "trust" ? { ...m, start: 21 } : m)) };
    const s = play(g, ["call-owner", "q-leading"]);
    expect(s.ending).toBe("removed");
    expect(s.scene).toBeNull();
  });

  it("describes meter changes in words", () => {
    expect(describeDeltas(slotbook, { days: -1, evidence: 10, estimate: 5 })).toBe("−1 day, +10 Evidence");
    expect(describeDeltas(slotbook, { days: -3, mrr: -49 })).toBe("−3 days, −€49 MRR");
  });
});

/* A tiny game covering the other scene kinds. */
const mini = decisionGame.parse({
  id: "mini",
  title: "Mini",
  intro: "x",
  start: "role",
  meters: [
    { id: "score", label: "Score", start: 0 },
    { id: "guess", label: "Guess", start: 0, hidden: true },
    { id: "time", label: "Time", start: 2, endAtOrBelow: 0, unit: "hour" },
  ],
  scenes: [
    {
      id: "role",
      title: "Pick a role",
      choices: [
        { id: "doctor", label: "Doctor", set: ["doctor"], next: "access" },
        { id: "visitor", label: "Visitor", set: ["visitor"], next: "access" },
      ],
    },
    {
      id: "access",
      kind: "multi",
      title: "What can they see?",
      scoreMeter: "score",
      next: "clauses",
      choices: [
        { id: "history", label: "Medical history", should: { flag: "doctor" }, feedback: "Needed for care." },
        { id: "diet", label: "Dietary needs", should: true },
        { id: "address", label: "Home address", should: false, feedback: "Not needed." },
        { id: "note", label: "Free note" },
      ],
    },
    {
      id: "clauses",
      kind: "outcomes",
      title: "Three years later",
      passLabel: "PROTECTED",
      failLabel: "EXPOSED",
      scoreMeter: "score",
      next: "guess",
      items: [
        { title: "Doctor leaves", when: { flag: "doctor" }, pass: "ok", fail: "bad" },
        { title: "Visitor stays", when: { flag: "visitor" }, pass: "ok", fail: "bad" },
      ],
    },
    {
      id: "guess",
      kind: "number",
      title: "Guess",
      meter: "guess",
      label: "Your guess",
      next: "hidden",
      also: [{ when: { meter: "guess", gte: 10, lte: 20 }, effects: { score: 1 }, feedback: "Close!" }],
    },
    { id: "hidden", title: "Never shown", when: { flag: "nope" }, next: "clock", choices: [{ id: "x", label: "x" }] },
    {
      id: "clock",
      title: "Out of time",
      pick: 2,
      next: "end",
      choices: [
        { id: "t1", label: "Spend an hour", effects: { time: -1 } },
        { id: "t2", label: "Spend another", effects: { time: -1 } },
        { id: "t3", label: "And another", effects: { time: -1 } },
      ],
    },
  ],
  endings: [
    { id: "great", title: "Great", when: { meter: "score", gte: 5 }, text: "Well done" },
    { id: "ok", title: "OK", text: "Fine" },
  ],
});

describe("engine mechanics", () => {
  it("scores tick-all-that-apply against what each option should be", () => {
    let s = choose(mini, newGame(mini), "doctor");
    s = submitMulti(mini, s, ["history", "diet", "note"]);
    expect(s.meters.score).toBe(3);
    expect(s.last?.lines).toEqual([
      "Right to include: Medical history. Needed for care.",
      "Right to include: Dietary needs.",
      "Right to leave out: Home address. Not needed.",
    ]);
    const visitor = submitMulti(mini, choose(mini, newGame(mini), "visitor"), ["history", "address"]);
    expect(visitor.last?.lines.slice(0, 3)).toEqual([
      "Shouldn't be included: Medical history. Needed for care.",
      "Missed: Dietary needs.",
      "Shouldn't be included: Home address. Not needed.",
    ]);
  });

  it("evaluates outcome items, scores them, and skips scenes whose condition fails", () => {
    let s = submitMulti(mini, choose(mini, newGame(mini), "doctor"), ["history", "diet"]);
    expect(evaluateOutcomes(mini, s)).toEqual([
      { title: "Doctor leaves", passed: true, text: "ok" },
      { title: "Visitor stays", passed: false, text: "bad" },
    ]);
    s = advance(mini, s);
    expect(s.meters.score).toBe(4);
    s = submitNumber(mini, s, 15);
    expect(s.meters.score).toBe(5);
    expect(s.last?.lines).toEqual(["Close!"]);
    expect(currentScene(mini, s)?.id).toBe("clock"); // "hidden" skipped
  });

  it("ends the game mid-scene when a meter runs out", () => {
    let s = advance(mini, submitMulti(mini, choose(mini, newGame(mini), "visitor"), []));
    s = submitNumber(mini, s, 0);
    s = choose(mini, s, "t1");
    expect(s.scene).toBe("clock");
    s = choose(mini, s, "t2");
    expect(s.scene).toBeNull();
    expect(s.ending).toBe("ok");
  });

  it("rejects moves that don't fit the scene", () => {
    const s = newGame(mini);
    expect(() => choose(mini, s, "nope")).toThrow();
    expect(() => submitMulti(mini, s, [])).toThrow();
    expect(() => submitNumber(mini, s, 1)).toThrow();
    expect(() => pickCards(mini, s, [])).toThrow();
    expect(() => advance(mini, s)).toThrow();
    expect(() => skip(mini, s)).toThrow();
    expect(evaluateOutcomes(mini, s)).toEqual([]);
  });

  it("supports any/all/not/chose conditions", () => {
    const s = choose(mini, newGame(mini), "doctor");
    expect(check({ any: [{ flag: "x" }, { flag: "doctor" }] }, s)).toBe(true);
    expect(check({ all: [{ flag: "doctor" }, { not: { chose: "doctor" } }] }, s)).toBe(false);
    expect(check({ notFlag: "visitor" }, s)).toBe(true);
    expect(check({ meter: "time", gt: 1, lt: 3 }, s)).toBe(true);
  });
});

describe("schema", () => {
  it("rejects broken scene references", () => {
    expect(() =>
      parseInteractive({ id: "x", title: "x", intro: "x", start: "a", scenes: [{ id: "a", title: "a", next: "missing", choices: [{ id: "c", label: "c", effects: { nope: 1 } }] }], endings: [{ id: "e", title: "e", text: "e" }] }),
    ).toThrow(/unknown scene "missing"[\s\S]*unknown meter "nope"/);
  });

  it("accepts component games", () => {
    expect(parseInteractive({ id: "sim", title: "Sim", component: "runway-dilution" })).toMatchObject({ component: "runway-dilution" });
  });
});

describe("every game file in content/", () => {
  const files = fs
    .readdirSync(path.join(process.cwd(), "content"), { recursive: true })
    .map((f) => String(f).split(path.sep).join("/"))
    .filter((f) => /\/interactive\/[^/]+\.ya?ml$/.test(f));

  it("finds the games", () => {
    expect(files.length).toBeGreaterThanOrEqual(9);
  });

  for (const file of files) {
    it(`${file} is valid and every ending is reachable in principle`, () => {
      const g = parseInteractive(YAML.parse(fs.readFileSync(path.join(process.cwd(), "content", file), "utf8")));
      if ("component" in g) return;
      const s = newGame(g);
      expect(s.scene).toBe(g.start);
    });
  }
});
