import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment, type CSSProperties, type ReactNode } from "react";
import { Article } from "@/components/Article";
import { CheckpointGrid, TopicTabs } from "@/components/CheckpointGrid";
import { CityBanner } from "@/components/CityBanner";
import { FitCheck } from "@/components/FitCheck";
import { AuthorTag } from "@/components/PageParts";
import { FinishLine, PreRace } from "@/components/RaceQuestions";
import { SiteHeader } from "@/components/SiteHeader";
import { DraftTag, ImagineBox, Overview, RacerProfile, Section, SourcesList, StoryCards } from "@/components/WorldParts";
import { getNavTree, getPathHome, getPathSlugs } from "@/lib/content";
import { fill } from "@/lib/fill";
import { isBlank, parseAnecdotes, parseQuestions, splitHomeSections } from "@/lib/homeSections";
import { getSiteText, type PathSectionId } from "@/lib/siteText";
import { citeHtml, escapeHtml, getCheckpoints, getWorld, getWorldMeta } from "@/lib/world";

/** Sections drawn on the race line, from the start to the finish. */
const ON_ROUTE = new Set<PathSectionId>(["before_you_read", "overview", "imagine_yourself", "topics", "quiz", "finish_line"]);

export function generateStaticParams() {
  return getPathSlugs().map((path) => ({ path }));
}

export async function generateMetadata({ params }: { params: Promise<{ path: string }> }): Promise<Metadata> {
  const { path } = await params;
  const nav = getNavTree().find((p) => p.slug === path);
  if (!nav) return {};
  const meta = getWorldMeta(path, nav.label);
  return { title: `${meta.label} · ${meta.city}`, description: meta.tagline || undefined };
}

/**
 * A path page. Its headings and standard text come from content/_site/path-page.yaml,
 * which also sets the order of the sections; the path's own words come from
 * content/<path>/world.yaml and content/<path>/home.md.
 */
