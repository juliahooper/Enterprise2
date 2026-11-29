import { notFound } from "next/navigation";
import { Article } from "@/components/Article";
import {
  AuthorTag,
  Breadcrumb,
  EmptySection,
  PageToc,
  PrevNext,
  StatusLabel,
} from "@/components/PageParts";
import { PATH_LABELS, getPathSlugs, getTopic, getTopicSlugs } from "@/lib/content";

export function generateStaticParams() {
  return getPathSlugs().flatMap((path) =>
    getTopicSlugs(path).map((topic) => ({ path, topic })),
  );
}

export default async function TopicPage({
  params,
}: {
  params: Promise<{ path: string; topic: string }>;
}) {
  const { path: pathSlug, topic: topicSlug } = await params;

  if (!getPathSlugs().includes(pathSlug) || !getTopicSlugs(pathSlug).includes(topicSlug)) {
    notFound();
  }

  const topic = await getTopic(pathSlug, topicSlug);
  const href = `/${pathSlug}/${topicSlug}`;
  const pathLabel = PATH_LABELS[pathSlug] ?? pathSlug;

  return (
    <div className="page">
      <article className="page-main">
        <Breadcrumb
          items={[
            { href: "/", label: "Home" },
            { href: `/${pathSlug}`, label: pathLabel },
            { label: topic.title },
          ]}
        />
        <header className="page-header">
          <h1>{topic.title}</h1>
          <p className="page-meta">
            <AuthorTag author={topic.author} raw={topic.frontmatter.author} />
            <StatusLabel status={topic.frontmatter.status} />
          </p>
        </header>

        {topic.isEmpty ? <EmptySection /> : <Article html={topic.contentHtml} pageKey={href} />}

        <PrevNext href={href} />
      </article>
      <aside className="page-aside">
        <PageToc toc={topic.toc} />
      </aside>
    </div>
  );
}
