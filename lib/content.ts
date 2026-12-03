import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import YAML from "yaml";
import { parseInteractive, type Interactive } from "./game/schema";
import { renderMarkdown, type TocItem } from "./markdown";
import { resolveAuthor, type TeamMember } from "./team";

const CONTENT_DIR = path.join(process.cwd(), "content");

/** Fallback names, for a path folder without a world.yaml. The real names are world.yaml's path_label. */
const PATH_LABELS: Record<string, string> = {
  founder: "Becoming a founder",
  startup: "Joining a startup",
  mnc: "Joining an MNC",
  "not-for-profit": "Joining a not-for-profit or research group",
};

/** A path's name, e.g. "Becoming a founder", from content/<path>/world.yaml. */
function pathLabel(slug: string): string {
  const file = path.join(CONTENT_DIR, slug, "world.yaml");
  if (fs.existsSync(file)) {
    const label: unknown = YAML.parse(fs.readFileSync(file, "utf8"))?.world?.path_label;
    if (typeof label === "string" && label.trim()) return label.trim();
  }
  return PATH_LABELS[slug] ?? slug;
}

/** Titles left over from content/_template — the section hasn't been started. */
const PLACEHOLDER_TITLES = [/^topic title here$/i, /^path title here/i];

export interface Frontmatter {
  title: string;
  path: string;
  author: string;
  status: "draft" | "review" | "final";
  ai_use: string;
  topic_order?: number;
}

export interface SourceFile {
  /** Repo-relative path with forward slashes, e.g. content/founder/home.md */
  file: string;
  frontmatter: Partial<Frontmatter>;
  body: string;
}

export interface ContentDoc {
  frontmatter: Frontmatter;
  /** Display title (falls back when the template title is still in place). */
  title: string;
  isPlaceholder: boolean;
  author?: TeamMember;
  contentHtml: string;
  toc: TocItem[];
  isEmpty: boolean;
  file: string;
  /** Games and simulators built for this section (from its interactive/ folder). */
  interactives: Interactive[];
}

export interface NavTopic {
  slug: string;
  title: string;
  isPlaceholder: boolean;
}

export interface NavPath {
  slug: string;
  label: string;
  topics: NavTopic[];
}

function readSource(absPath: string): SourceFile {
  const { data, content } = matter(fs.readFileSync(absPath, "utf8"));
  return {
    file: ["content", ...path.relative(CONTENT_DIR, absPath).split(path.sep)].join("/"),
    frontmatter: data as Partial<Frontmatter>,
    body: content,
  };
}

function hasFrontmatter(src: SourceFile): boolean {
  return Object.keys(src.frontmatter).length > 0;
}

function isPlaceholderTitle(title: string | undefined): boolean {
  return !title || PLACEHOLDER_TITLES.some((re) => re.test(title.trim()));
}

function isPathDir(name: string): boolean {
  return !name.startsWith("_") && fs.statSync(path.join(CONTENT_DIR, name)).isDirectory();
}

function markdownFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".md"))
    .sort((a, b) => (a === "content.md" ? -1 : b === "content.md" ? 1 : a.localeCompare(b)));
}

/**
 * A topic folder's section is `content.md` if present, otherwise the first
 * `.md` file that has frontmatter. Other `.md` files (e.g. design notes) aren't published.
 */
function findSection(pathSlug: string, topicSlug: string): SourceFile | undefined {
  const dir = path.join(CONTENT_DIR, pathSlug, topicSlug);
  for (const name of markdownFiles(dir)) {
    const src = readSource(path.join(dir, name));
    if (hasFrontmatter(src)) return src;
  }
  return undefined;
}

export function getPathSlugs(): string[] {
  return fs.readdirSync(CONTENT_DIR).filter(isPathDir).sort();
}

