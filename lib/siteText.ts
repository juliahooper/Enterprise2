/**
 * The site's own words: content/_site/*.yaml.
 *
 * Every heading, label and standard sentence lives in those files, so the team can edit
 * text without touching components or styles. They're validated at build time, so a
 * missing or misspelt key fails the build (and CI) with the file and field named.
 *
 * Server only (reads files). Client components get the same text from useSiteText().
 */
import fs from "node:fs";
import path from "node:path";
import YAML from "yaml";
import { z } from "zod";

const SITE_DIR = path.join(process.cwd(), "content", "_site");

const s = z.string();

/** Sections a path page can show, in the ids path-page.yaml's `order` uses. */
export const PATH_SECTIONS = [
  "before_you_read",
  "overview",
  "imagine_yourself",
  "topics",
  "quiz",
  "finish_line",
  "additional_resources",
  "sources",
] as const;
export type PathSectionId = (typeof PATH_SECTIONS)[number];

const homeSchema = z.object({
  title: z.array(s).min(1),
  map_alt: s,
  intro: s,
  buttons: z.object({ choose_path: s, build_kart: s, quiz: s }),
  quiz: z.object({
    title: s,
    body: s,
    take: s,
    retake: s,
    no_scores: s,
    some_scores: s,
    podium_label: s,
    places: z.array(s).min(3),
  }),
  sources: z.object({ title: s, empty: s, items: z.array(s).nullable().transform((v) => v ?? []) }),
});

const pathPageSchema = z.object({
  order: z
    .array(z.enum(PATH_SECTIONS))
    .refine((ids) => new Set(ids).size === ids.length, "lists a section twice"),
  eyebrow: s,
  before_you_read: z.object({ title: s, empty: s }),
  overview: z.object({ title: s }),
  imagine_yourself: z.object({ title: s, profile_title: s }),
  topics: z.object({
    title: s,
    lead: s,
    more: s,
    label: s,
    open: s,
    completed: s,
  }),
  quiz: z.object({
    title: s,
    heading: s,
    intro: s,
    note: s,
    last_score: s,
    start: s,
    progress: s,
    back: s,
    result: s,
    score_label: s,
    again: s,
  }),
  finish_line: z.object({
    title: s,
    locked: s,
    progress: s,
    show: s,
    hide: s,
    empty: s,
  }),
  additional_resources: z.object({ title: s, stories_title: s, empty: s }),
  sources: z.object({ title: s, empty: s }),
  credit: s,
  ai_use: s,
  draft_tag: s,
});

const topicPageSchema = z.object({
  eyebrow: s,
  eyebrow_extra: s,
  by: s,
  read_time: s,
  activity_time: s,
  sections: s,
  sections_label: s,
  nav_label: s,
  back: s,
  next: s,
  to_finish: s,
  written_by: s,
  ai_use: s,
  empty: s,
});

const sharedSchema = z.object({
  site_name: s,
  description: s,
  skip_link: s,
  header: z.object({ home: s, build_kart: s }),
  footer: z.object({ text: s, about_link: s }),
  not_found: z.object({ page_title: s, title: s, back: s }),
  garage: z.object({
    title: s,
    note: s,
    save: s,
    randomise: s,
    loading: s,
    default_name: s,
    rear_view: s,
    side_view: s,
    name: s,
    number: s,
    number_value: s,
    lower: s,
    raise: s,
    body_colour: s,
    trim: s,
    helmet: s,
    body_style: s,
    wheels: s,
    tabs_label: s,
    tab_racer: s,
    tab_paint: s,
    tab_parts: s,
    next_tab: s,
  }),
  about: z.object({
    title: s,
    description: s,
    intro: s,
    heading: s,
    sources: s,
    no_sources: s,
    ai_use: s,
    path_page: s,
    world_data: s,
    drafted_by: s,
    not_written: s,
    none_declared: s,
  }),
});

const FILES = {
  home: ["home.yaml", homeSchema],
  pathPage: ["path-page.yaml", pathPageSchema],
  topicPage: ["topic-page.yaml", topicPageSchema],
  shared: ["shared.yaml", sharedSchema],
} as const;

export interface SiteText {
  home: z.infer<typeof homeSchema>;
  pathPage: z.infer<typeof pathPageSchema>;
  topicPage: z.infer<typeof topicPageSchema>;
  shared: z.infer<typeof sharedSchema>;
}

/** Validates one parsed file; throws "content/_site/<file>: field.path: message". */
export function parseSiteFile<K extends keyof SiteText>(key: K, data: unknown): SiteText[K] {
  const [name, schema] = FILES[key];
  const result = schema.safeParse(data);
  if (result.success) return result.data as SiteText[K];
  const lines = result.error.issues.map((issue) => {
    const where = issue.path.length ? issue.path.join(".") : "(top level)";
    return `${where}: ${issue.message}`;
  });
  throw new Error(`content/_site/${name}: ${lines.join("; ")}`);
}

function load<K extends keyof SiteText>(key: K): SiteText[K] {
  const name = FILES[key][0];
  let data: unknown;
  try {
    data = YAML.parse(fs.readFileSync(path.join(SITE_DIR, name), "utf8"));
  } catch (err) {
    throw new Error(`content/_site/${name}: ${err instanceof Error ? err.message : err}`);
  }
  return parseSiteFile(key, data);
}

let cache: SiteText | undefined;

export function getSiteText(): SiteText {
  // Re-read on every request in development, so an edit to content/_site/*.yaml shows on reload.
  if (process.env.NODE_ENV !== "production") cache = undefined;
  cache ??= {
    home: load("home"),
    pathPage: load("pathPage"),
    topicPage: load("topicPage"),
    shared: load("shared"),
  };
  return cache;
}
