/**
 * Per-world data for the path home pages: content/<path>/world.yaml.
 *
 * Path leads own these files. They're validated at build time, so a typo fails the
 * build (and CI) with the file and field named, the same way game files are checked.
 */
import fs from "node:fs";
import path from "node:path";
import YAML from "yaml";
import { z } from "zod";
import { getInteractives, getNavTree, type NavTopic } from "./content";

const CONTENT_DIR = path.join(process.cwd(), "content");

/** Paths in page order (Path 1 to 4). */
export const WORLD_ORDER = ["founder", "startup", "mnc", "not-for-profit"] as const;

/** Fallbacks when a world.yaml is missing (a new path folder still renders). */
const WORLD_FALLBACK: Record<string, { city: string; accent: string; banner: string; number: number }> = {
  founder: { city: "San Francisco", accent: "#FF8A5C", banner: "/pixel/banners/san-francisco.svg", number: 1 },
  startup: { city: "Dublin", accent: "#3DF5A0", banner: "/pixel/banners/dublin.svg", number: 2 },
  mnc: { city: "Zurich", accent: "#5FB6FF", banner: "/pixel/banners/zurich.svg", number: 3 },
  "not-for-profit": { city: "Geneva", accent: "#C08BFF", banner: "/pixel/banners/geneva.svg", number: 4 },
};

/** City slug used in /pixel paths ("San Francisco" -> "san-francisco"). */
export function citySlug(city: string): string {
  return city
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "must be a colour like '#FF8A5C'");

export const worldSchema = z.object({
  world: z.object({
    number: z.number().int().min(1),
    city: z.string().min(1),
    path_label: z.string().min(1),
    tagline: z.string().min(1),
    accent: hex,
    banner: z.string().startsWith("/", "must be a site path like /pixel/banners/dublin.svg"),
    /** What the banner shows, for screen readers. */
    banner_alt: z.string().default(""),
    weather: z.string().default(""),
  }),
  what: z.array(z.string()).default([]),
  imagine: z.array(z.string()).default([]),
  racer_profile: z
    .object({
      photo: z.string().default("PLACEHOLDER"),
      name: z.string().default("PLACEHOLDER"),
      role: z.string().default(""),
      quote: z.string().default("PLACEHOLDER"),
      consent: z.string().default(""),
    })
    .optional(),
  checkpoint_icons: z
    .array(
      z.object({
        icon: z.string().default("tbc"),
        title: z.string(),
        game: z.string().optional(),
        /** Topic folder this checkpoint points at. Without it, checkpoints follow reading order. */
        topic: z.string().optional(),
        /**
         * The topic's colour (its card frame, number badge and tab), sampled from the city's
         * banner art. test/world.test.ts checks it is in the banner. Without it, the world accent.
         */
        colour: hex.optional(),
      }),
    )
    .default([]),
  fit_check: z
    .object({
      basis: z.string().default(""),
      questions: z
        .array(
          z.object({
            q: z.string(),
            options: z.array(z.object({ label: z.string(), points: z.number().int().min(0).max(2) })).min(2),
          }),
        )
        .min(1),
      results: z.array(z.object({ min: z.number().min(0).max(100), title: z.string(), text: z.string() })).min(1),
    })
    .optional(),
  sources: z.array(z.string()).default([]),
  draft_by: z.string().optional(),
  /** A note for the path lead. Never rendered. */
  suggested_pre_reading: z.unknown().optional(),
});

export type World = z.infer<typeof worldSchema>;
export type FitCheckData = NonNullable<World["fit_check"]>;

/** Validates parsed YAML; throws "content/<p>/world.yaml: field.path: message". */
export function parseWorld(data: unknown, file: string): World {
  const result = worldSchema.safeParse(data);
  if (result.success) return result.data;
  const lines = result.error.issues.map((issue) => {
    const where = issue.path.length ? issue.path.join(".") : "(top level)";
    return `${where}: ${issue.message}`;
  });
  throw new Error(`${file}: ${lines.join("; ")}`);
}

const cache = new Map<string, World | null>();

/** The world for a path, or null when it has no world.yaml yet. */
export function getWorld(pathSlug: string): World | null {
  if (cache.has(pathSlug)) return cache.get(pathSlug) ?? null;
  const file = path.join(CONTENT_DIR, pathSlug, "world.yaml");
  let world: World | null = null;
  if (fs.existsSync(file)) {
    const rel = `content/${pathSlug}/world.yaml`;
    let data: unknown;
    try {
      data = YAML.parse(fs.readFileSync(file, "utf8"));
    } catch (err) {
      throw new Error(`${rel}: ${err instanceof Error ? err.message : err}`);
    }
    world = parseWorld(data, rel);
  }
  cache.set(pathSlug, world);
  return world;
}

/** What every page needs to theme itself, with fallbacks for paths without a world.yaml. */
export interface WorldMeta {
  slug: string;
  number: number;
  city: string;
  citySlug: string;
  label: string;
  tagline: string;
  accent: string;
  banner: string;
  bannerAlt: string;
}

export function getWorldMeta(pathSlug: string, fallbackLabel = pathSlug): WorldMeta {
  const w = getWorld(pathSlug)?.world;
  const fb = WORLD_FALLBACK[pathSlug];
  const city = w?.city ?? fb?.city ?? fallbackLabel;
  return {
    slug: pathSlug,
    number: w?.number ?? fb?.number ?? 0,
    city,
    citySlug: citySlug(city),
    label: w?.path_label ?? fallbackLabel,
    tagline: w?.tagline ?? "",
    accent: w?.accent ?? fb?.accent ?? "#FF4FB0",
    banner: w?.banner ?? fb?.banner ?? "/pixel/banners/san-francisco.svg",
    bannerAlt: w?.banner_alt || `Pixel art of ${city}.`,
  };
}

