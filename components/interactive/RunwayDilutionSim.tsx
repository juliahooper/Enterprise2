"use client";

import { useMemo, useState } from "react";
import { capTable, dcfCurve, enterpriseValue, money, pct, runway } from "@/lib/sim/finance";
import { LineChart, SliderField, StackedBars } from "./charts";

/** Starts from the topic's NexusAI exercise so readers can check their answers. */
const DEFAULTS = {
  safeRaise: 1_000_000,
  safeCap: 10_000_000,
  seriesARaise: 5_000_000,
  seriesAPreMoney: 20_000_000,
  optionPoolPct: 10,
  startingCash: 5_200_000,
  monthlyBurn: 350_000,
  startingMrr: 125_000,
  grossMarginPct: 80,
  growthPct: 12,
  fcf10: 50_000_000,
  ratePct: 40,
};

const RATES = Array.from({ length: 51 }, (_, i) => 0.1 + i * 0.01);

export default function RunwayDilutionSim({ onComplete }: { onComplete?: () => void }) {
  const [locked, setLocked] = useState(false);
  const [v, setV] = useState(DEFAULTS);
  const set = (key: keyof typeof DEFAULTS) => (n: number) => setV((s) => ({ ...s, [key]: n }));

  const cap = useMemo(
    () =>
      capTable({
        safeRaise: v.safeRaise,
        safeCap: v.safeCap,
        seriesARaise: v.seriesARaise,
        seriesAPreMoney: v.seriesAPreMoney,
        optionPool: v.optionPoolPct / 100,
        founders: 2,
      }),
    [v],
  );
  const run = useMemo(
    () =>
      runway({
        startingCash: v.startingCash,
        monthlyBurn: v.monthlyBurn,
        startingMrr: v.startingMrr,
        grossMargin: v.grossMarginPct / 100,
        growth: v.growthPct / 100,
        months: 36,
      }),
    [v],
  );
  const r = v.ratePct / 100;
  const ev = enterpriseValue(v.fcf10, r);
  const evHalfRisk = enterpriseValue(v.fcf10, r / 2);
  const final = cap.stages[2];
  const months = (n: number) => `Month ${n}`;

  return (
    <div className="sim">
      <p>
        This starts with the numbers from the NexusAI exercise above. Change any input and watch what happens to your
        stake, your runway and your valuation.
      </p>

      <h4>1. Capital and equity</h4>
      <div className="sim-fields">
        <SliderField label="Pre-seed SAFE raise" prefix="$" value={v.safeRaise} min={0} max={5_000_000} step={50_000} onChange={set("safeRaise")} />
        <SliderField label="SAFE valuation cap" prefix="$" value={v.safeCap} min={1_000_000} max={50_000_000} step={500_000} onChange={set("safeCap")} />
        <SliderField label="Series A raise" prefix="$" value={v.seriesARaise} min={0} max={30_000_000} step={250_000} onChange={set("seriesARaise")} />
        <SliderField label="Series A pre-money valuation" prefix="$" value={v.seriesAPreMoney} min={1_000_000} max={100_000_000} step={500_000} onChange={set("seriesAPreMoney")} />
        <SliderField label="New option pool (of post-money)" suffix="%" value={v.optionPoolPct} min={0} max={25} step={1} onChange={set("optionPoolPct")} />
      </div>

      <StackedBars
        title="Who owns the company at each stage"
        format={(f) => pct(f)}
        rows={cap.stages.map((s) => ({
          name: s.name,
          parts: [
            { label: "Founders (both)", value: s.founders },
            { label: "SAFE investors", value: s.safe },
            { label: "Option pool", value: s.pool },
            { label: "Series A investor", value: s.seriesA },
          ],
        }))}
      />
      <p className="sim-result" aria-live="polite">
        Each founder ends up with <strong>{pct(cap.perFounder)}</strong>, worth{" "}
        <strong>{money(cap.perFounderValue)}</strong> on paper at the {money(cap.postMoney)} post-money.{" "}
        {cap.convertsAtCap
          ? "The Series A prices above the cap, so the SAFE converts at the cap."
          : "The Series A prices below the cap, so the SAFE converts at the Series A price."}{" "}
        The pool and the Series A dilute the SAFE holders as well as you: they hold {pct(final?.safe ?? 0)} after the
        round.
      </p>

      <h4>2. Operations (Graham mode)</h4>
      <div className="sim-fields">
        <SliderField label="Cash in the bank" prefix="$" value={v.startingCash} min={0} max={20_000_000} step={100_000} onChange={set("startingCash")} />
        <SliderField label="Monthly fixed costs (burn)" prefix="$" value={v.monthlyBurn} min={10_000} max={2_000_000} step={10_000} onChange={set("monthlyBurn")} />
        <SliderField label="Monthly recurring revenue today" prefix="$" value={v.startingMrr} min={0} max={1_000_000} step={5_000} onChange={set("startingMrr")} />
        <SliderField label="Gross margin" suffix="%" value={v.grossMarginPct} min={0} max={100} step={1} onChange={set("grossMarginPct")} />
        <SliderField label="Revenue growth per month" suffix="%" value={v.growthPct} min={0} max={30} step={0.5} onChange={set("growthPct")} />
      </div>

      <p className="sim-verdict" aria-live="polite">
        <strong>{run.defaultAlive ? "Default Alive." : "Default Dead."}</strong>{" "}
        {run.defaultAlive
          ? `Gross profit covers your costs in month ${run.breakevenMonth}, with ${money(run.cashAtBreakeven ?? 0)} still in the bank.`
          : run.zeroCashMonth !== null
            ? `Cash runs out in month ${run.zeroCashMonth}${run.breakevenMonth !== null ? `, before gross profit covers costs in month ${run.breakevenMonth}` : ", and gross profit never covers your costs in three years"}. This is the Fatal Pinch.`
            : "Gross profit never covers your costs within three years."}
      </p>

      <LineChart
        title="Cash in the bank"
        xLabel="Month"
        formatX={(m) => String(m)}
        formatY={(y) => money(y)}
        series={[{ label: "Cash", values: run.cash.map((y, x) => ({ x, y })) }]}
        markers={[
          ...(run.breakevenMonth !== null ? [{ x: run.breakevenMonth, label: `Breakeven: ${months(run.breakevenMonth)}` }] : []),
          ...(run.zeroCashMonth !== null ? [{ x: run.zeroCashMonth, label: `Out of cash: ${months(run.zeroCashMonth)}` }] : []),
        ]}
      />
      <LineChart
        title="Monthly gross profit vs monthly costs"
        xLabel="Month"
        formatX={(m) => String(m)}
        formatY={(y) => money(y)}
        series={[
          { label: "Gross profit", values: run.grossProfit.map((y, x) => ({ x, y })) },
          { label: "Costs", values: run.grossProfit.map((_, x) => ({ x, y: v.monthlyBurn })), dashed: true },
        ]}
        markers={run.breakevenMonth !== null ? [{ x: run.breakevenMonth, label: `Breakeven: ${months(run.breakevenMonth)}` }] : []}
      />

      <h4>3. Long-horizon value (Thiel mode)</h4>
      <div className="sim-fields">
        <SliderField label="Free cash flow per year, from year 10" prefix="$" value={v.fcf10} min={1_000_000} max={500_000_000} step={1_000_000} onChange={set("fcf10")} />
        <SliderField
          label="Discount rate (survival risk + cost of capital)"
          suffix="%"
          value={v.ratePct}
          min={10}
          max={60}
          step={1}
          onChange={set("ratePct")}
          note="Value today = (FCF ÷ r) ÷ (1 + r)^10: a perpetuity starting in ten years, discounted back."
        />
      </div>
      <p className="sim-result" aria-live="polite">
        At {v.ratePct}%, the company is worth <strong>{money(ev)}</strong> today. Halve the risk to {v.ratePct / 2}% and
        it&apos;s worth <strong>{money(evHalfRisk)}</strong>, {(evHalfRisk / ev).toFixed(1)}× more. Cutting survival
        risk early is one of the biggest levers on valuation.
      </p>
      <LineChart
        title="Value today vs discount rate"
        xLabel="Discount rate"
        formatX={(x) => `${Math.round(x * 100)}%`}
        formatY={(y) => money(y)}
        series={[{ label: "Value today", values: dcfCurve(v.fcf10, RATES).map((p) => ({ x: p.r, y: p.ev })) }]}
        markers={[{ x: Math.round(r * 100) / 100, label: `Your r: ${money(ev)}` }]}
      />

      <div className="sim-actions">
        <button
          type="button"
          className="game-primary"
          onClick={() => {
            setLocked(true);
            onComplete?.();
          }}
        >
          Lock in my plan
        </button>
        <button type="button" className="game-secondary" onClick={() => setV(DEFAULTS)}>
          Reset to the exercise numbers
        </button>
      </div>
      <p className="game-feedback-line" aria-live="polite">
        {locked ? `Plan locked in: ${run.defaultAlive ? "Default Alive" : "Default Dead"}. Change the sliders and lock in again to compare.` : ""}
      </p>
    </div>
  );
}