/** Topics in reading order: written topics by `topic_order`, unstarted templates last. */
export function getTopicSlugs(pathSlug: string): string[] {
  const pathDir = path.join(CONTENT_DIR, pathSlug);
  return fs
    .readdirSync(pathDir)
    .filter((name) => fs.statSync(path.join(pathDir, name)).isDirectory())
    .map((slug) => ({ slug, src: findSection(pathSlug, slug) }))
    .filter((t): t is { slug: string; src: SourceFile } => t.src !== undefined)
    .sort((a, b) => {
      const pa = isPlaceholderTitle(a.src.frontmatter.title) ? 1 : 0;
      const pb = isPlaceholderTitle(b.src.frontmatter.title) ? 1 : 0;
      if (pa !== pb) return pa - pb;
      const oa = a.src.frontmatter.topic_order ?? 99;
      const ob = b.src.frontmatter.topic_order ?? 99;
      return oa !== ob ? oa - ob : a.slug.localeCompare(b.slug);
    })
    .map((t) => t.slug);
}

/**
 * Games for a topic: content/<path>/<topic>/interactive/*.yaml. Validated at
 * build time, so a broken game file fails the build (and CI) with a clear error.
 */
export function getInteractives(pathSlug: string, topicSlug: string): Interactive[] {
  const dir = path.join(CONTENT_DIR, pathSlug, topicSlug, "interactive");
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => /\.ya?ml$/.test(name))
    .sort()
    .map((name) => {
      const raw = fs.readFileSync(path.join(dir, name), "utf8");
      try {
        return parseInteractive(YAML.parse(raw));
      } catch (err) {
        throw new Error(`content/${pathSlug}/${topicSlug}/interactive/${name}: ${err instanceof Error ? err.message : err}`);
      }
    });
}

async function toDoc(src: SourceFile, fallbackTitle: string, interactives: Interactive[] = []): Promise<ContentDoc> {
  const isPlaceholder = isPlaceholderTitle(src.frontmatter.title);
  const title = isPlaceholder ? fallbackTitle : (src.frontmatter.title as string);
  const rendered = await renderMarkdown(src.body, {
    title,
    interactives: interactives.map((g) => ({ id: g.id, title: g.title })),
  });
  return {
    frontmatter: {
      status: "draft",
      ai_use: "",
      author: "",
      path: "",
      ...src.frontmatter,
      title,
    } as Frontmatter,
    title,
    isPlaceholder,
    author: resolveAuthor(src.frontmatter.author),
    contentHtml: rendered.html,
    toc: rendered.toc,
    isEmpty: rendered.isEmpty,
    file: src.file,
    interactives,
  };
}

export async function getPathHome(pathSlug: string): Promise<ContentDoc> {
  const src = readSource(path.join(CONTENT_DIR, pathSlug, "home.md"));
  return toDoc(src, pathLabel(pathSlug));
}

export async function getTopic(pathSlug: string, topicSlug: string): Promise<ContentDoc> {
  const src = findSection(pathSlug, topicSlug);
  if (!src) throw new Error(`No section file in content/${pathSlug}/${topicSlug}`);
  return toDoc(src, "Untitled topic (in progress)", getInteractives(pathSlug, topicSlug));
}

export function getNavTree(): NavPath[] {
  return getPathSlugs().map((slug) => ({
    slug,
    label: pathLabel(slug),
    topics: getTopicSlugs(slug).map((topicSlug) => {
      const src = findSection(slug, topicSlug) as SourceFile;
      const isPlaceholder = isPlaceholderTitle(src.frontmatter.title);
      return {
        slug: topicSlug,
        title: isPlaceholder ? "Untitled topic (in progress)" : (src.frontmatter.title as string),
        isPlaceholder,
      };
    }),
  }));
}

/** Every page in reading order, for prev/next links. */
export function getReadingOrder(): Array<{ href: string; title: string }> {
  return getNavTree().flatMap((p) => [
    { href: `/${p.slug}`, title: p.label },
    ...p.topics.map((t) => ({ href: `/${p.slug}/${t.slug}`, title: t.title })),
  ]);
}
