import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  EMPTY_PROGRESS,
  PROGRESS_KEY,
  __resetProgressStore,
  clearTopic,
  getProgress,
  isCleared,
  isWorldComplete,
  parseProgress,
  setFit,
  setQuest,
  subscribeProgress,
  updateProgress,
} from "../lib/progress.js";

describe("progress helpers", () => {
  it("clears a checkpoint, and clearing it again changes nothing", () => {
    const a = clearTopic(EMPTY_PROGRESS, "founder", "finance");
    expect(isCleared(a, "founder", "finance")).toBe(true);
    expect(isCleared(a, "founder", "contracts")).toBe(false);
    expect(clearTopic(a, "founder", "finance")).toBe(a);
  });

  it("keeps the latest fit score", () => {
    const a = setFit(setFit(EMPTY_PROGRESS, "startup", 40), "startup", 90);
    expect(a.fit.startup).toBe(90);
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

  it("saves quest ticks", () => {
    const p = setQuest(EMPTY_PROGRESS, "/founder/x", 2, true);
    expect(p.quests["/founder/x"]?.["2"]).toBe(true);
  });

  it("parses stored data defensively (and ignores the old coin and answer fields)", () => {
    expect(parseProgress(null)).toBe(EMPTY_PROGRESS);
    expect(parseProgress("not json")).toBe(EMPTY_PROGRESS);
    expect(parseProgress("[1,2]")).toBe(EMPTY_PROGRESS);
    const p = parseProgress(
      JSON.stringify({
        coins: -4,
        awarded: { "game:a/b": true },
        cleared: { "a/b": true, "c/d": "yes" },
        fit: { a: 50, b: "x" },
        pre: { a: { "0": "hi" } },
        reflect: { a: { "0": "yes" } },
      }),
    );
    expect(p).not.toHaveProperty("coins");
    expect(p).not.toHaveProperty("awarded");
    expect(p.cleared).toEqual({ "a/b": true });
    expect(p.fit).toEqual({ a: 50 });
    expect(p).not.toHaveProperty("pre");
    expect(p).not.toHaveProperty("reflect");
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
    const seen: boolean[] = [];
    const off = subscribeProgress(() => seen.push(isCleared(getProgress(), "w", "a")));
    updateProgress((p) => clearTopic(p, "w", "a"));
    expect(JSON.parse(store.get(PROGRESS_KEY) as string).cleared).toEqual({ "w/a": true });
    expect(seen).toEqual([true]);
    // Clearing it again returns the same object, so nothing is written or announced.
    updateProgress((p) => clearTopic(p, "w", "a"));
    expect(seen).toEqual([true]);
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
    updateProgress((p) => setFit(p, "w", 70));
    expect(getProgress().fit.w).toBe(70);
  });
});
