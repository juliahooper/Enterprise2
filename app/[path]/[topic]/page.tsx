import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { Article } from "@/components/Article";
import { CityBanner } from "@/components/CityBanner";
import { LapBar } from "@/components/LapBar";
import { MarkVisited } from "@/components/MarkVisited";
import { AuthorTag, EmptySection } from "@/components/PageParts";
import { SiteHeader } from "@/components/SiteHeader";
import { getNavTree, getPathSlugs, getTopic, getTopicSlugs } from "@/lib/content";
import { fill } from "@/lib/fill";
import { lapItems } from "@/lib/lapLabels";
import { readMinutes } from "@/lib/readTime";
import { getSiteText } from "@/lib/siteText";
import { getCheckpoints, getWorldMeta } from "@/lib/world";

export function generateStaticParams() {
  return getPathSlugs().flatMap((path) => getTopicSlugs(path).map((topic) => ({ path, topic })));
}

type Params = { params: Promise<{ path: string; topic: string }> };

function exists(pathSlug: string, topicSlug: string): boolean {
  return getPathSlugs().includes(pathSlug) && getTopicSlugs(pathSlug).includes(topicSlug);
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { path, topic } = await params;
  if (!exists(path, topic)) return {};
  const doc = await getTopic(path, topic);
  const meta = getWorldMeta(path);
  return { title: `${doc.title} · ${meta.city}` };
}

export default async function TopicPage({ params }: Params) {
  const { path: pathSlug, topic: topicSlug } = await params;
  if (!exists(pathSlug, topicSlug)) notFound();

  const topic = await getTopic(pathSlug, topicSlug);
  const navPath = getNavTree().find((p) => p.slug === pathSlug);
  const meta = getWorldMeta(pathSlug, navPath?.label);
  const { checkpoints, extra } = getCheckpoints(pathSlug);
  const all = [...checkpoints, ...extra];
  const here = all.find((c) => c.slug === topicSlug);
  const i = checkpoints.findIndex((c) => c.slug === topicSlug);
  const next = i >= 0 ? checkpoints[i + 1] : undefined;
  const isLast = i === checkpoints.length - 1;

  const href = `/${pathSlug}/${topicSlug}`;
  const authorName = topic.author?.name ?? topic.frontmatter.author?.replace(/\(.*?\)/g, "").trim();
  const showAuthor = !!authorName && !/^your name$/i.test(authorName);
  const minutes = readMinutes(topic.contentHtml);
  const hasGame = topic.interactives.length > 0;
  const style = { "--accent": meta.accent } as CSSProperties;
  const t = getSiteText().topicPage;
  const eyebrow = fill(i >= 0 ? t.eyebrow : t.eyebrow_extra, {
    city: meta.city,
    n: here?.n ?? "?",
    total: checkpoints.length,
  });

  return (
    <>
      <SiteHeader back={{ href: `/${pathSlug}`, label: meta.city }} />
      <main id="main" className="topic" data-world={pathSlug} style={style}>
        <MarkVisited path={pathSlug} topic={topicSlug} />
        <CityBanner
          variant="topic"
          world={meta}
          eyebrow={eyebrow}
          title={topic.title}
        >
          {!topic.isEmpty && (
            <p className="banner-meta">
              {showAuthor && <>{fill(t.by, { name: authorName })} · </>}
              {fill(t.read_time, { minutes })}
              {hasGame ? t.activity_time : ""}
            </p>
          )}
        </CityBanner>

        <div className="topic-lap">
          <LapBar items={lapItems(topic.toc)} />
        </div>

        <div className="wrap topic-body">
          {topic.isEmpty ? (
            <EmptySection text={t.empty} />
          ) : (
            <Article
              html={topic.contentHtml}
              pageKey={href}
              interactives={topic.interactives}
              checkpoint={{ path: pathSlug, topic: topicSlug }}
            />
          )}

          <nav className="checkpoint-nav" aria-label={t.nav_label}>
            <Link href={`/${pathSlug}`} className="back-link">
              <span aria-hidden="true">◀ </span>
              {fill(t.back, { path: meta.label, city: meta.city })}
            </Link>
            {next ? (
              <Link href={next.href} className="pbtn pbtn-primary">
                {fill(t.next, { n: next.n, title: next.title })} <span aria-hidden="true">▶</span>
              </Link>
            ) : isLast ? (
              <Link href={`/${pathSlug}#finish`} className="pbtn pbtn-primary">
                {t.to_finish} <span aria-hidden="true">▶</span>
              </Link>
            ) : null}
          </nav>

          {!topic.isPlaceholder && (
            <footer className="page-credit">
              {showAuthor && (
                <p>
                  {t.written_by} <AuthorTag author={topic.author} raw={topic.frontmatter.author} />
                </p>
              )}
              {topic.frontmatter.ai_use && topic.frontmatter.ai_use !== "none" && (
                <p>
                  <span className="muted">{t.ai_use}</span> {topic.frontmatter.ai_use}
                </p>
              )}
            </footer>
          )}
        </div>
      </main>
    </>
  );
}
