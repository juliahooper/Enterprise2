"use client";

import type { ReactElement } from "react";
import { describeKart, useKart, type Kart, type KartShape, type KartWheel } from "@/lib/kart";

/*
 * Both views are text maps, one character per pixel, drawn 1:1 with the landing scene's pixels.
 * Layers are stacked in order; after that, every empty pixel touching the kart becomes its
 * outline, so the kart reads against the dark track. The light comes from the top left, as in
 * the scene.
 *
 *   Body   D deep  b dark  B base  H lit side  L top light
 *   Trim   t dark  T base  U lit side  V top light
 *   Helmet m dark  M base  N lit side  P shine
 *   Fixed  K tyre  k tread  g lit tyre  h hub  S/s/O suit  w/W plate  x/X chrome  o hole  R/r tail light
 */
const INK = "#2B2350";
const OUTLINE = "#0B0820";
const PLATE_INK = INK;

const FIXED: Record<string, string> = {
  K: "#1E1C26",
  k: "#3B3946",
  g: "#646275",
  h: "#9A98A8",
  S: "#3A3170",
  s: "#241D4A",
  O: "#5A4F9A",
  w: "#FFFDF7",
  W: "#D6CFE6",
  x: "#E4E2EE",
  X: "#7D7A8C",
  o: OUTLINE,
  R: "#FF5A5A",
  r: "#B0203A",
};

/** On the right half of the rear view, a lit side faces away from the light. */
const MIRROR: Record<string, string> = { H: "b", U: "t", N: "m", g: "K", O: "s" };

interface Layer {
  /** Top left of the layer in the grid. */
  x?: number;
  y: number;
  rows: readonly string[];
  /** Rows are the left half only, mirrored for the right (rear view). */
  half?: boolean;
}

/** Where the number goes: the column its digits centre on, and the row they start on. */
interface Plate {
  cx: number;
  y: number;
}

/* ---------- Rear view: 32×28 ---------- */

const REAR_W = 32;
const REAR_H = 28;

const sym = (y: number, rows: readonly string[]): Layer => ({ y, rows, half: true });

const REAR_WHEELS: Record<KartWheel, Layer> = {
  std: sym(13, [
    "..gKKK",
    ".gKKKKK",
    ".gkkkkk",
    ".gKKKKh",
    ".gkkkkh",
    ".gKKKKh",
    ".gkkkkh",
    ".gKKKKK",
    ".gkkkkk",
    ".gKKKKK",
    ".gkkkkk",
    "..KKKK",
  ]),
  big: sym(11, [
    "..gKKKK",
    ".gKKKKKK",
    ".gkkkkkk",
    ".gKKKKKK",
    ".gKKKKKh",
    ".gkkkkkh",
    ".gKKKKKh",
    ".gKKKKKh",
    ".gkkkkkh",
    ".gKKKKKK",
    ".gKKKKKK",
    ".gkkkkkk",
    ".gKKKKKK",
    "..KKKKK",
  ]),
  slick: sym(14, [
    "..gKKK",
    ".gKKKKK",
    ".gkKKKK",
    ".gkKKKh",
    ".gkKKKh",
    ".UTTTTT",
    ".gkKKKh",
    ".gkKKKK",
    ".gKKKKK",
    ".gKKKKK",
    "..KKKK",
  ]),
};

/** The driver's shoulders, under the helmet. */
const REAR_SUIT = sym(7, [
  "..........OSSSSS",
  ".........OSSSSSS",
  "........OSSSSSSS",
  "........sSSSSSSS",
  "........ssssssss",
]);

const REAR_HELMET = sym(1, [
  "............PPPT",
  "...........NPPMT",
  "...........NPMMT",
  "...........NMMMT",
  "...........NMMMT",
  "...........mMMMT",
  "............mmmt",
]);

