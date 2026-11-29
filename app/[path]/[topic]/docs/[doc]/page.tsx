import { notFound } from "next/navigation";
import { Article } from "@/components/Article";
import { Breadcrumb, PageToc, ReviewPanelSlot } from "@/components/PageParts";
import { WRITER_MODE } from "@/lib/flags";
import {
  PATH_LABELS,
  getPathSlugs,
  getTopic,
  getTopicSlugs,
  getWriterDoc,
  getWriterDocSlugs,
} from "@/lib/content";

/** Writer-only docs (design notes beside a section). Never generated in the public build. */
export function generateStaticParams() {
  if (!WRITER_MODE) return [];
  return getPathSlugs().flatMap((path) =>
    getTopicSlugs(path).flatMap((topic) =>
      getWriterDocSlugs(path, topic).map((doc) => ({ path, topic, doc })),
    ),
  );
}

export const dynamicParams = false;

export default async function WriterDocPage({
  params,
}: {
  params: Promise<{ path: string; topic: string; doc: string }>;
}) {
  const { path: pathSlug, topic: topicSlug, doc } = await params;
  if (
    !WRITER_MODE ||
    !getPathSlugs().includes(pathSlug) ||
    !getTopicSlugs(pathSlug).includes(topicSlug) ||
    !getWriterDocSlugs(pathSlug, topicSlug).includes(doc)
  ) {
    notFound();
  }

  const section = await getTopic(pathSlug, topicSlug);
  const page = await getWriterDoc(pathSlug, topicSlug, doc);
  const href = `/${pathSlug}/${topicSlug}/docs/${doc}`;

  return (
    <div className="page">
      <article className="page-main">
        <Breadcrumb
          items={[
            { href: "/", label: "Home" },
            { href: `/${pathSlug}`, label: PATH_LABELS[pathSlug] ?? pathSlug },
            { href: `/${pathSlug}/${topicSlug}`, label: section.title },
            { label: "Writer doc" },
          ]}
        />
        <header className="page-header">
          <h1>{page.title}</h1>
          <p className="page-meta">
            <span className="status-label">Writer doc: not on the public site</span>
          </p>
        </header>
        <Article
          html={page.contentHtml}
          pageKey={href}
          review={{ page: href, file: page.file, sha: page.sha, path: pathSlug, authorId: section.author?.id }}
        />
      </article>
      <aside className="page-aside">
        <PageToc toc={page.toc} />
        <ReviewPanelSlot />
      </aside>
    </div>
  );
}
