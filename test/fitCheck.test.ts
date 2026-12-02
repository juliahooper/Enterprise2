import { describe, expect, it } from "vitest";
import { maxPoints, pickResult, scoreFit } from "../lib/fitCheck.js";
import { getWorld } from "../lib/world.js";

const q = {
  q: "?",
  options: [
    { label: "a", points: 2 },
    { label: "b", points: 1 },
    { label: "c", points: 0 },
  ],
};
const six = Array.from({ length: 6 }, () => q);
const results = [
  { min: 0, title: "Pit crew", text: "" },
  { min: 70, title: "Pole", text: "" },
  { min: 40, title: "Pack", text: "" },
];

describe("fit check", () => {
  it("scores points / 12 x 100, rounded", () => {
    expect(maxPoints(six)).toBe(12);
    expect(scoreFit(six, [0, 0, 0, 0, 0, 0])).toBe(100);
    expect(scoreFit(six, [2, 2, 2, 2, 2, 2])).toBe(0);
    expect(scoreFit(six, [0, 1, 1, 2, 2, 2])).toBe(33); // 4/12
    expect(scoreFit(six, [0, 0, 0, 0, 1, 2])).toBe(75); // 9/12
    expect(scoreFit(six, [undefined, 0])).toBe(17);
    expect(scoreFit([], [])).toBe(0);
  });

  it("picks the band by minimum score", () => {
    expect(pickResult(results, 100)?.title).toBe("Pole");
    expect(pickResult(results, 70)?.title).toBe("Pole");
    expect(pickResult(results, 69)?.title).toBe("Pack");
    expect(pickResult(results, 40)?.title).toBe("Pack");
    expect(pickResult(results, 0)?.title).toBe("Pit crew");
    expect(pickResult([{ min: 50, title: "Only", text: "" }], 10)?.title).toBe("Only");
    expect(pickResult([], 10)).toBeUndefined();
  });

  it("works with every world's real quiz", () => {
    for (const slug of ["founder", "startup", "mnc", "not-for-profit"]) {
      const fit = getWorld(slug)?.fit_check;
      expect(fit && maxPoints(fit.questions)).toBe(12);
      expect(fit && pickResult(fit.results, 0)).toBeDefined();
    }
  });
});