/** The body and its number plate (columns 11 to 20). */
const REAR_BODY: Record<KartShape, { layers: readonly Layer[]; plate: Plate }> = {
  classic: {
    plate: { cx: 15.5, y: 13 },
    layers: [
      sym(10, [
        ".........VVVVVVV",
        ".......LLLLLLLLL",
        ".......HRRBwwwww",
        ".......HrrBwwwww",
        ".......HBBBwwwww",
        ".......HBBBwwwww",
        ".......HBBBwwwww",
        ".......HBBBwwwww",
        ".......HBBBWWWWW",
        ".......bDDDDDDDD",
        "..VVVVVVVVVVVVVV",
        "..tttttttttttttt",
        ".......kkkkkkkkk",
      ]),
    ],
  },
  speed: {
    plate: { cx: 15.5, y: 14 },
    layers: [
      sym(8, [
        ".TT",
        ".VVVVVVVVVVVVVVV",
        ".UTTTTTTTTTTTTTT",
        ".ttttttttttttttt",
        ".tt......X",
        ".........X",
      ]),
      sym(13, [
        ".....LLLLLLwwwww",
        ".....HBRRBBwwwww",
        ".....HBrrBBwwwww",
        ".....HBBBBBwwwww",
        ".....HBBBBBwwwww",
        ".....HBBBBBwwwww",
        ".....bDDDDDWWWWW",
        "..VVVVVVVVVVVVVV",
        "..tttttttttttttt",
        ".......kkkkkkkkk",
      ]),
    ],
  },
  buggy: {
    plate: { cx: 15.5, y: 13 },
    layers: [
      sym(1, [
        "........VVVVVVVV",
        "........U",
        "........U",
        "........U",
        "........U",
        "........U",
        "........U",
        "........U",
        "........U",
      ]),
      sym(10, [
        "........LLLLLLLL",
        "........HBBBBBBB",
        "........HRRwwwww",
        "........Hrrwwwww",
        "........HBBwwwww",
        "........HBBwwwww",
        "........HBBwwwww",
        "........HBBwwwww",
        "........HBBWWWWW",
        "........bDDDDDDD",
        ".VVVVVVVVVVVVVVV",
        ".UTTTTTTTTTTTTTT",
        ".ttttttttttttttt",
        ".......kkkkkkkkk",
      ]),
    ],
  },
};

/** The exhaust pipe's end, on the body right of the plate (full-width rows). */
const REAR_EXHAUST: Layer = {
  y: 16,
  rows: [".....................xxX", ".....................xoX", ".....................XXX"],
};

/* ---------- Side view: 48×28, facing right ---------- */

/*
 * Same pixel size and ground row as the rear view: the tyres stand on row 24. The back of the
 * kart (left) faces the light, so its edges are lit and the nose's are shaded. The front tyres
 * are smaller than the back ones, as on a real kart.
 */
const SIDE_W = 48;
const SIDE_H = 28;
const GROUND = 24;

/** Tyre diameter and hub radius, back and front, and where each tyre's left edge sits. */
const SIDE_WHEELS: Record<KartWheel, { back: [x: number, d: number, hub: number]; front: [x: number, d: number, hub: number] }> = {
  std: { back: [3, 12, 2.4], front: [35, 10, 2] },
  big: { back: [2, 14, 2.9], front: [34, 12, 2.4] },
  slick: { back: [3, 11, 2.4], front: [35, 9, 2] },
};

/**
 * A tyre seen from the side, as a map: a disc lit on its top-left rim, a dark sidewall, and a
 * chrome hub. Treaded tyres get grooves round the rim; slicks get a trim-coloured band instead.
 */
function sideWheel(x: number, d: number, hub: number, slick: boolean): Layer {
  const c = (d - 1) / 2;
  const outer = d / 2;
  const rows = Array.from({ length: d }, (_, j) =>
    Array.from({ length: d }, (_, i) => {
      const dx = i - c;
      const dy = j - c;
      const r = Math.hypot(dx, dy);
      if (r > outer - 0.2) return ".";
      // 1 where the surface faces the light (top left), -1 where it faces away.
      const lit = r === 0 ? 0 : -(dx + dy) / (r * Math.SQRT2);
      if (r > outer - 1.2) {
        if (lit > 0.45) return "g";
        if (slick) return "K";
        const a = Math.atan2(dy, dx) + Math.PI;
        return Math.floor((a / (2 * Math.PI)) * d * 1.2) % 2 ? "k" : "K";
      }
      if (r > hub + 1) {
        if (slick && r < hub + 2) return lit > 0 ? "U" : "T";
        return "K";
      }
      if (r > hub) return "k";
      if (r < 0.75) return "o";
      if (r > hub - 0.9) return lit > 0.3 ? "h" : "X";
      return lit > 0.2 ? "x" : "h";
    }).join(""),
  );
  return { x, y: GROUND + 1 - d, rows };
}

