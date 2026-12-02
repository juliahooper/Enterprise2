"use client";

import { useMemo, useState } from "react";
import { money } from "@/lib/sim/finance";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  EVENTS,
  START,
  evaluate,
  type Budget,
  type Category,
  type ScenarioEvent,
} from "@/lib/sim/mission";
import { SliderField, StackedBars } from "./charts";

const eur = (n: number) => money(n, "€");

export default function MissionRunwaySim({ onComplete }: { onComplete?: () => void }) {
  const [budget, setBudget] = useState<Budget>(START);
  const [event, setEvent] = useState<ScenarioEvent | null>(null);
  const [response, setResponse] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const r = useMemo(() => evaluate(budget), [budget]);

  const setAlloc = (c: Category) => (n: number) =>
    setBudget((b) => ({ ...b, allocation: { ...b.allocation, [c]: n } }));

  const drawEvent = () => {
    const e = EVENTS[Math.floor(Math.random() * EVENTS.length)] as ScenarioEvent;
    setEvent(e);
    setResponse(null);
    setBudget((b) => e.apply(b));
  };

  const reset = () => {
    setBudget(START);
    setEvent(null);
    setResponse(null);
    setFinished(false);
  };

  const unallocated = budget.unrestrictedIncome - CATEGORIES.reduce((s, c) => s + budget.allocation[c], 0) - budget.oneOffCosts;

  return (
    <div className="sim">
      <p>
        CivicCode (fictional) has <strong>{eur(budget.unrestrictedIncome + budget.restrictedGrant)}</strong> income this
        year: a {eur(budget.restrictedGrant)} grant restricted to accessibility and localisation, and{" "}
        {eur(budget.unrestrictedIncome)} unrestricted. It starts with {eur(budget.openingReserve)} in reserves. Allocate the
        unrestricted money; anything you don&apos;t spend goes to reserves.
      </p>

      <div className="sim-fields">
        {CATEGORIES.map((c) => (
          <SliderField
            key={c}
            label={CATEGORY_LABELS[c]}
            prefix="€"
            value={budget.allocation[c]}
            min={0}
            max={60_000}
            step={1_000}
            onChange={setAlloc(c)}
            note={c === "accessibility" ? `Plus the ${eur(budget.restrictedGrant)} restricted grant (locked: it can't be moved to another category).` : undefined}
          />
        ))}
      </div>
      <p className="sim-note">
        {unallocated >= 0
          ? `Unallocated: ${eur(unallocated)} (goes to reserves).`
          : `Over-allocated by ${eur(-unallocated)}: this comes out of reserves.`}
        {budget.oneOffCosts > 0 && ` Includes ${eur(budget.oneOffCosts)} of one-off costs.`}
      </p>

      <StackedBars
        title="Where this year's money goes"
        format={eur}
        rows={[
          {
            name: "This year",
            parts: [
              { label: "Restricted grant (locked)", value: budget.restrictedGrant, hatched: true },
              { label: "Unrestricted spending", value: r.unrestrictedSpend },
              { label: "Closing reserves", value: Math.max(0, r.closingReserve) },
            ],
          },
        ]}
      />

      <dl className="sim-indicators">
        <div>
          <dt>Mission delivery</dt>
          <dd>
            <strong>{r.missionDelivery}</strong> / 100
            <span className="meter-track" aria-hidden="true">
              <span className="meter-fill" style={{ width: `${r.missionDelivery}%` }} />
            </span>
          </dd>
        </div>
        <div>
          <dt>Service risk</dt>
          <dd>
            <strong>{r.serviceRisk}</strong>
          </dd>
        </div>
        <div>
          <dt>Months of reserves</dt>
          <dd>
            <strong>{Number.isFinite(r.monthsOfReserves) ? r.monthsOfReserves.toFixed(1) : "—"}</strong>
          </dd>
        </div>
      </dl>

      <div aria-live="polite" className="sim-warnings">
        {r.warnings.length > 0 ? (
          <ul>
            {r.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        ) : (
          <p>No warnings: this budget is sustainable.</p>
        )}
      </div>

      {!event && (
        <button type="button" className="game-primary" onClick={drawEvent}>
          I&apos;m happy with this. Draw a scenario card
        </button>
      )}

      {event && (
        <div className="sim-event">
          <p className="game-stage">Scenario card</p>
          <h5>{event.title}</h5>
          <p>{event.text}</p>
          <p>Rebalance the sliders above, then choose how you&apos;ll respond:</p>
          <ul className="game-choices">
            {event.responses.map((resp) => (
              <li key={resp.id}>
                <button type="button" aria-pressed={response === resp.id} onClick={() => setResponse(resp.id)}>
                  {resp.label}
                </button>
              </li>
            ))}
          </ul>
          {response && <p className="game-feedback">{event.responses.find((x) => x.id === response)?.feedback}</p>}
          {response && !finished && (
            <button type="button" className="game-primary" onClick={() => {
                setFinished(true);
                onComplete?.();
              }}>
              See the outcome
            </button>
          )}
        </div>
      )}

      {finished && (
        <div className="game-ending" aria-live="polite">
          <h5>Outcome</h5>
          <p>There&apos;s no hidden perfect score. Here&apos;s the trade-off you made:</p>
          <ul>
            <li>
              Mission delivery {r.missionDelivery}/100: {eur(budget.allocation.development)} on development and{" "}
              {eur(r.accessibilityTotal)} on accessibility and localisation.
            </li>
            <li>Restrictions honoured: the {eur(budget.restrictedGrant)} grant was spent only on accessibility and localisation.</li>
            <li>
              Service risk: {r.serviceRisk}. {r.closingReserve >= 0 ? `Reserves: ${eur(r.closingReserve)}, about ${r.monthsOfReserves.toFixed(1)} months of operations.` : "You ended the year in deficit."}
            </li>
            <li>Your response to “{event?.title}”: {event?.responses.find((x) => x.id === response)?.label.toLowerCase()}.</li>
          </ul>
          <button type="button" onClick={reset}>
            Start again
          </button>
        </div>
      )}
    </div>
  );
}
