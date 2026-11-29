import { describe, expect, it } from "vitest";
import { capTable, dcfCurve, enterpriseValue, money, pct, runway } from "../lib/sim/finance";
import { EVENTS, START, evaluate } from "../lib/sim/mission";

// The Finance and Valuation exercise: NexusAI.
const nexus = {
  safeRaise: 1_000_000,
  safeCap: 10_000_000,
  seriesARaise: 5_000_000,
  seriesAPreMoney: 20_000_000,
  optionPool: 0.1,
  founders: 2,
};

describe("cap table", () => {
  it("matches the exercise's answers 1–3", () => {
    const r = capTable(nexus);
    expect(r.convertsAtCap).toBe(true);
    expect(r.stages[1]?.safe).toBeCloseTo(0.1); // 1. SAFE owns 10% on conversion
    expect(r.postMoney).toBe(25_000_000); // 2.
    expect(r.stages[2]?.seriesA).toBeCloseTo(0.2); // 3.
  });

  it("dilutes SAFE holders with the pool and the Series A (answer 4 differs: see note)", () => {
    // Pool and Series A dilute founders and SAFE alike:
    // VC 20%, pool 10%, SAFE 10% × 70% = 7%, founders 90% × 70% = 63% (31.5% each).
    // The exercise's answer key gives 60% / 30% each by keeping the SAFE at 10%.
    const r = capTable(nexus);
    const final = r.stages[2];
    expect(final?.pool).toBeCloseTo(0.1);
    expect(final?.safe).toBeCloseTo(0.07);
    expect(final?.founders).toBeCloseTo(0.63);
    expect(r.perFounder).toBeCloseTo(0.315);
    expect(r.perFounderValue).toBeCloseTo(7_875_000);
    const total = (final?.founders ?? 0) + (final?.safe ?? 0) + (final?.pool ?? 0) + (final?.seriesA ?? 0);
    expect(total).toBeCloseTo(1);
  });

  it("converts at the Series A price when that's below the cap", () => {
    const r = capTable({ ...nexus, seriesAPreMoney: 8_000_000 });
    expect(r.convertsAtCap).toBe(false);
    expect(r.stages[1]?.safe).toBeCloseTo(1 / 8);
  });

  it("handles a zero cap and an oversized pool", () => {
    expect(capTable({ ...nexus, safeCap: 0 }).stages[1]?.safe).toBe(0);
    expect(capTable({ ...nexus, optionPool: 0.95 }).stages[2]?.pool).toBeCloseTo(0.8);
  });
});

describe("runway", () => {
  it("matches answer 5: Default Alive, breakeven in month 12", () => {
    const r = runway({ startingCash: 5_200_000, monthlyBurn: 350_000, startingMrr: 125_000, grossMargin: 0.8, growth: 0.12, months: 36 });
    // 100k × 1.12^n ≥ 350k → n ≈ 11.05, so the first whole month is 12 (counting from month 0).
    expect(r.breakevenMonth).toBe(12);
    expect(r.defaultAlive).toBe(true);
    expect(r.zeroCashMonth).toBeNull();
    expect(r.cashAtBreakeven).toBeGreaterThan(3_000_000);
    expect(r.cash).toHaveLength(37);
  });

  it("is Default Dead when the cash runs out first", () => {
    const r = runway({ startingCash: 1_000_000, monthlyBurn: 350_000, startingMrr: 125_000, grossMargin: 0.8, growth: 0.05, months: 36 });
    expect(r.defaultAlive).toBe(false);
    expect(r.zeroCashMonth).toBeGreaterThan(0);
  });

  it("is Default Dead when growth never covers the burn", () => {
    const r = runway({ startingCash: 50_000_000, monthlyBurn: 350_000, startingMrr: 10_000, grossMargin: 0.5, growth: 0, months: 36 });
    expect(r.breakevenMonth).toBeNull();
    expect(r.defaultAlive).toBe(false);
  });
});

describe("DCF", () => {
  it("is worth far more when survival risk falls", () => {
    expect(enterpriseValue(50_000_000, 0.2)).toBeCloseTo(50_000_000 / 0.2 / Math.pow(1.2, 10));
    const [low, high] = dcfCurve(50_000_000, [0.15, 0.6]);
    expect((low?.ev ?? 0) / (high?.ev ?? 1)).toBeGreaterThan(50);
    expect(enterpriseValue(1, 0)).toBe(Infinity);
  });
});

describe("formatting", () => {
  it("formats money and percentages", () => {
    expect(money(7_875_000)).toBe("$7.88M");
    expect(money(25_000_000)).toBe("$25M");
    expect(money(350_000)).toBe("$350k");
    expect(money(-1_500_000_000)).toBe("−$1.5B");
    expect(money(900, "€")).toBe("€900");
    expect(pct(0.315)).toBe("31.5%");
    expect(pct(0.2)).toBe("20%");
  });
});

describe("mission budget", () => {
  it("starts balanced with modest reserves", () => {
    const r = evaluate(START);
    expect(r.unrestrictedSpend).toBe(55_000);
    expect(r.closingReserve).toBe(25_000);
    expect(r.accessibilityTotal).toBe(45_000);
    expect(r.serviceRisk).toBe("Low");
    expect(r.monthsOfReserves).toBeCloseTo(25_000 / (55_000 / 12));
  });

  it("warns about deficits, thin infrastructure and no fundraising", () => {
    const r = evaluate({ ...START, allocation: { development: 70_000, infrastructure: 5_000, accessibility: 10_000, fundraising: 0 } });
    expect(r.closingReserve).toBeLessThan(0);
    expect(r.serviceRisk).toBe("High");
    expect(r.warnings.join(" ")).toMatch(/more than you have/);
    expect(r.warnings.join(" ")).toMatch(/Infrastructure/);
    expect(r.warnings.join(" ")).toMatch(/fundraising/);
  });

  it("applies each scenario event", () => {
    const byId = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
    expect(byId.donations?.apply(START).unrestrictedIncome).toBe(48_000);
    expect(evaluate(byId.hosting?.apply(START) ?? START).serviceRisk).toBe("High");
    expect(byId.incident?.apply(START).oneOffCosts).toBe(8_000);
    expect(byId.incident?.apply({ ...START, allocation: { ...START.allocation, infrastructure: 5_000 } }).oneOffCosts).toBe(12_000);
    expect(byId.contract?.apply(START).unrestrictedIncome).toBe(85_000);
  });

  it("gives every event its own three responses with feedback", () => {
    for (const e of EVENTS) {
      expect(e.responses).toHaveLength(3);
      for (const r of e.responses) expect(r.feedback.length).toBeGreaterThan(20);
    }
  });

  it("reports thin reserves and low development", () => {
    const r = evaluate({ ...START, openingReserve: 0, allocation: { development: 5_000, infrastructure: 20_000, accessibility: 20_000, fundraising: 14_000 } });
    expect(r.warnings.join(" ")).toMatch(/months/);
    expect(r.serviceRisk).toBe("High");
  });
});