/** The driver: suit, arms reaching to the wheel, and the steering wheel itself. */
const SIDE_DRIVER: Layer = {
  x: 15,
  y: 7,
  rows: [
    ".............K",
    ".............K",
    "OSSSSOOOOOOOKK",
    "OSSSSSSSSSSskK",
    "sSSSSs.......K",
    "sssss",
  ],
};

const SIDE_HELMET: Layer = {
  x: 16,
  y: 2,
  rows: [
    "...PPPMM",
    ".NPPMMMMMm",
    "NPMMMMMMMm",
    "NMMMMMoooo",
    "NMMMMMoxxo",
    "TTTTTTTTTt",
    ".mMMMMMmm",
  ],
};

/** The engine block over the back axle, with its exhaust pipe running back. */
const SIDE_ENGINE: Layer = {
  x: 1,
  y: 9,
  rows: ["....xxxxxX", "xxxxxXXXXX", "XXXXxxxxxX", "....XXXXXX"],
};

/** The seat back, leaning behind the driver. */
const SIDE_SEAT: Layer = { x: 12, y: 8, rows: ["UT", "UT", "UTt", ".Tt", ".Tt", ".Tt", ".Tt"] };

const SIDE_BODY: Record<KartShape, { layers: readonly Layer[]; plate: Plate }> = {
  classic: {
    plate: { cx: 24, y: 14 },
    layers: [
      {
        y: 12,
        rows: [
          "................LLLLLLLLLLLLLLLLL",
          "LLL............HBBBBwwwwwwwwwBBBBLLLL",
          "HBB............HBBBBwwwwwwwwwBBBBBBBBLLL",
          "RBB............HBBBBwwwwwwwwwBBBBBBBBBBBLLL",
          "rBB............HBBBBwwwwwwwwwBBBBBBBBBBBBBBLLL",
          "HBB............HBBBBwwwwwwwwwBBBBBBBBBBBBBBBBBLL",
          "HBB............HBBBBwwwwwwwwwBBBBBBBBBBBBBBBBBBb",
          "DDD............bDDDDWWWWWWWWWDDDDDDDDDDDDDDDDDDD",
          "VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV",
          "tttttttttttttttttttttttttttttttttttttttttttttttt",
        ],
      },
    ],
  },
  speed: {
    plate: { cx: 24, y: 15 },
    layers: [
      { x: 0, y: 5, rows: ["VVVVVVVVVV", "UTTTTTTTTt", ".ttttttt", "...X..X", "...X..X"] },
      {
        y: 13,
        rows: [
          "................LLLLLLLLLLLLLLLLL",
          "LLL............HBBBBwwwwwwwwwBBBBLLLLL",
          "RBB............HBBBBwwwwwwwwwBBBBBBBBBLLLL",
          "rBB............HBBBBwwwwwwwwwBBBBBBBBBBBBBLLLL",
          "HBB............HBBBBwwwwwwwwwBBBBBBBBBBBBBBBBBLL",
          "HBB............HBBBBwwwwwwwwwBBBBBBBBBBBBBBBBBBb",
          "HBB............HBBBBwwwwwwwwwBBBBBBBBBBBBBBBBBBb",
          "DDD............bDDDDWWWWWWWWWDDDDDDDDDDDDDDDDDDD",
          "TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT",
        ],
      },
    ],
  },
  buggy: {
    plate: { cx: 24, y: 13 },
    layers: [
      {
        y: 1,
        rows: [
          "............VVVVVVVVVVVVVVV",
          "............U..............T",
          "............U...............T",
          "............U...............T",
          "............U................T",
          "............U.................T",
          "............U.................T",
          "............U..................T",
          "............U...................T",
        ],
      },
      {
        y: 10,
        rows: [
          "................LLLLLLLLLLLLLLLLL",
          "LLL............HBBBBBBBBBBBBBBBBBBLLLLLLLLLLLL",
          "HBB............HBBBBwwwwwwwwwBBBBBBBBBBBBBBBBb",
          "RBB............HBBBBwwwwwwwwwBBBBBBBBBBBBBBBBwb",
          "rBB............HBBBBwwwwwwwwwBBBBBBBBBBBBBBBBb",
          "HBB............HBBBBwwwwwwwwwBBBBBBBBBBBBBBBBb",
          "HBB............HBBBBwwwwwwwwwBBBBBBBBBBBBBBBBb",
          "HBB............HBBBBwwwwwwwwwBBBBBBBBBBBBBBBBb",
          "HBB............HBBBBWWWWWWWWWBBBBBBBBBBBBBBBBb",
          "DDD............bDDDDDDDDDDDDDDDDDDDDDDDDDDDDDD",
          "VVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV",
          "UTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTt",
          "tttttttttttttttttttttttttttttttttttttttttttttttt",
        ],
      },
    ],
  },
};

