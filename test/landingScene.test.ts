import { describe, expect, it } from "vitest";
import { landingScene, parseLandingScene } from "../lib/landingScene.js";
import { WORLD_ORDER } from "../lib/world.js";

/** y of an island's front lip at x (the drawn top surface is an ellipse, 6px deep). */
const lipY = (isl: { cx: number; top: number; hw: number }, x: number) => {
  const dx = (x - isl.cx) / isl.hw;
  return isl.top + 5 + 6 * Math.sqrt(Math.max(0, 1 - dx * dx));
};

describe("landing scene geometry", () => {
  it("has an island for every world", () => {
    for (const slug of WORLD_ORDER) expect(landingScene.islands[slug], slug).toBeDefined();
  });

  it("starts every bridge on the road's plaza and lands it on its island's front edge", () => {
    const [kx] = landingScene.kart;
    for (const [slug, isl] of Object.entries(landingScene.islands)) {
      const [start, , , end] = isl.bridge;
      expect(Math.abs(start[0] - kx), `${slug} start x`).toBeLessThanOrEqual(15);
      expect(start[1], `${slug} start y`).toBeGreaterThanOrEqual(188);
      expect(Math.abs(end[0] - isl.cx), `${slug} end x`).toBeLessThan(isl.hw);
      expect(Math.abs(end[1] - lipY(isl, end[0])), `${slug} end y`).toBeLessThanOrEqual(1.5);
    }
  });

  it("names the file and field when the geometry is wrong", () => {
    expect(() => parseLandingScene({ ...landingScene, kart: [1] })).toThrow(/lib\/landing-scene\.json: kart/);
  });
});
