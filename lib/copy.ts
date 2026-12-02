/**
 * Every game-flavoured label on the site, in one place so the vocabulary can change
 * without hunting through components. Plain sentence case, active verbs.
 */

export const SITE_NAME = "ISE Grand Prix";

export const VOCAB = {
  world: "World",
  checkpoint: "Checkpoint",
  kart: "Your kart",
  coins: "Coins",
  fitCheck: "Fit check",
  ghostLaps: "Ghost laps",
  finishLine: "Finish line",
  beforeYouRace: "Before you race",
} as const;

export const COPY = {
  landingH1: "You've finished ISE. Which road do you take?",
  landingStrip:
    "Four careers, four worlds, four checkpoints each. Pick a road, imagine yourself in it, and clear a mini-game at every checkpoint. Not sure? The fit check scores you for each one.",
  landingSceneAlt:
    "Floating islands above a sea of clouds. From a grassy cliff in the foreground, your kart faces a golden road that forks into four plank bridges: San Francisco, Dublin, Zurich and Geneva.",
  pickYourRoad: "Pick your road",
  buildYourKart: "Build your kart",
  whichWorld: "Which world am I?",
  sources: "Sources",
  worldMap: "World map",
  whichWorldBody:
    "Not sure which road fits? Every world has a fit check: six quick questions that score how well that road suits you. Take it in each world and compare your four scores.",

  chooseCheckpoint: "Choose a checkpoint",
  chooseCheckpointLead: "Four topics, each with a mini-game. Race them in any order.",
  moreCheckpoints: "More checkpoints",
  race: "Race",
  cleared: "Cleared",
  gameTbc: "Mini-game TBC",
  whatThisRoadIs: "What this road is",
  imagineYourself: "Imagine yourself",
  racerProfile: "Racer profile",
  preRaceLead: "Your answers stay in this browser, and the finish line shows them back to you.",
  yourQuickAnswer: "Your quick answer",
  preRaceEmpty: "Pre-race questions are coming soon.",
  ghostLapsEmpty: "Ghost laps are coming soon.",
  finishLocked:
    "Reflection questions unlock when you clear all four checkpoints. They take you back to your pre-race answers so you can see what changed.",
  showAnyway: "Show the questions anyway",
  finishEmpty: "Reflection questions are coming soon.",
  yourAnswer: "Your answer",
  yourPreRace: "Before the race you said",
  moreFromLead: "More from the path lead",
  draftTag: "Draft: path lead to review",

  lap: "Lap",
  backTo: (city: string) => `Back to ${city}`,
  toFinishLine: "Finish line: reflection questions",

  garageLead:
    "Pick it once. Your kart waits on the cliff on the world map, drives to whichever world you choose, and sits at the start line of every checkpoint.",
  garageNote: "Saved in this browser only. No account and no personal data: the name can be anything.",
  saveKart: "Save and back to the map",
  randomise: "Randomise",

  notFound: "Off the track. This page doesn't exist.",
  backToMap: "Back to the world map",

  footer: "Enterprise II project, ISE",
  aboutLink: "Sources and AI use",
} as const;

/** Fit-check heading wording per path ("Is the founder road for you?"). */
export const FIT_ROAD: Record<string, string> = {
  founder: "founder",
  startup: "startup",
  mnc: "multinational",
  "not-for-profit": "mission",
};

/** Fallbacks when a world.yaml is missing (a new path folder still renders). */
export const WORLD_FALLBACK: Record<string, { city: string; accent: string; banner: string; number: number }> = {
  founder: { city: "San Francisco", accent: "#FF8A5C", banner: "/pixel/banners/san-francisco.svg", number: 1 },
  startup: { city: "Dublin", accent: "#3DF5A0", banner: "/pixel/banners/dublin.svg", number: 2 },
  mnc: { city: "Zurich", accent: "#5FB6FF", banner: "/pixel/banners/zurich.svg", number: 3 },
  "not-for-profit": { city: "Geneva", accent: "#C08BFF", banner: "/pixel/banners/geneva.svg", number: 4 },
};

/** Banner descriptions: what the pixel art shows, for screen readers. */
export const BANNER_ALT: Record<string, string> = {
  "san-francisco":
    "Pixel art of San Francisco at golden sunset: the Golden Gate Bridge, the skyline and the Transamerica Pyramid, and a small startup office with an orange stripe.",
  dublin:
    "Pixel art of Dublin in the evening drizzle: the Samuel Beckett harp bridge over the Liffey, the brick CHQ warehouse, the tilted Convention Centre and the red-and-white Poolbeg chimneys.",
  zurich:
    "Pixel art of Zurich at a snowy blue hour: snow-capped Alps, the Grossmünster twin towers, glass offices at Europaallee and a blue-and-white tram.",
  geneva:
    "Pixel art of Geneva on a clear starry night: Mont Blanc, the wooden globe at CERN, the Palais des Nations with its row of flags and the Jet d'Eau on the lake.",
};

/** City slug used in /pixel paths ("San Francisco" -> "san-francisco"). */
export function citySlug(city: string): string {
  return city
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
