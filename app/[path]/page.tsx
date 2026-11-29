import Link from "next/link";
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
import { getNavTree, getPathHome, getPathSlugs } from "@/lib/content";

export function generateStaticParams() {
  return getPathSlugs().map((path) => ({ path }));
}

export default async function PathPage({
  params,
}: {
  params: Promise<{ path: string }>;
}) {
  const { path: pathSlug } = await params;
  const navPath = getNavTree().find((p) => p.slug === pathSlug);
  if (!navPath) notFound();

  const home = await getPathHome(pathSlug);
  const href = `/${pathSlug}`;

  return (
    <div className="page">
      <article className="page-main">
        <Breadcrumb items={[{ href: "/", label: "Home" }, { label: navPath.label }]} />
        <header className="page-header">
          <h1>{home.title}</h1>
          <p className="page-meta">
            {!home.isPlaceholder && <AuthorTag author={home.author} raw={home.frontmatter.author} />}
            <StatusLabel status={home.frontmatter.status} />
          </p>
        </header>

        {home.isEmpty ? <EmptySection /> : <Article html={home.contentHtml} pageKey={href} />}

        <h2 id="topics">Topics on this path</h2>
        <ol className="topic-list">
          {navPath.topics.map((t) => (
            <li key={t.slug}>
              <Link href={`${href}/${t.slug}`} className={t.isPlaceholder ? "placeholder" : undefined}>
                {t.title}
              </Link>
            </li>
          ))}
        </ol>

        <PrevNext href={href} />
      </article>
      <aside className="page-aside">
        <PageToc toc={[...home.toc, { depth: 2, id: "topics", text: "Topics on this path" }]} />
      </aside>
    </div>
  );
}
