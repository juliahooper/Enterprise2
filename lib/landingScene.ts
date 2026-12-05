/**
 * The landing scene's geometry (lib/landing-scene.json), checked at build time.
 *
 * The same file drives the pixel art (scripts/pixel/scenes/landing.mjs), so the chips, the
 * kart's drive and the drawn bridges can't drift apart. Units are scene pixels (320 wide).
 */
import { z } from "zod";
import raw from "./landing-scene.json";

const pt = z.tuple([z.number(), z.number()]);

const islandSchema = z.object({
  cx: z.number(),
  top: z.number(),
  hw: z.number(),
  depth: z.number(),
  /** Bottom centre of the island's chip. */
  chip: pt,
  /** Cubic curve from the road's end to the island's front edge. */
  bridge: z.tuple([pt, pt, pt, pt]),
  /**
   * Where the path on the island top ends, and the kart's drive with it. Keep it on ground you
   * can see: where a landmark fills the island's back, use the bridge's end (the island's lip).
   */
  path: pt,
});

const sceneSchema = z.object({
  size: pt,
  /** The row where the scene starts fading into the page (fully gone at the bottom). */
  fadeFrom: z.number(),
  /** Bottom centre of the kart on the start line. */
  kart: pt,
  islands: z.record(z.string(), islandSchema),
});

export type Pt = z.infer<typeof pt>;
export type LandingScene = z.infer<typeof sceneSchema>;

export function parseLandingScene(data: unknown): LandingScene {
  const result = sceneSchema.safeParse(data);
  if (result.success) return result.data;
  const lines = result.error.issues.map((i) => `${i.path.join(".") || "(top level)"}: ${i.message}`);
  throw new Error(`lib/landing-scene.json: ${lines.join("; ")}`);
}

export const landingScene = parseLandingScene(raw);
