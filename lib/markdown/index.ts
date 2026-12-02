import rehypeKatex from "rehype-katex";
import rehypeRaw from "rehype-raw";
import rehypeSanitize, { defaultSchema, type Options as SanitizeSchema } from "rehype-sanitize";
import rehypeSlug from "rehype-slug";
import rehypeStringify from "rehype-stringify";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";
import { maskCurrency } from "./currency";
import {
  rehypeCollectToc,
  rehypeDropEmptySections,
  rehypeDropLeadingTitle,
  rehypeInteractives,
  rehypeLinksAndTables,
  rehypeMermaid,
  rehypeRestoreCurrency,
  rehypeStripNotes,
  type TocItem,
} from "./plugins";

export type { TocItem } from "./plugins";

declare module "vfile" {
  interface DataMap {
    toc: TocItem[];
    isEmpty: boolean;
  }
}

export interface RenderOptions {
  /** Page title; a matching leading `# Title` in the body is dropped. */
  title?: string;
  /** Games built for this page: placed into the "Interactive Element" section (or at `<!-- interactive: id -->`). */
  interactives?: Array<{ id: string; title: string }>;
}

export interface RenderResult {
  html: string;
  toc: TocItem[];
  /** True when the body has nothing but template placeholders. */
  isEmpty: boolean;
}

const attrs = defaultSchema.attributes ?? {};

/** GitHub-style sanitising, plus the few extra elements our plugins emit. */
const schema: SanitizeSchema = {
  ...defaultSchema,
  attributes: {
    ...attrs,
    div: [...(attrs.div ?? []), ["className", "interactive-slot"], "dataInteractive"],
    code: [["className", /^language-./, "math-inline", "math-display"]],
  },
};

export async function renderMarkdown(source: string, options: RenderOptions = {}): Promise<RenderResult> {
  const file = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkMath)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeRestoreCurrency)
    .use(rehypeStripNotes)
    .use(rehypeDropLeadingTitle, { title: options.title })
    .use(rehypeInteractives, { games: options.interactives ?? [] })
    .use(rehypeDropEmptySections)
    .use(rehypeSanitize, schema)
    .use(rehypeKatex)
    .use(rehypeMermaid)
    .use(rehypeSlug)
    .use(rehypeLinksAndTables)
    .use(rehypeCollectToc)
    .use(rehypeStringify)
    .process(maskCurrency(source));

  return {
    html: String(file),
    toc: file.data.toc ?? [],
    isEmpty: file.data.isEmpty ?? false,
  };
}
