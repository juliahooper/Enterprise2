"use client";

import { useState } from "react";
import { fill } from "@/lib/fill";
import { isWorldComplete, useProgress } from "@/lib/progress";
import { useSiteText } from "./SiteText";

export interface QuestionSet {
  before: string;
  items: string[];
  after: string;
}

function Html({ html, className }: { html: string; className?: string }) {
  if (!html) return null;
  return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** A numbered list of questions to think about. Nothing to type: they are food for thought. */
function QuestionList({ set }: { set: QuestionSet }) {
  return (
    <ol className="questions">
      {set.items.map((q, i) => (
        <li key={i} className="question">
          <div className="question-text" dangerouslySetInnerHTML={{ __html: q }} />
        </li>
      ))}
    </ol>
  );
}

/** "Before you read": the home page's pre-reading questions, to think over before the topics. */
export function PreRace({ set }: { set: QuestionSet }) {
  return (
    <>
      <Html html={set.before} className="prose measure" />
      {set.items.length > 0 && <QuestionList set={set} />}
      <Html html={set.after} className="prose measure" />
    </>
  );
}

/** "Finish line": reflection questions to think over, unlocked by completing every topic on the path. */
export function FinishLine({ path, topics, reflection }: { path: string; topics: string[]; reflection: QuestionSet }) {
  const progress = useProgress();
  const t = useSiteText().pathPage.finish_line;
  const [shown, setShown] = useState(false);
  const unlocked = isWorldComplete(progress, path, topics);
  const open = unlocked || shown;
  const done = topics.filter((topic) => progress.cleared[`${path}/${topic}`]).length;

  if (reflection.items.length === 0 && !reflection.before) {
    return <p className="muted">{t.empty}</p>;
  }

  return (
    <>
      {!unlocked && (
        <div className="pbx pbx-deep locked">
          <svg className="locked-icon" viewBox="0 0 10 12" width="40" height="48" shapeRendering="crispEdges" aria-hidden="true">
            <rect x="2" y="0" width="6" height="1" fill="#9A98A8" />
            <rect x="1" y="1" width="1" height="5" fill="#9A98A8" />
            <rect x="8" y="1" width="1" height="5" fill="#9A98A8" />
            <rect x="0" y="5" width="10" height="7" fill="#FFD23F" />
            <rect x="0" y="5" width="10" height="1" fill="#FFF2B0" />
            <rect x="3" y="7" width="4" height="2" fill="#0B0820" />
            <rect x="4" y="9" width="2" height="2" fill="#0B0820" />
          </svg>
          <div>
            <p>{fill(t.locked, { count: topics.length })}</p>
            <p className="locked-progress">{fill(t.progress, { done, total: topics.length })}</p>
            <button type="button" className="link-button" aria-expanded={shown} onClick={() => setShown((s) => !s)}>
              {shown ? t.hide : t.show}
            </button>
          </div>
        </div>
      )}
      {open && (
        <div className="finish">
          <Html html={reflection.before} className="prose measure" />
          {reflection.items.length > 0 && <QuestionList set={reflection} />}
          <Html html={reflection.after} className="prose measure" />
        </div>
      )}
    </>
  );
}
