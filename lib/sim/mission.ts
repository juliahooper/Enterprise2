/**
 * Maths for the Mission and Runway Simulator (Not-for-Profit Economics topic).
 * CivicCode (fictional) has €100,000 income this year, of which a €40,000
 * grant is restricted to accessibility and localisation, plus a €20,000
 * opening reserve. Pure functions, unit-tested.
 */

export const CATEGORIES = ["development", "infrastructure", "accessibility", "fundraising"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  development: "Development",
  infrastructure: "Infrastructure and security",
  accessibility: "Accessibility and localisation",
  fundraising: "Fundraising and administration",
};

export interface Budget {
  /** Unrestricted income for the year (€). */
  unrestrictedIncome: number;
  /** Restricted grant, locked to accessibility and localisation (€). */
  restrictedGrant: number;
  openingReserve: number;
  /** Unrestricted money allocated to each category (€). Accessibility also gets the whole grant. */
  allocation: Record<Category, number>;
  /** One-off costs this year paid from unrestricted funds (e.g. a security incident). */
  oneOffCosts: number;
  /** Extra infrastructure spend needed to stand still (e.g. hosting prices rise). */
  infrastructureUplift: number;
}

export const START: Budget = {
  unrestrictedIncome: 60_000,
  restrictedGrant: 40_000,
  openingReserve: 20_000,
  allocation: { development: 25_000, infrastructure: 15_000, accessibility: 5_000, fundraising: 10_000 },
  oneOffCosts: 0,
  infrastructureUplift: 0,
};

export type Level = "Low" | "Medium" | "High";

export interface BudgetResult {
  unrestrictedSpend: number;
  accessibilityTotal: number;
  closingReserve: number;
  /** How long unrestricted operations could continue on the closing reserve. */
  monthsOfReserves: number;
  /** 0–100: how much of the mission gets delivered. */
  missionDelivery: number;
  serviceRisk: Level;
  warnings: string[];
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function evaluate(b: Budget): BudgetResult {
  const a = b.allocation;
  const unrestrictedSpend = CATEGORIES.reduce((sum, c) => sum + a[c], 0) + b.oneOffCosts;
  const accessibilityTotal = b.restrictedGrant + a.accessibility;
  const closingReserve = b.openingReserve + b.unrestrictedIncome - unrestrictedSpend;
  const monthly = unrestrictedSpend / 12;
  const monthsOfReserves = monthly > 0 ? Math.max(0, closingReserve) / monthly : Infinity;

  // Mission: the service people use (development) and whether everyone can use it (accessibility).
  const missionDelivery = Math.round(
    clamp((a.development / 30_000) * 50, 0, 50) + clamp((accessibilityTotal / 50_000) * 50, 0, 50),
  );

  const neededInfra = 15_000 + b.infrastructureUplift;
  const infraGap = neededInfra - a.infrastructure;
  const serviceRisk: Level = infraGap > 5_000 || a.development < 10_000 ? "High" : infraGap > 0 ? "Medium" : "Low";

  const warnings: string[] = [];
  if (closingReserve < 0) warnings.push(`You've spent €${Math.round(-closingReserve).toLocaleString("en-IE")} more than you have. A charity can't run a deficit with no reserves.`);
  else if (monthsOfReserves < 3) warnings.push(`Reserves would cover only ${monthsOfReserves.toFixed(1)} months. Most charities aim for at least three to six.`);
  if (infraGap > 0) warnings.push(`Infrastructure and security is €${infraGap.toLocaleString("en-IE")} short of what it needs. Outages and breaches become more likely.`);
  if (a.development < 10_000) warnings.push("Development is too low to maintain the service: bugs and security fixes will pile up.");
  if (a.fundraising < 5_000) warnings.push("Very little on fundraising: next year's income is likely to fall.");
  if (accessibilityTotal < 45_000) warnings.push("Accessibility and localisation is mostly the restricted grant: little extra for the people the service is for.");

  return { unrestrictedSpend, accessibilityTotal, closingReserve, monthsOfReserves, missionDelivery, serviceRisk, warnings };
}

export interface EventResponse {
  id: string;
  label: string;
  feedback: string;
}

export interface ScenarioEvent {
  id: string;
  title: string;
  text: string;
  apply: (b: Budget) => Budget;
  /** Ways to respond, each with feedback on the trade-off it makes. */
  responses: EventResponse[];
}

export const EVENTS: ScenarioEvent[] = [
  {
    id: "donations",
    title: "Donations fall by 20%",
    text: "A cost-of-living squeeze hits your donors. Unrestricted income drops by a fifth.",
    apply: (b) => ({ ...b, unrestrictedIncome: Math.round(b.unrestrictedIncome * 0.8) }),
    responses: [
      { id: "reserves", label: "Use reserves to cover the gap this year", feedback: "Reserves exist for shocks like this. Check how many months are left afterwards, and plan how to rebuild them." },
      { id: "cut", label: "Cut development spending", feedback: "It protects the organisation, but users feel it: slower fixes, and security updates that wait." },
      { id: "appeal", label: "Spend more on fundraising and launch an appeal", feedback: "New income takes time and costs money up front. It works best with reserves to bridge the gap." },
    ],
  },
  {
    id: "hosting",
    title: "Hosting prices rise",
    text: "Your cloud provider raises prices. Infrastructure now needs €6,000 more a year just to stand still.",
    apply: (b) => ({ ...b, infrastructureUplift: b.infrastructureUplift + 6_000 }),
    responses: [
      { id: "absorb", label: "Move €6,000 into infrastructure from elsewhere", feedback: "Security and uptime aren't optional for a public service. What did you cut to pay for it?" },
      { id: "ignore", label: "Leave the infrastructure budget as it is", feedback: "Service risk goes up. Outages hit the people who rely on the service most." },
      { id: "optimise", label: "Spend developer time cutting hosting costs", feedback: "Often the most sustainable fix (right-sizing, caching, a cheaper plan), but it takes time away from features." },
    ],
  },
  {
    id: "incident",
    title: "A security incident",
    text: "A compromised volunteer account is used to send phishing emails. Investigation, notification and fixes cost money from unrestricted funds (more if security was underfunded).",
    apply: (b) => ({ ...b, oneOffCosts: b.oneOffCosts + (b.allocation.infrastructure < 15_000 ? 12_000 : 8_000) }),
    responses: [
      { id: "pay-notify", label: "Pay from reserves and notify the people affected", feedback: "Transparent and lawful: a breach must be reported to the regulator within 72 hours where feasible." },
      { id: "use-grant", label: "Pay for it out of the accessibility grant", feedback: "You can't: that grant is restricted. Using it for something else breaks the funder's conditions." },
      { id: "prevent", label: "Raise next year's security budget and add two-factor sign-in", feedback: "Prevention is cheaper than incidents. Fund it from unrestricted money, not the restricted grant." },
    ],
  },
  {
    id: "contract",
    title: "A commercial customer offers a contract",
    text: "A local council offers €25,000 to customise the platform for them. The money is unrestricted, but the work pulls developers away from your own users.",
    apply: (b) => ({ ...b, unrestrictedIncome: b.unrestrictedIncome + 25_000 }),
    responses: [
      { id: "accept", label: "Accept and put the developers on it", feedback: "Welcome income, but watch for mission drift: your own users wait while you build for the council." },
      { id: "accept-capped", label: "Accept, cap the work, and release the features to everyone", feedback: "A balanced choice: the income funds the mission and the work benefits all your users." },
      { id: "decline", label: "Decline to stay focused", feedback: "Protects the roadmap, but leaves money on the table that could have built reserves." },
    ],
  },
];
