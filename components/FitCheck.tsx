"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { fill, midSentence } from "@/lib/fill";
import { pickResult, scoreFit, type FitQuestion, type FitResult } from "@/lib/fitCheck";
import { setFit, updateProgress, useProgress } from "@/lib/progress";
import { KartSprite } from "./KartSprite";
import { useSiteText } from "./SiteText";

const KEYS = "ABCDEFGHIJ";

/** How long a picked answer flashes before the next question, so the choice is seen to land. */
const PICK_MS = 260;

/** Pixel symbols built from scripts/pixel/maps/ui by `npm run pixel`; all decorative. */
function Glyph({ name, className }: { name: "cursor" | "flag" | "trophy" | "lights"; className: string }) {
  return <img src={`/pixel/ui/${name}.svg`} alt="" className={className} />;
}

/**
 * The quiz's progress as a race: your kart drives one checkpoint per answer towards the
 * chequered flag, and sits at the flag on the result. Decorative: the words say the same.
 */
function FitTrack({ total, at, done }: { total: number; at: number; done: (k: number) => boolean }) {
  return (
    <div className="fit-track" aria-hidden="true" style={{ "--p": at / total } as CSSProperties}>
      <span className="fit-track-road" />
      {Array.from({ length: total }, (_, k) => (
        <span
          key={k}
          className={`fit-gate${k === at ? " is-current" : done(k) ? " is-done" : ""}`}
          style={{ "--k": k / total } as CSSProperties}
        />
      ))}
      <Glyph name="flag" className="fit-flag" />
      <span className="fit-kart-lane">
        <span className="fit-kart">
          <KartSprite view="side" scale={2} decorative />
        </span>
      </span>
    </div>
  );
}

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
  const [picked, setPicked] = useState<number | null>(null);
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
    setPicked(null);
    setStage(next);
    if (next.kind === "q") setAnnounce(fill(t.progress, { n: next.i + 1, total: questions.length }));
    if (next.kind === "start") setAnnounce("");
  };

  /** Flashes the picked answer, then moves on (at once with reduced motion). */
  const pick = (i: number, option: number) => {
    if (picked !== null) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return answer(i, option);
    setPicked(option);
    window.setTimeout(() => answer(i, option), PICK_MS);
  };

  const answer = (i: number, option: number) => {
    setPicked(null);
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
          <div className="fit-head">
            <Glyph name="lights" className="fit-lights" />
            <div>
              <p className="eyebrow accent">{t.title}</p>
              <h3 className="fit-title" ref={heading} tabIndex={-1}>
                {fill(t.heading, { path: midSentence(pathName) })}
              </h3>
            </div>
          </div>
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
            <p className="eyebrow accent">{fill(t.progress, { n: stage.i + 1, total: questions.length })}</p>
            <FitTrack total={questions.length} at={stage.i} done={(k) => answers[k] !== undefined} />
            <h3 className="fit-question" ref={heading} tabIndex={-1}>
              {q.q}
            </h3>
            <ul className="fit-options" role="list">
              {q.options.map((o, j) => (
                <li key={j}>
                  <button
                    type="button"
                    className={`fit-option${picked === j ? " is-picked" : ""}`}
                    aria-pressed={answers[stage.i] === j}
                    onClick={() => pick(stage.i, j)}
                  >
                    <Glyph name="cursor" className="fit-cursor" />
                    <span className="fit-key" aria-hidden="true">
                      {KEYS[j]}
                    </span>
                    <span className="fit-label">{o.label}</span>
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
          <FitTrack total={questions.length} at={questions.length} done={() => true} />
          <div className="fit-result-row">
            <Glyph name="trophy" className="fit-trophy" />
            <div className="fit-result-name">
              <p className="eyebrow accent">{t.result}</p>
              <h3 className="fit-title" ref={heading} tabIndex={-1}>
                {result?.title ?? t.result}
              </h3>
            </div>
            <p className="fit-score">{score}%</p>
          </div>
          <div
            className="fit-bar fit-bar-cells"
            role="meter"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={score}
            aria-label={fill(t.score_label, { score })}
          >
            {Array.from({ length: 10 }, (_, k) => (
              <span key={k} className={k < Math.round(score / 10) ? "is-on" : undefined} />
            ))}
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
