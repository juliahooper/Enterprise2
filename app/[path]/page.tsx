import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { Article } from "@/components/Article";
import { CheckpointGrid } from "@/components/CheckpointGrid";
import { CityBanner } from "@/components/CityBanner";
import { FitCheck } from "@/components/FitCheck";
import { AuthorTag } from "@/components/PageParts";
import { FinishLine, PreRace } from "@/components/RaceQuestions";
import { SiteHeader } from "@/components/SiteHeader";
import {
  DraftTag,
  GhostLaps,
  ImagineBox,
  RacerProfile,
  Section,
  SourcesList,
  WhatThisRoadIs,
} from "@/components/WorldParts";
import { getNavTree, getPathHome, getPathSlugs } from "@/lib/content";
import { COPY, FIT_ROAD, VOCAB } from "@/lib/copy";
import { isBlank, parseAnecdotes, parseQuestions, splitHomeSections } from "@/lib/homeSections";
import { citeHtml, escapeHtml, getCheckpoints, getWorld, getWorldMeta } from "@/lib/world";

export function generateStaticParams() {
  return getPathSlugs().map((path) => ({ path }));
}

export async function generateMetadata({ params }: { params: Promise<{ path: string }> }): Promise<Metadata> {
  const { path } = await params;
  const nav = getNavTree().find((p) => p.slug === path);
  if (!nav) return {};
  const meta = getWorldMeta(path, nav.label);
  return { title: `${meta.label}: World ${meta.number}, ${meta.city}`, description: meta.tagline || undefined };
}

export default async function WorldPage({ params }: { params: Promise<{ path: string }> }) {
  const { path: pathSlug } = await params;
  const navPath = getNavTree().find((p) => p.slug === pathSlug);
  if (!navPath) notFound();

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
    ...sections.other.map((s) => `<h3 id="${escapeHtml(s.id)}">${escapeHtml(s.title)}</h3>${s.html}`),
  ].join("");

  const style = { "--accent": meta.accent } as CSSProperties;

  return (
    <>
      <SiteHeader />
      <main id="main" className="world" data-world={pathSlug} style={style}>
        <CityBanner
          variant="home"
          world={meta}
          eyebrow={
            <>
              {VOCAB.world} {meta.number} · {meta.city}
            </>
          }
          title={meta.label}
        >
          {meta.tagline && <p className="banner-tagline">{meta.tagline}</p>}
        </CityBanner>

        <div className="wrap">
          <DraftTag draftBy={world?.draft_by} />

          <Section id="checkpoints" title={COPY.chooseCheckpoint} className="is-feature">
            <p className="section-lead">{COPY.chooseCheckpointLead}</p>
            <CheckpointGrid path={pathSlug} checkpoints={checkpoints} />
            {extra.length > 0 && (
              <div className="more-checkpoints">
                <h3 className="small-title">{COPY.moreCheckpoints}</h3>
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

          {world && (world.what.length > 0 || world.facts.length > 0) && <WhatThisRoadIs world={world} />}

          {world && (world.imagine.length > 0 || world.racer_profile) && (
            <div className="pair">
              {world.imagine.length > 0 && (
                <Section id="imagine" title={COPY.imagineYourself}>
                  <ImagineBox lines={world.imagine} />
                </Section>
              )}
              {world.racer_profile && (
                <Section id="racer" title={COPY.racerProfile}>
                  <RacerProfile profile={world.racer_profile} />
                </Section>
              )}
            </div>
          )}

          <Section id="prerace" title={VOCAB.beforeYouRace}>
            {pre.items.length > 0 || !isBlank(pre.before) ? (
              <PreRace path={pathSlug} set={pre} />
            ) : (
              <p className="muted">{COPY.preRaceEmpty}</p>
            )}
          </Section>

          {world?.fit_check && (
            <Section id="fit" title={VOCAB.fitCheck}>
              <FitCheck
                path={pathSlug}
                road={FIT_ROAD[pathSlug] ?? meta.label.toLowerCase()}
                basisHtml={citeHtml(world.fit_check.basis)}
                questions={world.fit_check.questions}
                results={world.fit_check.results}
              />
            </Section>
          )}

          <GhostLaps anecdotes={anecdotes} extraHtml={anecdoteFallback} />

          <Section id="finish" title={VOCAB.finishLine}>
            <FinishLine
              path={pathSlug}
              topics={checkpoints.map((c) => c.slug)}
              reflection={reflection}
              preQuestions={pre.items}
            />
          </Section>

          {moreHtml && (
            <Section id="more" title={COPY.moreFromLead}>
              <Article html={moreHtml} pageKey={`/${pathSlug}`} />
            </Section>
          )}

          <SourcesList sources={world?.sources ?? []} />

          {!home.isPlaceholder && (
            <footer className="page-credit">
              <p>
                Path home page by <AuthorTag author={home.author} raw={home.frontmatter.author} />
              </p>
              {home.frontmatter.ai_use && home.frontmatter.ai_use !== "none" && (
                <p>
                  <span className="muted">AI use:</span> {home.frontmatter.ai_use}
                </p>
              )}
            </footer>
          )}
        </div>
      </main>
    </>
  );
}
