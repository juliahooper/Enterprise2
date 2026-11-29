/**
 * Maths for the Runway & Dilution Simulator (Finance and Valuation topic).
 * Pure functions so the numbers are unit-tested against the topic's worked
 * exercise.
 */

export interface CapTableInputs {
  /** Pre-seed raise on a post-money SAFE ($). */
  safeRaise: number;
  /** SAFE valuation cap ($, post-money). */
  safeCap: number;
  /** Series A investment ($). */
  seriesARaise: number;
  /** Series A pre-money valuation ($). */
  seriesAPreMoney: number;
  /** Unallocated option pool, as a fraction of the Series A post-money (e.g. 0.1). */
  optionPool: number;
  founders: number;
}

export interface CapTableStage {
  name: string;
  founders: number;
  safe: number;
  pool: number;
  seriesA: number;
}

export interface CapTableResult {
  stages: CapTableStage[];
  postMoney: number;
  /** Each founder's final stake as a fraction. */
  perFounder: number;
  /** Each founder's stake on paper at the Series A post-money ($). */
  perFounderValue: number;
  /** True when the Series A prices above the cap, so the SAFE converts at the cap. */
  convertsAtCap: boolean;
}

/**
 * Standard post-money SAFE maths:
 * - The SAFE converts to raise / cap of the company before the Series A
 *   (or raise / Series A pre-money if that's lower than the cap).
 * - The new option pool is sized as a % of the post-money but created before
 *   the round, so it dilutes founders and SAFE holders, not the new investor.
 * - The Series A investor owns investment / post-money.
 */
export function capTable(i: CapTableInputs): CapTableResult {
  const convertsAtCap = i.seriesAPreMoney >= i.safeCap;
  const safeShare = i.safeCap > 0 ? Math.min(1, i.safeRaise / (convertsAtCap ? i.safeCap : Math.max(i.seriesAPreMoney, 1))) : 0;
  const postMoney = i.seriesAPreMoney + i.seriesARaise;
  const seriesA = postMoney > 0 ? i.seriesARaise / postMoney : 0;
  const pool = Math.min(Math.max(i.optionPool, 0), 1 - seriesA);
  const rest = 1 - seriesA - pool;

  const stages: CapTableStage[] = [
    { name: "At founding", founders: 1, safe: 0, pool: 0, seriesA: 0 },
    { name: "After pre-seed SAFE", founders: 1 - safeShare, safe: safeShare, pool: 0, seriesA: 0 },
    { name: "After Series A", founders: rest * (1 - safeShare), safe: rest * safeShare, pool, seriesA },
  ];
  const final = stages[2] as CapTableStage;
  const perFounder = final.founders / Math.max(1, i.founders);
  return { stages, postMoney, perFounder, perFounderValue: perFounder * postMoney, convertsAtCap };
}

export interface RunwayInputs {
  startingCash: number;
  /** Monthly fixed costs ($). */
  monthlyBurn: number;
  startingMrr: number;
  /** Gross margin as a fraction (0–1). */
  grossMargin: number;
  /** Month-over-month revenue growth as a fraction (e.g. 0.12). */
  growth: number;
  months: number;
}

export interface RunwayResult {
  /** Cash at the start of each month, month 0..months. */
  cash: number[];
  /** Gross profit earned in each month 0..months. */
  grossProfit: number[];
  /** First month gross profit covers the burn, or null. */
  breakevenMonth: number | null;
  /** First month cash goes below zero, or null. */
  zeroCashMonth: number | null;
  /** Paul Graham's test: do you reach profitability on current growth before the money runs out? */
  defaultAlive: boolean;
  /** Cash in the bank in the breakeven month, if you get there. */
  cashAtBreakeven: number | null;
}

export function runway(i: RunwayInputs): RunwayResult {
  const cash: number[] = [i.startingCash];
  const grossProfit: number[] = [];
  let breakevenMonth: number | null = null;
  let zeroCashMonth: number | null = null;
  let cashAtBreakeven: number | null = null;
  for (let m = 0; m <= i.months; m++) {
    const gp = i.startingMrr * Math.pow(1 + i.growth, m) * i.grossMargin;
    grossProfit.push(gp);
    const balance = cash[m] as number;
    if (breakevenMonth === null && gp >= i.monthlyBurn) {
      breakevenMonth = m;
      cashAtBreakeven = balance;
    }
    if (zeroCashMonth === null && balance < 0) zeroCashMonth = m;
    if (m < i.months) cash.push(balance + gp - i.monthlyBurn);
  }
  const defaultAlive = breakevenMonth !== null && (zeroCashMonth === null || breakevenMonth < zeroCashMonth);
  return { cash, grossProfit, breakevenMonth, zeroCashMonth, defaultAlive, cashAtBreakeven };
}

/**
 * Thiel's long-horizon view: value today of a company whose cash flow
 * settles at `fcf` a year from year 10 onwards, as a perpetuity discounted
 * at `r` (which bundles survival risk with the cost of capital).
 * EV = (FCF / r) / (1 + r)^10
 */
export function enterpriseValue(fcf: number, r: number, years = 10): number {
  if (r <= 0) return Infinity;
  return fcf / r / Math.pow(1 + r, years);
}

export function dcfCurve(fcf: number, rates: number[]): Array<{ r: number; ev: number }> {
  return rates.map((r) => ({ r, ev: enterpriseValue(fcf, r) }));
}

/** $1.2M, $350k, $900 */
export function money(n: number, currency = "$"): string {
  const sign = n < 0 ? "−" : "";
  const a = Math.abs(n);
  if (a >= 1e9) return `${sign}${currency}${(a / 1e9).toFixed(a >= 1e10 ? 0 : 1)}B`;
  if (a >= 1e6) return `${sign}${currency}${(a / 1e6).toFixed(a >= 1e7 ? 1 : 2).replace(/\.?0+$/, "")}M`;
  if (a >= 1e3) return `${sign}${currency}${Math.round(a / 1e3)}k`;
  return `${sign}${currency}${Math.round(a)}`;
}

export function pct(f: number, digits = 1): string {
  return `${(f * 100).toFixed(digits).replace(/\.0$/, "")}%`;
}
