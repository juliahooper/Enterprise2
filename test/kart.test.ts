import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_KART,
  KART_KEY,
  TRIM_COLOURS,
  __resetKartStore,
  cleanName,
  colourName,
  describeKart,
  getKart,
  parseKart,
  randomKart,
  saveKart,
  wrapNumber,
} from "../lib/kart.js";

describe("kart", () => {
  it("wraps numbers round 1-99", () => {
    expect(wrapNumber(100)).toBe(1);
    expect(wrapNumber(0)).toBe(99);
    expect(wrapNumber(-1)).toBe(98);
    expect(wrapNumber(42)).toBe(42);
    expect(wrapNumber(Number.NaN)).toBe(7);
  });

  it("names colours from the right list", () => {
    expect(colourName(TRIM_COLOURS, "#FFD23F")).toBe("gold");
    expect(colourName(TRIM_COLOURS, "#000000")).toBe("custom");
    expect(describeKart(DEFAULT_KART, "rear")).toBe(
      "Your kart from behind: a red Classic with gold trim, a white helmet and number 7.",
    );
    expect(describeKart({ ...DEFAULT_KART, shape: "buggy", body: "#3DF5A0", num: 12 }, "side")).toBe(
      "Your kart from the side: a mint Buggy with gold trim, a white helmet and number 12.",
    );
  });

  it("parses saved karts defensively", () => {
    expect(parseKart(null)).toBe(DEFAULT_KART);
    expect(parseKart("{bad")).toBe(DEFAULT_KART);
    expect(parseKart("3")).toBe(DEFAULT_KART);
    const k = parseKart(
      JSON.stringify({ name: "Speedy Gonzales the 3rd", num: 500, body: "#2f6fd6", trim: "#bad", shape: "rocket", wheel: "big" }),
    );
    expect(k).toEqual({ ...DEFAULT_KART, name: "Speedy Gonza", body: "#2f6fd6", wheel: "big" });
  });

  it("cleans names", () => {
    expect(cleanName("a\u0007b")).toBe("ab");
    expect(cleanName(5)).toBe("Racer");
  });

  it("randomises every part but the name", () => {
    let i = 0;
    const seq = [0.99, 0.5, 0.1, 0.7, 0.4, 0.95];
    const k = randomKart({ ...DEFAULT_KART, name: "Zoe" }, () => seq[i++ % seq.length] as number);
    expect(k.name).toBe("Zoe");
    expect(k.num).toBe(99);
    expect(parseKart(JSON.stringify(k))).toEqual(k);
  });
});

describe("kart store", () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    __resetKartStore();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("saves and reads back", () => {
    expect(getKart()).toBe(DEFAULT_KART);
    saveKart({ ...DEFAULT_KART, name: "Ada", num: 150 });
    expect(JSON.parse(store.get(KART_KEY) as string).num).toBe(51);
    expect(getKart().name).toBe("Ada");
  });
});
