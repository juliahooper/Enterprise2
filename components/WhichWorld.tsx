"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { fill } from "@/lib/fill";
import { useProgress } from "@/lib/progress";
import { useSiteText } from "./SiteText";

export interface ScoreWorld {
  slug: string;
  city: string;
  label: string;
  accent: string;
}

/**
 * The home page quiz panel: your four path-quiz scores side by side. Once you've taken
 * at least two, they're ranked into a podium.
 */
export function WhichWorld({ worlds }: { worlds: ScoreWorld[] }) {
  const { fit } = useProgress();
  const t = useSiteText().home.quiz;
  const taken = worlds.filter((w) => fit[w.slug] !== undefined);
  const ranked = [...taken].sort((a, b) => (fit[b.slug] ?? 0) - (fit[a.slug] ?? 0));

  return (
    <>
      {ranked.length >= 2 && (
        <ol className="podium" aria-label={t.podium_label}>
          {ranked.slice(0, 3).map((w, i) => (
            <li key={w.slug} className={`podium-step podium-${i + 1}`} style={{ "--accent": w.accent } as CSSProperties}>
              <span className="podium-place">{t.places[i]}</span>
              <span className="podium-city">{w.label}</span>
              <span className="podium-score">{fit[w.slug]}%</span>
            </li>
          ))}
        </ol>
      )}
      <ul className="fit-scores" role="list">
        {worlds.map((w) => {
          const score = fit[w.slug];
          return (
            <li key={w.slug} className="pbx fit-score-card" style={{ "--accent": w.accent } as CSSProperties}>
              <span className="fit-score-city">{w.label}</span>
              <span className="fit-score-label">{w.city}</span>
              {score !== undefined ? (
                <>
                  <span className="fit-score-n">{score}%</span>
                  <span className="fit-bar" aria-hidden="true">
                    <span style={{ width: `${score}%` }} />
                  </span>
                  <Link href={`/${w.slug}#quiz`}>{fill(t.retake, { city: w.city, path: w.label })}</Link>
                </>
              ) : (
                <Link href={`/${w.slug}#quiz`}>{fill(t.take, { city: w.city, path: w.label })}</Link>
              )}
            </li>
          );
        })}
      </ul>
      <p className="note">
        {taken.length === 0 ? t.no_scores : fill(t.some_scores, { taken: taken.length, total: worlds.length })}
      </p>
    </>
  );
}
