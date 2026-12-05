"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { fill } from "@/lib/fill";
import { isCleared, useProgress } from "@/lib/progress";
import type { Checkpoint } from "@/lib/world";
import { useSiteText } from "./SiteText";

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

/**
 * Each topic's colour, sampled from the city's banner art (`colour` in world.yaml): the topic's
 * card and its tab share it, so the tab menu and the cards below read as one set. Without one,
 * the CSS falls back to the world accent.
 */
function topicStyle(c: Checkpoint): CSSProperties | undefined {
  return c.colour ? ({ "--card": c.colour } as CSSProperties) : undefined;
}

/**
 * The path page's topic list: one coloured card per topic, icon left, details right. Every topic
 * always says Start; "Completed" is added once you have opened the topic.
 * The link's name is its visible text (topic number, title, Start, Completed), so speech
 * input users can say what they see.
 */
export function CheckpointGrid({ path, checkpoints }: { path: string; checkpoints: Checkpoint[] }) {
  const progress = useProgress();
  const t = useSiteText().pathPage.topics;
  return (
    <ul className="checkpoints" role="list">
      {checkpoints.map((c) => {
        const cleared = isCleared(progress, path, c.slug);
        const label = fill(t.label, { n: c.n });
        return (
          <li key={c.slug}>
            <Link
              href={c.href}
              className={`checkpoint${c.isPlaceholder ? " is-placeholder" : ""}${cleared ? " is-cleared" : ""}`}
              style={topicStyle(c)}
            >
              {/* Decorative: the link's text already says what the topic is. */}
              <img className="checkpoint-icon pixelated" src={c.icon} width={160} height={160} alt="" />
              <span className="checkpoint-text">
                <span className="checkpoint-n">{label}</span>{" "}
                <span className="checkpoint-title">{c.title}</span>{" "}
                <span className="checkpoint-foot">
                  <span className="checkpoint-race">
                    {t.open} <span aria-hidden="true">▶</span>
                  </span>{" "}
                  {cleared && (
                    <span className="checkpoint-status is-cleared">
                      <Flag /> {t.completed}
                    </span>
                  )}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The tab menu under the banner: one tab per topic, in its card's colour, linking straight to
 * the topic. A plain navigation list (not an ARIA tablist), because each tab opens a page.
 */
export function TopicTabs({ path, checkpoints, label }: { path: string; checkpoints: Checkpoint[]; label: string }) {
  const progress = useProgress();
  const t = useSiteText().pathPage.topics;
  if (checkpoints.length === 0) return null;
  return (
    <nav className="topic-tabs" aria-label={label}>
      <ul className="topic-tabs-list" role="list">
        {checkpoints.map((c) => {
          const cleared = isCleared(progress, path, c.slug);
          return (
            <li key={c.slug}>
              <Link
                href={c.href}
                className={`topic-tab${c.isPlaceholder ? " is-placeholder" : ""}`}
                style={topicStyle(c)}
              >
                <span className="topic-tab-n">
                  {fill(t.label, { n: c.n })}
                  {cleared && (
                    <>
                      {" "}
                      <Flag />
                      <span className="sr-only">{t.completed}</span>
                    </>
                  )}
                </span>{" "}
                <span className="topic-tab-title">{c.title}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
