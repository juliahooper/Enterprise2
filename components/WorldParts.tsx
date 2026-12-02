import type { ReactNode } from "react";
import { COPY } from "@/lib/copy";
import type { Anecdote } from "@/lib/homeSections";
import { citeHtml, isPlaceholder, placeholderPrompt, sourceHtml, type World } from "@/lib/world";

/** Inline HTML we built ourselves from escaped world.yaml text (see citeHtml). */
function Rich({ html, as: Tag = "span", className }: { html: string; as?: "span" | "p" | "div"; className?: string }) {
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function Section({
  id,
  title,
  children,
  className,
}: {
  id: string;
  title: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={["world-section", className ?? ""].filter(Boolean).join(" ")} aria-labelledby={`${id}-h`}>
      <h2 id={`${id}-h`} className="section-title">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function WhatThisRoadIs({ world }: { world: World }) {
  return (
    <Section id="what" title={COPY.whatThisRoadIs}>
      <div className="measure">
        {world.what.map((p, i) => (
          <Rich key={i} as="p" html={citeHtml(p)} />
        ))}
      </div>
      {world.facts.length > 0 && (
        <ul className="facts" role="list">
          {world.facts.map((f, i) => (
            <li key={i} className="pbx fact">
              <span className="fact-big">{f.big}</span>
              <Rich className="fact-text" html={citeHtml(f.text)} />
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

export function ImagineBox({ lines }: { lines: string[] }) {
  return (
    <div className="pbx pbx-deep dialogue">
      {lines.map((p, i) => (
        <Rich key={i} as="p" className={i === lines.length - 1 && lines.length > 1 ? "dialogue-last" : undefined} html={citeHtml(p)} />
      ))}
      <span className="dialogue-caret" aria-hidden="true">
        ▼
      </span>
    </div>
  );
}

export function RacerProfile({ profile }: { profile: NonNullable<World["racer_profile"]> }) {
  const noPhoto = isPlaceholder(profile.photo);
  const noName = isPlaceholder(profile.name);
  const noQuote = isPlaceholder(profile.quote);
  return (
    <figure className="pbx racer">
      {noPhoto ? (
        <div className="racer-photo is-placeholder" aria-hidden="true">
          [Photo]
        </div>
      ) : (
        <img className="racer-photo" src={profile.photo} width={120} height={120} alt={noName ? "" : profile.name} />
      )}
      <div className="racer-body">
        <blockquote className="racer-quote">
          {noQuote ? (
            <p>
              <em className="placeholder">[Quote to collect: {placeholderPrompt(profile.quote)}]</em>
            </p>
          ) : (
            <Rich as="p" html={`“${citeHtml(profile.quote)}”`} />
          )}
        </blockquote>
        <figcaption className="racer-name">
          {noName ? <em className="placeholder">[Name]</em> : profile.name}
          {profile.role && (
            <>
              , <Rich html={citeHtml(profile.role)} />
            </>
          )}
        </figcaption>
        {(noName || noQuote) && profile.consent && <p className="note">{profile.consent}</p>}
      </div>
    </figure>
  );
}

export function GhostLaps({ anecdotes, extraHtml }: { anecdotes: Anecdote[]; extraHtml?: string }) {
  return (
    <Section id="ghosts" title="Ghost laps">
      {anecdotes.length === 0 ? (
        <p className="muted">{COPY.ghostLapsEmpty}</p>
      ) : (
        <ul className="ghosts" role="list">
          {anecdotes.map((a, i) => (
            <li key={i} className="pbx ghost">
              <h3 className="ghost-title">{a.title}</h3>
              <div className="ghost-body" dangerouslySetInnerHTML={{ __html: a.bodyHtml }} />
            </li>
          ))}
        </ul>
      )}
      {extraHtml && <div className="prose measure" dangerouslySetInnerHTML={{ __html: extraHtml }} />}
    </Section>
  );
}

export function SourcesList({ sources }: { sources: string[] }) {
  return (
    <Section id="sources" title={COPY.sources}>
      {sources.length === 0 ? (
        <p className="muted">Sources for this world are coming soon.</p>
      ) : (
        <ol className="sources">
          {sources.map((s, i) => (
            <li key={i} id={`src-${i + 1}`} dangerouslySetInnerHTML={{ __html: sourceHtml(s) }} />
          ))}
        </ol>
      )}
    </Section>
  );
}

/** Shown only in development builds, so the team can see which worlds Claude drafted. */
export function DraftTag({ draftBy }: { draftBy?: string }) {
  if (!draftBy || process.env.NODE_ENV === "production") return null;
  return (
    <p className="draft-tag">
      {COPY.draftTag} <span className="muted">(draft_by: {draftBy})</span>
    </p>
  );
}

export { Rich };