/* ---------- Drawing ---------- */

/** 3×5 digits for the number plate. */
const DIGITS: Record<string, readonly string[]> = {
  "0": ["###", "#.#", "#.#", "#.#", "###"],
  "1": [".#.", "##.", ".#.", ".#.", "###"],
  "2": ["###", "..#", "###", "#..", "###"],
  "3": ["###", "..#", ".##", "..#", "###"],
  "4": ["#.#", "#.#", "###", "..#", "..#"],
  "5": ["###", "#..", "###", "..#", "###"],
  "6": ["###", "#..", "###", "#.#", "###"],
  "7": ["###", "..#", ".#.", ".#.", ".#."],
  "8": ["###", "#.#", "###", "#.#", "###"],
  "9": ["###", "#.#", "###", "..#", "###"],
};

function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Mixes `a` toward `b` by `t` (0 to 1). */
function mix(a: string, b: string, t: number): string {
  const [ar, ag, ab] = hexRgb(a);
  const [br, bg, bb] = hexRgb(b);
  const c = (x: number, y: number) => Math.round(x + (y - x) * t).toString(16).padStart(2, "0");
  return `#${c(ar, br)}${c(ag, bg)}${c(ab, bb)}`;
}

/**
 * Five tones from one colour: darker steps lean toward the scene's blue-violet shadow, lighter
 * ones toward warm light, so a flat swatch gets the same hue-shifted shading as the landscape.
 */
function tones(hex: string) {
  return {
    deep: mix(hex, "#140F33", 0.55),
    dark: mix(hex, "#2B2350", 0.35),
    base: hex,
    lit: mix(hex, "#FFF4D6", 0.3),
    top: mix(hex, "#FFFFFF", 0.55),
  };
}

type Grid = (string | null)[][];

/** Stacks the layers into a w×h grid in the kart's colours, adds the number, then the outline. */
function paintKart(kart: Kart, w: number, h: number, layers: readonly Layer[], plate: Plate): Grid {
  const body = tones(kart.body);
  const trim = tones(kart.trim);
  const helmet = tones(kart.helmet);
  const colours: Record<string, string> = {
    ...FIXED,
    D: body.deep, b: body.dark, B: body.base, H: body.lit, L: body.top,
    t: trim.dark, T: trim.base, U: trim.lit, V: trim.top,
    m: helmet.dark, M: helmet.base, N: helmet.lit, P: helmet.top,
  };
  const grid: Grid = Array.from({ length: h }, () => Array<string | null>(w).fill(null));
  const put = (x: number, y: number, ch: string | undefined) => {
    if (!ch || ch === "." || y < 0 || y >= h || x < 0 || x >= w) return;
    grid[y]![x] = colours[ch] ?? null;
  };
  for (const { x: left = 0, y, rows, half } of layers)
    rows.forEach((row, dy) => {
      [...row].forEach((ch, dx) => {
        put(left + dx, y + dy, ch);
        if (half) put(w - 1 - left - dx, y + dy, MIRROR[ch] ?? ch);
      });
    });

  // The number, centred on the plate.
  const digits = String(kart.num).split("");
  const start = Math.floor(plate.cx - (digits.length * 4 - 2) / 2);
  digits.forEach((d, i) =>
    DIGITS[d]?.forEach((row, dy) =>
      [...row].forEach((p, dx) => {
        if (p === "#") grid[plate.y + dy]![start + i * 4 + dx] = PLATE_INK;
      }),
    ),
  );

  // Outline: every empty pixel beside the kart (not diagonally, which keeps corners round).
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && grid[y]![x] !== null;
  const edge = grid.map((row, y) =>
    row.map((c, x) => c === null && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))),
  );
  edge.forEach((row, y) => row.forEach((e, x) => e && (grid[y]![x] = OUTLINE)));
  return grid;
}

