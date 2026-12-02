import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { getNavTree, getPathHome, getTopic } from "@/lib/content";
import { COPY } from "@/lib/copy";
import { getWorld, getWorldMeta, orderPaths, sourceHtml } from "@/lib/world";

export const metadata: Metadata = {
  title: COPY.aboutLink,
  description: "Every source behind the four worlds, and how each page declares its use of AI.",
};

function aiUse(text: string | undefined): string {
  const t = text?.trim();
  if (!t || /^none$/i.test(t)) return "None declared.";
  return t;
}

export default async function AboutPage() {
  const nav = getNavTree();
  const worlds = await Promise.all(
    orderPaths(nav.map((p) => p.slug)).map(async (slug) => {
      const path = nav.find((p) => p.slug === slug);
      const meta = getWorldMeta(slug, path?.label);
      const home = await getPathHome(slug);
      const topics = await Promise.all(
        (path?.topics ?? []).filter((t) => !t.isPlaceholder).map(async (t) => ({ ...t, doc: await getTopic(slug, t.slug) })),
      );
      return { slug, meta, world: getWorld(slug), home, topics };
    }),
  );

  return (
    <>
      <SiteHeader />
      <main id="main" className="wrap about">
        <header className="page-head">
          <h1 className="page-title">{COPY.aboutLink}</h1>
          <p className="measure">
            Every number on a world page links to a source on that page. This page collects them all, world by world,
            followed by each page&apos;s own declaration of how generative AI was used to write it. Sources for a topic
            are listed at the end of that topic.
          </p>
        </header>

        {worlds.map(({ slug, meta, world, home, topics }) => (
          <section key={slug} className="world-section about-world" style={{ "--accent": meta.accent } as CSSProperties} aria-labelledby={`about-${slug}`}>
            <h2 id={`about-${slug}`} className="section-title">
              World {meta.number}: {meta.city} · {meta.label}
            </h2>
            <h3 className="small-title">Sources</h3>
            {world && world.sources.length > 0 ? (
              <ol className="sources">
                {world.sources.map((s, i) => (
                  <li key={i} dangerouslySetInnerHTML={{ __html: sourceHtml(s) }} />
                ))}
              </ol>
            ) : (
              <p className="muted">No world sources yet.</p>
            )}
            <h3 className="small-title">AI use</h3>
            <dl className="ai-use">
              <div>
                <dt>
                  <Link href={`/${slug}`}>World page ({meta.label})</Link>
                </dt>
                <dd>{home.isPlaceholder ? "Not written yet." : aiUse(home.frontmatter.ai_use)}</dd>
              </div>
              {world?.draft_by && (
                <div>
                  <dt>World data (world.yaml)</dt>
                  <dd>Drafted by {world.draft_by}; the path lead reviews and edits it.</dd>
                </div>
              )}
              {topics.map((t) => (
                <div key={t.slug}>
                  <dt>
                    <Link href={`/${slug}/${t.slug}`}>{t.title}</Link>
                  </dt>
                  <dd>{aiUse(t.doc.frontmatter.ai_use)}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </main>
    </>
  );
}
