"use client";

import { useEffect, useRef, useState } from "react";
import {
  advance,
  availableChoices,
  choose,
  currentScene,
  describeDeltas,
  evaluateEnding,
  evaluateOutcomes,
  newGame,
  pickCards,
  scorecard,
  skip,
  submitMulti,
  submitNumber,
  type GameState,
} from "@/lib/game/engine";
import type { DecisionGame as Game, Meter } from "@/lib/game/schema";

function Paragraphs({ text }: { text: string[] }) {
  return (
    <>
      {text.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
    </>
  );
}

function MeterBar({ meter, value }: { meter: Meter; value: number }) {
  const hasRange = meter.min !== undefined && meter.max !== undefined && meter.max > meter.min;
  const pct = hasRange ? ((value - (meter.min as number)) / ((meter.max as number) - (meter.min as number))) * 100 : 0;
  const shown = `${meter.prefix ?? ""}${value.toLocaleString("en-IE")}${meter.suffix ?? ""}`;
  return (
    <div className="meter">
      <span className="meter-label">{meter.label}</span>
      <strong className="meter-value">
        {shown}
        {hasRange && meter.max !== undefined && meter.unit === undefined && meter.prefix === undefined && (
          <span className="meter-max"> / {meter.max}</span>
        )}
      </strong>
      {hasRange && (
        <span className="meter-track" aria-hidden="true">
          <span className="meter-fill" style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} />
        </span>
      )}
    </div>
  );
}

const KEYS = "ABCDEFGHIJ";

function formatMeter(meter: Meter, value: number, withMax: boolean): string {
  const shown = `${meter.prefix ?? ""}${value.toLocaleString("en-IE")}${meter.suffix ?? ""}`;
  return withMax && meter.max !== undefined && meter.prefix === undefined && meter.unit === undefined
    ? `${shown}/${meter.max}`
    : shown;
}

/** The arcade HUD's right-hand label: where you are in the game. */
function hudStage(game: Game, state: GameState | null): string {
  if (!state) return "Press start";
  if (state.ending) {
    const m = game.meters.find((x) => !x.hidden);
    return m ? `${m.label} ${formatMeter(m, state.meters[m.id] ?? 0, true)}` : "Finish";
  }
  return currentScene(game, state)?.stage ?? `Step ${state.history.length + 1}`;
}

function Hud({ game, state }: { game: Game; state: GameState | null }) {
  return (
    <div className="game-hud">
      <h3 className="game-title">{game.title}</h3>
      <span className="game-hud-stage">{hudStage(game, state)}</span>
    </div>
  );
}

