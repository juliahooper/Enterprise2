/**
 * URLs for generated pixel art with a content hash, e.g. /pixel/landing-scene.png?v=3f9a1c2e.
 *
 * npm run pixel rewrites these files in place under the same names, and browsers happily keep
 * showing a stale copy. The hash changes whenever the file does, so a new build always loads.
 * Server only (reads files).
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const cache = new Map<string, string>();

export function pixelUrl(name: string): string {
  const file = path.join(process.cwd(), "public", "pixel", name);
  if (process.env.NODE_ENV === "production" && cache.has(name)) return cache.get(name)!;
  let url = `/pixel/${name}`;
  try {
    const hash = createHash("sha1").update(fs.readFileSync(file)).digest("hex").slice(0, 8);
    url += `?v=${hash}`;
  } catch {
    // Missing file: serve the plain path and let the browser report the 404.
  }
  cache.set(name, url);
  return url;
}
