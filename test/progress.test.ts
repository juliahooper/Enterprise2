import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  COINS,
  EMPTY_PROGRESS,
  PROGRESS_KEY,
  __resetProgressStore,
  award,
  clearTopic,
  getProgress,
  isCleared,
  isWorldComplete,
  parseProgress,
  setAnswer,
  setFit,
  setQuest,
  subscribeProgress,
  updateProgress,
  visitTopic,
} from "../lib/progress.js";

describe("progress helpers", () => {
  it("awards coins once per id", () => {
    const a = award(EMPTY_PROGRESS, "x", 10);
    expect(a.coins).toBe(10);
    const b = award(a, "x", 10);
    expect(b).toBe(a);
    expect(award(b, "y", 5).coins).toBe(15);
  });

  it("clears a checkpoint and pays the game award once", () => {
    const a = clearTopic(EMPTY_PROGRESS, "founder", "finance");
    expect(isCleared(a, "founder", "finance")).toBe(true);
    expect(a.coins).toBe(COINS.game);
    expect(clearTopic(a, "founder", "finance").coins).toBe(COINS.game);
  });

  it("pays for a visit once", () => {
    const a = visitTopic(visitTopic(EMPTY_PROGRESS, "mnc", "ethics"), "mnc", "ethics");
    expect(a.coins).toBe(COINS.visit);
  });

  it("keeps the latest fit score but pays only the first time", () => {
    const a = setFit(setFit(EMPTY_PROGRESS, "startup", 40), "startup", 90);
    expect(a.fit.startup).toBe(90);
    expect(a.coins).toBe(COINS.fit);
  });

  it("knows when a world is complete", () => {
    let p = EMPTY_PROGRESS;
    const topics = ["a", "b"];
    expect(isWorldComplete(p, "w", topics)).toBe(false);
    p = clearTopic(p, "w", "a");
    expect(isWorldComplete(p, "w", topics)).toBe(false);
    p = clearTopic(p, "w", "b");
    expect(isWorldComplete(p, "w", topics)).toBe(true);
    expect(isWorldComplete(p, "w", [])).toBe(false);
  });

  it("saves answers and quest ticks", () => {
    let p = setAnswer(EMPTY_PROGRESS, "pre", "founder", 0, "50/50");
    p = setAnswer(p, "pre", "founder", 1, "Spotify");
    p = setAnswer(p, "reflect", "founder", 0, "Vesting");
    p = setQuest(p, "/founder/x", 2, true);
    expect(p.pre.founder).toEqual({ "0": "50/50", "1": "Spotify" });
    expect(p.reflect.founder?.["0"]).toBe("Vesting");
    expect(p.quests["/founder/x"]?.["2"]).toBe(true);
  });

  it("parses stored data defensively", () => {
    expect(parseProgress(null)).toBe(EMPTY_PROGRESS);
    expect(parseProgress("not json")).toBe(EMPTY_PROGRESS);
    expect(parseProgress("[1,2]")).toBe(EMPTY_PROGRESS);
    const p = parseProgress(
      JSON.stringify({
        coins: -4,
        cleared: { "a/b": true, "c/d": "yes" },
        fit: { a: 50, b: "x" },
        pre: { a: { "0": "hi" }, b: { "0": 3 } },
      }),
    );
    expect(p.coins).toBe(0);
    expect(p.cleared).toEqual({ "a/b": true });
    expect(p.fit).toEqual({ a: 50 });
    expect(p.pre).toEqual({ a: { "0": "hi" } });
  });
});

describe("progress store", () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    __resetProgressStore();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("writes to localStorage and notifies subscribers", () => {
    const seen: number[] = [];
    const off = subscribeProgress(() => seen.push(getProgress().coins));
    updateProgress((p) => award(p, "a", 5));
    expect(JSON.parse(store.get(PROGRESS_KEY) as string).coins).toBe(5);
    expect(seen).toEqual([5]);
    updateProgress((p) => award(p, "a", 5));
    expect(seen).toEqual([5]);
    off();
  });

  it("returns a stable snapshot while nothing changes", () => {
    expect(getProgress()).toBe(getProgress());
  });

  it("keeps working when storage throws", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    });
    updateProgress((p) => award(p, "b", 7));
    expect(getProgress().coins).toBe(7);
  });
});