/** The rear-view kart as rows of colours (null = empty), outline included. */
export function rearKartGrid(kart: Kart): Grid {
  const shape = REAR_BODY[kart.shape];
  // Back to front: driver, wheels, then the body and bumper in front of both.
  return paintKart(
    kart,
    REAR_W,
    REAR_H,
    [REAR_SUIT, REAR_HELMET, REAR_WHEELS[kart.wheel], ...shape.layers, REAR_EXHAUST],
    shape.plate,
  );
}

/** The side-view kart, facing right, as rows of colours (null = empty), outline included. */
export function sideKartGrid(kart: Kart): Grid {
  const shape = SIDE_BODY[kart.shape];
  const { back, front } = SIDE_WHEELS[kart.wheel];
  const slick = kart.wheel === "slick";
  // Back to front: seat, driver and engine, then the body round them, then the near tyres.
  return paintKart(
    kart,
    SIDE_W,
    SIDE_H,
    [
      SIDE_SEAT,
      SIDE_DRIVER,
      SIDE_HELMET,
      SIDE_ENGINE,
      ...shape.layers,
      sideWheel(back[0], back[1], back[2], slick),
      sideWheel(front[0], front[1], front[2], slick),
    ],
    shape.plate,
  );
}

/** One <rect> per horizontal run of a colour. */
function GridRects({ grid }: { grid: Grid }) {
  const rects: ReactElement[] = [];
  grid.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === c) end++;
      if (c) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={end - x} height={1} fill={c} />);
      x = end;
    }
  });
  return <>{rects}</>;
}

/** [x, y, width, opacity]: one row of the soft ground shadow, wider than the tyres. */
type ShadowRow = readonly [number, number, number, number];

const SHADOWS: Record<"rear" | "side", readonly ShadowRow[]> = {
  rear: [
    [4, 24, 24, 0.3],
    [1, 25, 30, 0.45],
    [2, 26, 28, 0.35],
    [6, 27, 20, 0.2],
  ],
  side: [
    [2, 24, 44, 0.3],
    [0, 25, 48, 0.45],
    [1, 26, 46, 0.35],
    [6, 27, 36, 0.2],
  ],
};

export const KART_GRID = { rear: { w: REAR_W, h: REAR_H }, side: { w: SIDE_W, h: SIDE_H } } as const;

/**
 * The player's kart as crisp pixel art. Pass `kart` to draw a specific one
 * (the garage preview); otherwise it draws the kart saved in this browser.
 * `scale` is pixels per grid cell: keep it a whole number so edges stay sharp.
 */
export function KartSprite({
  view,
  kart: given,
  scale = 4,
  className,
  decorative = false,
  shadow = true,
}: {
  view: "rear" | "side";
  kart?: Kart;
  scale?: number;
  className?: string;
  decorative?: boolean;
  shadow?: boolean;
}) {
  const saved = useKart();
  const kart = given ?? saved;
  const grid = KART_GRID[view];
  const a11y = decorative
    ? ({ "aria-hidden": true } as const)
    : ({ role: "img", "aria-label": describeKart(kart, view) } as const);
  return (
    <svg
      className={className}
      viewBox={`0 0 ${grid.w} ${grid.h}`}
      width={grid.w * scale}
      height={grid.h * scale}
      shapeRendering="crispEdges"
      focusable="false"
      {...a11y}
    >
      {shadow &&
        SHADOWS[view].map(([x, y, w, opacity]) => (
          <rect key={y} x={x} y={y} width={w} height={1} fill="#000" opacity={opacity} />
        ))}
      <GridRects grid={view === "rear" ? rearKartGrid(kart) : sideKartGrid(kart)} />
    </svg>
  );
}
