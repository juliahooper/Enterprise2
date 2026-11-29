import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { WRITER_MODE } from "./flags";
import YAML from "yaml";
import { parseInteractive, type Interactive } from "./game/schema";
import { renderMarkdown, type TocItem } from "./markdown";
import { resolveAuthor, type TeamMember } from "./team";

const CONTENT_DIR = path.join(process.cwd(), "content");

export const PATH_LABELS: Record<string, string> = {
  founder: "Becoming a Founder",
  startup: "Joining a Startup",
  mnc: "Joining an MNC",
  "not-for-profit": "Not-for-Profit, Charity or Research",
};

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
  raw: string;
  frontmatter: Partial<Frontmatter>;
  body: string;
  /** Character offset of `body` within `raw` (frontmatter length). */
  bodyOffset: number;
  /** Git blob SHA of the file, so review comments know which version they were made on. */
  sha: string;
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
  sha: string;
  bodyOffset: number;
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

function gitBlobSha(raw: Buffer): string {
  return createHash("sha1")
    .update(`blob ${raw.length}\0`)
    .update(raw)
    .digest("hex");
}

function readSource(absPath: string): SourceFile {
  const bytes = fs.readFileSync(absPath);
  const raw = bytes.toString("utf8");
  const { data, content } = matter(raw);
  return {
    file: ["content", ...path.relative(CONTENT_DIR, absPath).split(path.sep)].join("/"),
    raw,
    frontmatter: data as Partial<Frontmatter>,
    body: content,
    bodyOffset: raw.endsWith(content) ? raw.length - content.length : 0,
    sha: gitBlobSha(bytes),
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
 * `.md` file that has frontmatter. Other `.md` files are writer-only docs.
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
    writer: WRITER_MODE,
    title,
    sourceOffsets: WRITER_MODE ? { offset: src.bodyOffset } : undefined,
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
    sha: src.sha,
    bodyOffset: src.bodyOffset,
    interactives,
  };
}

export async function getPathHome(pathSlug: string): Promise<ContentDoc> {
  const src = readSource(path.join(CONTENT_DIR, pathSlug, "home.md"));
  return toDoc(src, PATH_LABELS[pathSlug] ?? pathSlug);
}

export async function getTopic(pathSlug: string, topicSlug: string): Promise<ContentDoc> {
  const src = findSection(pathSlug, topicSlug);
  if (!src) throw new Error(`No section file in content/${pathSlug}/${topicSlug}`);
  return toDoc(src, "Untitled topic (in progress)", getInteractives(pathSlug, topicSlug));
}

/** Markdown files in a topic folder that aren't the section itself (e.g. game design docs). */
export function getWriterDocs(pathSlug: string, topicSlug: string): string[] {
  const section = findSection(pathSlug, topicSlug);
  const dir = path.join(CONTENT_DIR, pathSlug, topicSlug);
  return markdownFiles(dir)
    .map((name) => `content/${pathSlug}/${topicSlug}/${name}`)
    .filter((file) => file !== section?.file);
}

function docSlug(file: string): string {
  return path.posix.basename(file, ".md");
}

/** Writer-only docs (e.g. game design notes) as pages: /<path>/<topic>/docs/<doc> */
export function getWriterDocSlugs(pathSlug: string, topicSlug: string): string[] {
  return getWriterDocs(pathSlug, topicSlug).map(docSlug);
}

export async function getWriterDoc(pathSlug: string, topicSlug: string, doc: string): Promise<ContentDoc> {
  const file = getWriterDocs(pathSlug, topicSlug).find((f) => docSlug(f) === doc);
  if (!file) throw new Error(`No writer doc ${doc} in content/${pathSlug}/${topicSlug}`);
  const src = readSource(path.join(CONTENT_DIR, contentRelative(file) as string));
  const h1 = /^#\s+(.+)$/m.exec(src.body)?.[1]?.trim();
  return toDoc(src, h1 ?? doc);
}

export interface SectionInfo {
  /** Site route of the page showing this file */
  page: string;
  file: string;
  path: string;
  title: string;
  authorId?: string;
}

/**
 * Every reviewable page and who owns it. Writer docs belong to the author of
 * the section they sit beside. Used by the review API for permissions and
 * the inbox.
 */
export function getSectionIndex(): SectionInfo[] {
  const out: SectionInfo[] = [];
  for (const pathSlug of getPathSlugs()) {
    const home = readSource(path.join(CONTENT_DIR, pathSlug, "home.md"));
    out.push({
      page: `/${pathSlug}`,
      file: home.file,
      path: pathSlug,
      title: isPlaceholderTitle(home.frontmatter.title) ? (PATH_LABELS[pathSlug] ?? pathSlug) : (home.frontmatter.title as string),
      authorId: resolveAuthor(home.frontmatter.author)?.id,
    });
    for (const topicSlug of getTopicSlugs(pathSlug)) {
      const src = findSection(pathSlug, topicSlug) as SourceFile;
      const authorId = resolveAuthor(src.frontmatter.author)?.id;
      const title = isPlaceholderTitle(src.frontmatter.title) ? "Untitled topic (in progress)" : (src.frontmatter.title as string);
      const page = `/${pathSlug}/${topicSlug}`;
      out.push({ page, file: src.file, path: pathSlug, title, authorId });
      for (const file of getWriterDocs(pathSlug, topicSlug)) {
        out.push({ page: `${page}/docs/${docSlug(file)}`, file, path: pathSlug, title: `${title} (writer doc)`, authorId });
      }
    }
  }
  return out;
}

/** `content/a/b.md` → `a/b.md`, or undefined if the path leaves content/ or isn't markdown. */
function contentRelative(file: string): string | undefined {
  if (!file.startsWith("content/") || !file.endsWith(".md")) return undefined;
  const rel = path.posix.normalize(file.slice("content/".length));
  return rel.startsWith("..") || path.posix.isAbsolute(rel) ? undefined : rel;
}

/** Read a content file's current text from disk (writer build only, for "Edit source"). */
export function readContentFile(file: string): string | undefined {
  const rel = contentRelative(file);
  if (!rel) return undefined;
  // Joined from CONTENT_DIR inline so the bundler only traces content/.
  const abs = path.join(CONTENT_DIR, rel);
  return fs.existsSync(abs) ? fs.readFileSync(abs, "utf8") : undefined;
}

/** Overwrite a content file (local development only: stands in for a GitHub commit). */
export function writeContentFile(file: string, text: string): void {
  const rel = contentRelative(file);
  if (!rel) throw new Error("Not a content file");
  fs.writeFileSync(path.join(CONTENT_DIR, rel), text, "utf8");
}

export function getNavTree(): NavPath[] {
  return getPathSlugs().map((slug) => ({
    slug,
    label: PATH_LABELS[slug] ?? slug,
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