export default async function WorldPage({ params }: { params: Promise<{ path: string }> }) {
  const { path: pathSlug } = await params;
  const navPath = getNavTree().find((p) => p.slug === pathSlug);
  if (!navPath) notFound();

  const t = getSiteText().pathPage;
  const home = await getPathHome(pathSlug);
  const world = getWorld(pathSlug);
  const meta = getWorldMeta(pathSlug, navPath.label);
  const { checkpoints, extra } = getCheckpoints(pathSlug);

  const sections = splitHomeSections(home.contentHtml);
  const pre = parseQuestions(sections.preReading?.html ?? "");
  const reflection = parseQuestions(sections.reflection?.html ?? "");
  const anecdotes = parseAnecdotes(sections.anecdotes?.html ?? "");
  const anecdoteFallback = anecdotes.length === 0 && !isBlank(sections.anecdotes?.html) ? sections.anecdotes?.html : undefined;
  const moreHtml = [
    isBlank(sections.intro) ? "" : sections.intro,
    isBlank(sections.resources?.html) ? "" : (sections.resources?.html ?? ""),
    ...sections.other.map((s) => `<h3 id="${escapeHtml(s.id)}">${escapeHtml(s.title)}</h3>${s.html}`),
  ].join("");

  /** Each section the page can show, keyed by its id in path-page.yaml's `order`. */
  const render: Record<PathSectionId, () => ReactNode> = {
    before_you_read: () => (
      <Section id="before" title={t.before_you_read.title}>
        {pre.items.length > 0 || !isBlank(pre.before) ? (
          <PreRace set={pre} />
        ) : (
          <p className="muted">{t.before_you_read.empty}</p>
        )}
      </Section>
    ),

    overview: () =>
      world && world.what.length > 0 ? (
        <Section id="overview" title={t.overview.title}>
          <Overview world={world} />
        </Section>
      ) : null,

    imagine_yourself: () =>
      world && (world.imagine.length > 0 || world.racer_profile) ? (
        <div className="pair">
          {world.imagine.length > 0 && (
            <Section id="imagine" title={t.imagine_yourself.title}>
              <ImagineBox lines={world.imagine} />
            </Section>
          )}
          {world.racer_profile && (
            <Section id="profile" title={t.imagine_yourself.profile_title}>
              <RacerProfile profile={world.racer_profile} />
            </Section>
          )}
        </div>
      ) : null,

    topics: () => (
      <Section id="topics" title={t.topics.title} className="is-feature">
        <p className="section-lead">{fill(t.topics.lead, { count: checkpoints.length })}</p>
        <CheckpointGrid path={pathSlug} checkpoints={checkpoints} />
        {extra.length > 0 && (
          <div className="more-checkpoints">
            <h3 className="small-title">{t.topics.more}</h3>
            <ul>
              {extra.map((c) => (
                <li key={c.slug}>
                  <Link href={c.href} className={c.isPlaceholder ? "placeholder" : undefined}>
                    {c.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Section>
    ),

    quiz: () =>
      world?.fit_check ? (
        <Section id="quiz" title={t.quiz.title}>
          <FitCheck
            path={pathSlug}
            pathName={meta.label}
            basisHtml={citeHtml(world.fit_check.basis)}
            questions={world.fit_check.questions}
            results={world.fit_check.results}
          />
        </Section>
      ) : null,

    finish_line: () => (
      <Section id="finish" title={t.finish_line.title}>
        <FinishLine
          path={pathSlug}
          topics={checkpoints.map((c) => c.slug)}
          reflection={reflection}
        />
      </Section>
    ),

    additional_resources: () => (
      <Section id="resources" title={t.additional_resources.title}>
        {anecdotes.length === 0 && !anecdoteFallback && !moreHtml && (
          <p className="muted">{t.additional_resources.empty}</p>
        )}
        {(anecdotes.length > 0 || anecdoteFallback) && (
          <>
            <h3 className="small-title">{t.additional_resources.stories_title}</h3>
            {anecdotes.length > 0 && <StoryCards anecdotes={anecdotes} />}
            {anecdoteFallback && <div className="prose measure" dangerouslySetInnerHTML={{ __html: anecdoteFallback }} />}
          </>
        )}
        {moreHtml && <Article html={moreHtml} pageKey={`/${pathSlug}`} />}
      </Section>
    ),

    sources: () => <SourcesList sources={world?.sources ?? []} title={t.sources.title} empty={t.sources.empty} />,
  };

  const style = { "--accent": meta.accent } as CSSProperties;

  // The sections on the "race line" (a kerb down the left that runs from the first of them to the
  // finish); additional resources and sources sit after the finish, off the line.
  const blocks = t.order.map((id) => ({ id, node: render[id]() })).filter((b) => b.node);
  const legs = blocks.filter((b) => ON_ROUTE.has(b.id)).map((b) => b.id);

  return (
    <>
      <SiteHeader backOnly />
      <main id="main" className="world" data-world={pathSlug} style={style}>
        <CityBanner
          variant="home"
          world={meta}
          eyebrow={fill(t.eyebrow, { number: meta.number, city: meta.city })}
          title={meta.label}
        >
          {meta.tagline && <p className="world-tagline">{meta.tagline}</p>}
        </CityBanner>

        <div className="wrap">
          <TopicTabs path={pathSlug} checkpoints={checkpoints} label={t.topics.title} />
          <DraftTag draftBy={world?.draft_by} label={t.draft_tag} />

          {blocks.map(({ id, node }) =>
            ON_ROUTE.has(id) ? (
              <div
                key={id}
                className={["leg", id === legs[0] ? "is-start" : "", id === legs.at(-1) ? "is-finish" : ""].filter(Boolean).join(" ")}
              >
                {node}
              </div>
            ) : (
              <Fragment key={id}>{node}</Fragment>
            ),
          )}

          {!home.isPlaceholder && (
            <footer className="page-credit">
              <p>
                {t.credit} <AuthorTag author={home.author} raw={home.frontmatter.author} />
              </p>
              {home.frontmatter.ai_use && home.frontmatter.ai_use !== "none" && (
                <p>
                  <span className="muted">{t.ai_use}</span> {home.frontmatter.ai_use}
                </p>
              )}
            </footer>
          )}
        </div>
      </main>
    </>
  );
}
