"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { useProgress } from "@/lib/progress";

export interface ScoreWorld {
  slug: string;
  city: string;
  label: string;
  accent: string;
}

const PLACES = ["1st", "2nd", "3rd", "4th"];

/**
 * "Which world am I?": your four fit-check scores side by side. Once you've taken at
 * least two, they're ranked into a podium.
 */
export function WhichWorld({ worlds }: { worlds: ScoreWorld[] }) {
  const { fit } = useProgress();
  const taken = worlds.filter((w) => fit[w.slug] !== undefined);
  const ranked = [...taken].sort((a, b) => (fit[b.slug] ?? 0) - (fit[a.slug] ?? 0));

  return (
    <>
      {ranked.length >= 2 && (
        <ol className="podium" aria-label="Your podium">
          {ranked.slice(0, 3).map((w, i) => (
            <li key={w.slug} className={`podium-step podium-${i + 1}`} style={{ "--accent": w.accent } as CSSProperties}>
              <span className="podium-place">{PLACES[i]}</span>
              <span className="podium-city">{w.city}</span>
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
              <span className="fit-score-city">{w.city}</span>
              <span className="fit-score-label">{w.label}</span>
              {score !== undefined ? (
                <>
                  <span className="fit-score-n">{score}%</span>
                  <span className="fit-bar" aria-hidden="true">
                    <span style={{ width: `${score}%` }} />
                  </span>
                  <Link href={`/${w.slug}#fit`}>Retake the {w.city} fit check</Link>
                </>
              ) : (
                <Link href={`/${w.slug}#fit`}>Take the {w.city} fit check</Link>
              )}
            </li>
          );
        })}
      </ul>
      <p className="note">
        {taken.length === 0
          ? "No scores yet. Take a fit check in any world and your score shows up here."
          : `${taken.length} of ${worlds.length} fit checks taken. A fun self-check, not a validated test.`}
      </p>
    </>
  );
}
