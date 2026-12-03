"use client";

import { useEffect, useRef, useState } from "react";
import { fill, midSentence } from "@/lib/fill";
import { pickResult, scoreFit, type FitQuestion, type FitResult } from "@/lib/fitCheck";
import { setFit, updateProgress, useProgress } from "@/lib/progress";
import { useSiteText } from "./SiteText";

const KEYS = "ABCDEFGHIJ";

type Stage = { kind: "start" } | { kind: "q"; i: number } | { kind: "done" };

/**
 * One-question-at-a-time quiz for a path. Focus moves to each new heading and
 * progress is announced politely; the result is given in words as well as a bar.
 */
export function FitCheck({
  path,
  pathName,
  basisHtml,
  questions,
  results,
}: {
  path: string;
  /** The path's name, e.g. "Becoming a founder". */
  pathName: string;
  basisHtml: string;
  questions: FitQuestion[];
  results: FitResult[];
}) {
  const t = useSiteText().pathPage.quiz;
  const [stage, setStage] = useState<Stage>({ kind: "start" });
  const [answers, setAnswers] = useState<Array<number | undefined>>([]);
  const [announce, setAnnounce] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const lastScore = useProgress().fit[path];

  useEffect(() => {
    // Don't steal focus on first render; only after the player acts.
    if (!moved.current) return;
    heading.current?.focus();
  }, [stage]);

  const go = (next: Stage) => {
    moved.current = true;
    setStage(next);
    if (next.kind === "q") setAnnounce(fill(t.progress, { n: next.i + 1, total: questions.length }));
    if (next.kind === "start") setAnnounce("");
  };

  const answer = (i: number, option: number) => {
    const next = [...answers];
    next[i] = option;
    setAnswers(next);
    if (i + 1 < questions.length) {
      go({ kind: "q", i: i + 1 });
    } else {
      const score = scoreFit(questions, next);
      updateProgress((p) => setFit(p, path, score));
      setAnnounce(fill(t.score_label, { score }));
      moved.current = true;
      setStage({ kind: "done" });
    }
  };

  const score = scoreFit(questions, answers);
  const result = pickResult(results, score);

  return (
    <div className="pbx pbx-deep fit">
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {announce}
      </p>

      {stage.kind === "start" && (
        <>
          <p className="eyebrow accent">{t.title}</p>
          <h3 className="fit-title" ref={heading} tabIndex={-1}>
            {fill(t.heading, { path: midSentence(pathName) })}
          </h3>
          <p>
            {fill(t.intro, { count: questions.length })} <span dangerouslySetInnerHTML={{ __html: basisHtml }} />
          </p>
          <p className="note">{t.note}</p>
          {lastScore !== undefined && <p className="note">{fill(t.last_score, { score: lastScore })}</p>}
          <button
            type="button"
            className="pbtn pbtn-world"
            onClick={() => {
              setAnswers([]);
              go({ kind: "q", i: 0 });
            }}
          >
            {t.start}
          </button>
        </>
      )}

      {stage.kind === "q" && (() => {
        const q = questions[stage.i] as FitQuestion;
        return (
          <>
            <div className="fit-top">
              <p className="eyebrow accent">{fill(t.progress, { n: stage.i + 1, total: questions.length })}</p>
              <span className="fit-pips" aria-hidden="true">
                {questions.map((_, k) => (
                  <span
                    key={k}
                    className={`fit-pip${k === stage.i ? " is-current" : answers[k] !== undefined ? " is-done" : ""}`}
                  />
                ))}
              </span>
            </div>
            <h3 className="fit-question" ref={heading} tabIndex={-1}>
              {q.q}
            </h3>
            <ul className="fit-options" role="list">
              {q.options.map((o, j) => (
                <li key={j}>
                  <button
                    type="button"
                    className="fit-option"
                    aria-pressed={answers[stage.i] === j}
                    onClick={() => answer(stage.i, j)}
                  >
                    <span className="fit-key" aria-hidden="true">
                      {KEYS[j]}
                    </span>
                    <span>{o.label}</span>
                  </button>
                </li>
              ))}
            </ul>
            {stage.i > 0 && (
              <button type="button" className="link-button fit-back" onClick={() => go({ kind: "q", i: stage.i - 1 })}>
                <span aria-hidden="true">◀ </span>
                {t.back}
              </button>
            )}
          </>
        );
      })()}

      {stage.kind === "done" && (
        <>
          <p className="eyebrow accent">{t.result}</p>
          <div className="fit-result-row">
            <h3 className="fit-title" ref={heading} tabIndex={-1}>
              {result?.title ?? t.result}
            </h3>
            <p className="fit-score">{score}%</p>
          </div>
          <div
            className="fit-bar"
            role="meter"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={score}
            aria-label={fill(t.score_label, { score })}
          >
            <span style={{ width: `${score}%` }} />
          </div>
          {result && <p>{result.text}</p>}
          <button
            type="button"
            className="pbtn pbtn-primary"
            onClick={() => {
              setAnswers([]);
              go({ kind: "start" });
            }}
          >
            {t.again}
          </button>
        </>
      )}
    </div>
  );
}
