"use client";

import { useId, useState } from "react";
import { fill } from "@/lib/fill";
import { isWorldComplete, setAnswer, updateProgress, useProgress } from "@/lib/progress";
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

function AnswerList({ path, kind, set, label }: { path: string; kind: "pre" | "reflect"; set: QuestionSet; label: string }) {
  const progress = useProgress();
  const answers = progress[kind][path] ?? {};
  const base = useId();
  return (
    <ol className="questions">
      {set.items.map((q, i) => {
        const id = `${base}-${i}`;
        return (
          <li key={i} className="question">
            <div className="question-text" id={`${id}-q`} dangerouslySetInnerHTML={{ __html: q }} />
            <label className="question-label" htmlFor={id}>
              {label}
            </label>
            <textarea
              id={id}
              className="question-input"
              rows={2}
              aria-describedby={`${id}-q`}
              value={answers[String(i)] ?? ""}
              onChange={(e) => {
                const text = e.target.value;
                updateProgress((p) => setAnswer(p, kind, path, i, text));
              }}
            />
          </li>
        );
      })}
    </ol>
  );
}

/** "Before you read": the home page's pre-reading questions, each with a quick-answer box. */
export function PreRace({ path, set }: { path: string; set: QuestionSet }) {
  const t = useSiteText().pathPage.before_you_read;
  if (set.items.length === 0) return <Html html={set.before + set.after} className="prose measure" />;
  return (
    <>
      <Html html={set.before} className="prose measure" />
      <p className="note">{t.note}</p>
      <AnswerList path={path} kind="pre" set={set} label={t.answer_label} />
      <Html html={set.after} className="prose measure" />
    </>
  );
}

/** "Finish line": reflection questions, unlocked by completing every topic on the path. */
export function FinishLine({
  path,
  topics,
  reflection,
  preQuestions,
}: {
  path: string;
  topics: string[];
  reflection: QuestionSet;
  preQuestions: string[];
}) {
  const progress = useProgress();
  const t = useSiteText().pathPage.finish_line;
  const [shown, setShown] = useState(false);
  const unlocked = isWorldComplete(progress, path, topics);
  const open = unlocked || shown;
  const pre = progress.pre[path] ?? {};
  const preAnswered = preQuestions.map((q, i) => ({ q, a: pre[String(i)]?.trim() ?? "" })).filter((x) => x.a);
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
          <div className="finish-questions">
            <Html html={reflection.before} className="prose measure" />
            {reflection.items.length > 0 && <AnswerList path={path} kind="reflect" set={reflection} label={t.answer_label} />}
            <Html html={reflection.after} className="prose measure" />
          </div>
          {preAnswered.length > 0 && (
            <aside className="pbx pbx-deep finish-pre" aria-label={t.your_answers}>
              <h3 className="small-title">{t.your_answers}</h3>
              <dl>
                {preAnswered.map(({ q, a }, i) => (
                  <div key={i}>
                    <dt dangerouslySetInnerHTML={{ __html: q }} />
                    <dd>{a}</dd>
                  </div>
                ))}
              </dl>
            </aside>
          )}
        </div>
      )}
    </>
  );
}