/** Data-driven decision game: renders whatever scene the engine says is current. */
export function DecisionGame({ game, onComplete }: { game: Game; onComplete?: (endingId: string) => void }) {
  const [state, setState] = useState<GameState | null>(null);
  const [ticked, setTicked] = useState<string[]>([]);
  const [number, setNumber] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const started = state !== null;

  // Move keyboard/screen-reader focus to each new scene.
  useEffect(() => {
    if (started) heading.current?.focus();
    setTicked([]);
    setNumber("");
  }, [started, state?.scene, state?.ending]);

  // Reaching any ending clears the checkpoint (the caller pays coins once).
  useEffect(() => {
    if (state?.ending) onComplete?.(state.ending);
  }, [state?.ending]);

  const run = (fn: (s: GameState) => GameState) => setState((s) => (s ? fn(s) : s));
  const scene = state ? currentScene(game, state) : null;
  const visibleMeters = game.meters.filter((m) => !m.hidden);

  if (!state) {
    return (
      <section className="game" aria-label={game.title}>
        <Hud game={game} state={null} />
        <Paragraphs text={game.intro} />
        <button type="button" className="game-primary" onClick={() => setState(newGame(game))}>
          {game.startLabel}
        </button>
      </section>
    );
  }

  const ending = state.ending ? game.endings.find((e) => e.id === state.ending) ?? evaluateEnding(game, state) : null;

  return (
    <section className="game" aria-label={game.title}>
      <Hud game={game} state={state} />

      {visibleMeters.length > 0 && (
        <div className="game-meters" aria-label="Your meters">
          {visibleMeters.map((m) => (
            <MeterBar key={m.id} meter={m} value={state.meters[m.id] ?? 0} />
          ))}
        </div>
      )}

      <div className="game-feedback" aria-live="polite">
        {state.last && (
          <>
            <p className="game-feedback-title">
              <strong>You:</strong> {state.last.title}
            </p>
            {state.last.say && <blockquote className="game-say">“{state.last.say}”</blockquote>}
            {describeDeltas(game, state.last.deltas) && (
              <p className="game-deltas">{describeDeltas(game, state.last.deltas)}</p>
            )}
            {state.last.lines.map((l, i) => (
              <p key={i}>{l}</p>
            ))}
          </>
        )}
      </div>

      {scene && (
        <div className="game-scene">
          {scene.stage && <p className="game-stage">{scene.stage}</p>}
          <h4 ref={heading} tabIndex={-1}>
            {scene.title}
          </h4>
          {scene.quote && (
            <blockquote className="game-quote">
              <p>“{scene.quote.text}”</p>
              <footer>— {scene.quote.who}</footer>
            </blockquote>
          )}
          <Paragraphs text={scene.body} />
          {scene.code && (
            <pre className="game-code">
              <code>{scene.code}</code>
            </pre>
          )}

          {scene.kind === "choice" && (
            <>
              {scene.pick > 1 && (
                <p className="game-hint">
                  Pick {scene.pick - state.picked.length} more ({state.picked.length} of {scene.pick} chosen).
                </p>
              )}
              <ul className="game-choices">
                {availableChoices(game, state).map((c, i) => (
                  <li key={c.id}>
                    <button type="button" className="game-choice" onClick={() => run((s) => choose(game, s, c.id))}>
                      <span className="game-key" aria-hidden="true">
                        {KEYS[i]}
                      </span>
                      <span>{c.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {scene.skip && (
                <button type="button" className="game-secondary" onClick={() => run((s) => skip(game, s))}>
                  {scene.skip.label}
                </button>
              )}
            </>
          )}

          {scene.kind === "multi" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run((s) => submitMulti(game, s, ticked));
              }}
            >
              <fieldset className="game-options">
                <legend className="sr-only">{scene.title}</legend>
                {availableChoices(game, state).map((c) => (
                  <label key={c.id}>
                    <input
                      type="checkbox"
                      checked={ticked.includes(c.id)}
                      onChange={(e) => setTicked((t) => (e.target.checked ? [...t, c.id] : t.filter((x) => x !== c.id)))}
                    />{" "}
                    {c.label}
                  </label>
                ))}
              </fieldset>
              <button type="submit" className="game-primary">
                {scene.submitLabel}
              </button>
            </form>
          )}

          {scene.kind === "outcomes" && (
            <>
              <ul className="game-outcomes">
                {evaluateOutcomes(game, state).map((r) => (
                  <li key={r.title}>
                    <strong className={`game-verdict ${r.passed ? "is-pass" : "is-fail"}`}>
                      {r.passed ? scene.passLabel : scene.failLabel}
                    </strong>
                    <span>
                      <strong>{r.title}.</strong> {r.text}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="game-hint">
                {evaluateOutcomes(game, state).filter((r) => r.passed).length} of {scene.items.length}{" "}
                {scene.passLabel.toLowerCase()}.
              </p>
              <button type="button" className="game-primary" onClick={() => run((s) => advance(game, s))}>
                {scene.continueLabel}
              </button>
            </>
          )}

          {scene.kind === "number" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const v = Number(number);
                if (Number.isFinite(v)) run((s) => submitNumber(game, s, v));
              }}
            >
              <label className="game-number">
                {scene.label}{" "}
                <span>
                  {scene.prefix}
                  <input
                    type="number"
                    inputMode="numeric"
                    required
                    min={scene.min}
                    max={scene.max}
                    step={scene.step}
                    value={number}
                    onChange={(e) => setNumber(e.target.value)}
                  />
                  {scene.suffix}
                </span>
              </label>
              <button type="submit" className="game-primary">
                Submit
              </button>
            </form>
          )}

          {scene.kind === "cards" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run((s) => pickCards(game, s, ticked));
              }}
            >
              {state.cards.length === 0 && <p>Your notebook is empty: you'll have to pitch without evidence.</p>}
              <fieldset className="game-options">
                <legend className="sr-only">{scene.title}</legend>
                {state.cards.map((c) => (
                  <label key={c.id} className={c.weak ? "is-weak" : undefined}>
                    <input
                      type="checkbox"
                      checked={ticked.includes(c.id)}
                      disabled={!ticked.includes(c.id) && ticked.length >= scene.pick}
                      onChange={(e) => setTicked((t) => (e.target.checked ? [...t, c.id] : t.filter((x) => x !== c.id)))}
                    />{" "}
                    {c.text}
                    {c.weak && <span className="game-weak"> (weak)</span>}
                  </label>
                ))}
              </fieldset>
              <button
                type="submit"
                className="game-primary"
                disabled={ticked.length !== Math.min(scene.pick, state.cards.length)}
              >
                Use {Math.min(scene.pick, state.cards.length) || "no"} card{Math.min(scene.pick, state.cards.length) === 1 ? "" : "s"}
              </button>
            </form>
          )}
        </div>
      )}

      {ending && (
        <div className="game-ending">
          <p className="game-stage">Ending</p>
          {visibleMeters[0] && (
            <p className="game-big">
              <span className="game-big-label">{visibleMeters[0].label}</span>{" "}
              {formatMeter(visibleMeters[0], state.meters[visibleMeters[0].id] ?? 0, true)}
            </p>
          )}
          <h4 ref={heading} tabIndex={-1}>
            {ending.title}
          </h4>
          <Paragraphs text={ending.text} />
          {game.scorecard.length > 0 && (
            <table className="game-scorecard">
              <caption>Your scorecard</caption>
              <thead>
                <tr>
                  <th scope="col">Skill</th>
                  <th scope="col">Grade</th>
                  <th scope="col">Why</th>
                </tr>
              </thead>
              <tbody>
                {scorecard(game, state).map((g) => (
                  <tr key={g.skill}>
                    <th scope="row">{g.skill}</th>
                    <td className="game-grade">{g.grade}</td>
                    <td>{g.text}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {game.closing && <p>{game.closing}</p>}
          {state.history.length > 0 && (
            <details>
              <summary>Your choices</summary>
              <ol>
                {state.history.map((h, i) => (
                  <li key={i}>{h.label}</li>
                ))}
              </ol>
            </details>
          )}
          <button type="button" className="game-primary" onClick={() => setState(newGame(game))}>
            Play again
          </button>
        </div>
      )}

      {state.cards.length > 0 && (
        <aside className="game-notebook" aria-label="Evidence notebook">
          <h4>Evidence notebook</h4>
          <ul>
            {state.cards.map((c) => (
              <li key={c.id} className={c.weak ? "is-weak" : undefined}>
                {c.text}
                {c.weak && <span className="sr-only"> (weak evidence)</span>}
              </li>
            ))}
          </ul>
        </aside>
      )}
    </section>
  );
}
