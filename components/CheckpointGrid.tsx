"use client";

import Link from "next/link";
import { fill } from "@/lib/fill";
import { COINS, isCleared, topicKey, useProgress, type Progress } from "@/lib/progress";
import type { Checkpoint } from "@/lib/world";
import { useSiteText } from "./SiteText";

const MAX_COINS = COINS.visit + COINS.game;

function coinsEarned(p: Progress, path: string, topic: string): number {
  const key = topicKey(path, topic);
  return (p.awarded[`visit:${key}`] ? COINS.visit : 0) + (p.awarded[`game:${key}`] ? COINS.game : 0);
}

function Flag() {
  return (
    <svg viewBox="0 0 8 8" width="16" height="16" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="1" y="0" width="1" height="8" fill="#FFFDF7" />
      <rect x="2" y="0" width="5" height="4" fill="#FFD23F" />
      <rect x="3" y="1" width="1" height="1" fill="#0B0820" />
      <rect x="5" y="1" width="1" height="1" fill="#0B0820" />
      <rect x="4" y="2" width="1" height="1" fill="#0B0820" />
      <rect x="6" y="2" width="1" height="1" fill="#0B0820" />
      <rect x="3" y="3" width="1" height="1" fill="#0B0820" />
      <rect x="5" y="3" width="1" height="1" fill="#0B0820" />
    </svg>
  );
}

/** The path page's topic list: one big link per topic, icon left, details right. */
export function CheckpointGrid({ path, checkpoints }: { path: string; checkpoints: Checkpoint[] }) {
  const progress = useProgress();
  const t = useSiteText().pathPage.topics;
  return (
    <ul className="checkpoints" role="list">
      {checkpoints.map((c) => {
        const cleared = isCleared(progress, path, c.slug);
        const earned = coinsEarned(progress, path, c.slug);
        const coins = fill(t.coins, { earned, max: MAX_COINS });
        const label = fill(t.label, { n: c.n });
        const game = c.game || t.activity_coming_soon;
        const status = cleared ? `, ${t.completed}` : earned > 0 ? `, ${coins}` : "";
        return (
          <li key={c.slug}>
            <Link
              href={c.href}
              className={`checkpoint${c.isPlaceholder ? " is-placeholder" : ""}${cleared ? " is-cleared" : ""}`}
              aria-label={`${label}: ${c.title}, ${game}${status}`}
            >
              {/* Decorative: the link's name already says what the topic is. */}
              <img className="checkpoint-icon pixelated" src={c.icon} width={160} height={160} alt="" />
              <span className="checkpoint-text">
                <span className="checkpoint-n">{label}</span>
                <span className="checkpoint-title">{c.title}</span>
                <span className="checkpoint-game">{game}</span>
                <span className="checkpoint-foot">
                  <span className="checkpoint-race">
                    {t.open} <span aria-hidden="true">▶</span>
                  </span>
                  {cleared ? (
                    <span className="checkpoint-status is-cleared">
                      <Flag /> {t.completed}
                    </span>
                  ) : earned > 0 ? (
                    <span className="checkpoint-status">{coins}</span>
                  ) : null}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