/** Path slugs in world order, then any extra path folders alphabetically. */
export function orderPaths(slugs: string[]): string[] {
  const known = WORLD_ORDER.filter((s) => slugs.includes(s));
  const extra = slugs.filter((s) => !(WORLD_ORDER as readonly string[]).includes(s)).sort();
  return [...known, ...extra];
}

/* ---------- Text helpers ---------- */

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** A field the path lead still has to fill in. */
export function isPlaceholder(value: string | undefined): boolean {
  return !value || /^\s*PLACEHOLDER\b/.test(value);
}

/**
 * Escapes text from world.yaml and turns it into safe inline HTML:
 * - "[n]" citations become superscript links to the numbered source (#src-n)
 * - other "[...]" placeholders stay visible, in muted italics, so the team can find them
 */
export function citeHtml(text: string): string {
  return escapeHtml(text)
    .replace(/\s?\[(\d+)\]/g, (_m, n: string) => `<sup class="cite"><a href="#src-${n}" aria-label="Source ${n}">[${n}]</a></sup>`)
    .replace(/\[([^\]\d][^\]]*)\]/g, (_m, inner: string) => `<em class="placeholder">[${inner}]</em>`);
}

/** Strips a leading "PLACEHOLDER:" so the prompt underneath can be shown. */
export function placeholderPrompt(value: string): string {
  return value.replace(/^\s*PLACEHOLDER\s*:?\s*/, "").trim();
}

/** A source line, with a trailing domain/URL or DOI turned into a link. */
export function sourceHtml(text: string): string {
  const safe = escapeHtml(text);
  const doi = safe.match(/\bdoi:\s*(10\.\S+?)([.,;]?)$/i);
  if (doi && doi.index !== undefined) {
    const id = doi[1] as string;
    return `${safe.slice(0, doi.index)}<a href="https://doi.org/${id}">doi:${id}</a>${doi[2] ?? ""}`;
  }
  const url = safe.match(/((?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s]*)?)([.,;]?)$/i);
  if (url && url.index !== undefined) {
    const target = url[1] as string;
    const href = /^https?:\/\//.test(target) ? target : `https://${target}`;
    return `${safe.slice(0, url.index)}<a href="${href}">${target}</a>${url[2] ?? ""}`;
  }
  return safe;
}

/* ---------- Checkpoints ---------- */

export interface Checkpoint {
  n: number;
  slug: string;
  href: string;
  title: string;
  isPlaceholder: boolean;
  /** Icon file, e.g. /pixel/icons/dublin/lock.svg */
  icon: string;
  game: string;
  hasGame: boolean;
  /** From world.yaml; undefined means the world accent. */
  colour?: string;
}

/** Pairs world.yaml checkpoint entries with topic folders. Pure, so it can be tested. */
export function matchCheckpoints(
  icons: World["checkpoint_icons"],
  topics: NavTopic[],
  max = 4,
): { pairs: Array<{ topic: NavTopic; entry?: World["checkpoint_icons"][number] }>; extra: NavTopic[] } {
  const used = new Set<string>();
  const pairs: Array<{ topic: NavTopic; entry?: World["checkpoint_icons"][number] }> = [];
  for (const entry of icons.slice(0, max)) {
    let topic = entry.topic ? topics.find((t) => t.slug === entry.topic && !used.has(t.slug)) : undefined;
    topic ??= topics.find((t) => !used.has(t.slug) && !icons.some((e) => e.topic === t.slug));
    if (!topic) continue;
    used.add(topic.slug);
    pairs.push({ topic, entry });
  }
  for (const topic of topics) {
    if (pairs.length >= max) break;
    if (!used.has(topic.slug)) {
      used.add(topic.slug);
      pairs.push({ topic });
    }
  }
  return { pairs, extra: topics.filter((t) => !used.has(t.slug)) };
}

export function getCheckpoints(pathSlug: string): { checkpoints: Checkpoint[]; extra: Checkpoint[] } {
  const nav = getNavTree().find((p) => p.slug === pathSlug);
  if (!nav) return { checkpoints: [], extra: [] };
  const meta = getWorldMeta(pathSlug, nav.label);
  const { pairs, extra } = matchCheckpoints(getWorld(pathSlug)?.checkpoint_icons ?? [], nav.topics);

  const build = (topic: NavTopic, entry: World["checkpoint_icons"][number] | undefined, n: number): Checkpoint => {
    const games = getInteractives(pathSlug, topic.slug);
    const icon = topic.isPlaceholder || !entry?.icon ? "tbc" : entry.icon;
    const iconPath = path.join(process.cwd(), "public", "pixel", "icons", meta.citySlug, `${icon}.svg`);
    return {
      n,
      slug: topic.slug,
      href: `/${pathSlug}/${topic.slug}`,
      title: topic.isPlaceholder && entry?.title ? entry.title : topic.title,
      isPlaceholder: topic.isPlaceholder,
      icon: fs.existsSync(iconPath) ? `/pixel/icons/${meta.citySlug}/${icon}.svg` : `/pixel/icons/${meta.citySlug}/tbc.svg`,
      // Empty when no activity is named yet; the page shows its "coming soon" text.
      game: games[0]?.title ?? entry?.game ?? "",
      hasGame: games.length > 0,
      colour: entry?.colour,
    };
  };

  return {
    checkpoints: pairs.map(({ topic, entry }, i) => build(topic, entry, i + 1)),
    extra: extra.map((topic, i) => build(topic, undefined, pairs.length + i + 1)),
  };
}
