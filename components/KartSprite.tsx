"use client";

import { describeKart, useKart, type Kart, type KartShape, type KartWheel } from "@/lib/kart";

/** [x, y, w, h, fill, opacity?]: fill is a part colour or a fixed hex. */
type Px = readonly [number, number, number, number, "body" | "trim" | "helmet" | `#${string}`, number?];

const INK = "#2B2350";
const TYRE = "#22212B";
const TREAD = "#3B3946";
const HUB = "#9A98A8";

/* Rear view, 24×22 grid. Wheels sit under the body. */
const REAR_WHEELS: Record<KartWheel, readonly Px[]> = {
  std: [
    [1, 13, 5, 7, TYRE], [18, 13, 5, 7, TYRE],
    [1, 15, 5, 1, TREAD], [1, 17, 5, 1, TREAD], [18, 15, 5, 1, TREAD], [18, 17, 5, 1, TREAD],
  ],
  big: [
    [0, 11, 6, 9, TYRE], [18, 11, 6, 9, TYRE],
    [0, 13, 6, 1, TREAD], [0, 16, 6, 1, TREAD], [18, 13, 6, 1, TREAD], [18, 16, 6, 1, TREAD],
  ],
  slick: [
    [1, 14, 5, 6, TYRE], [18, 14, 5, 6, TYRE],
    [1, 16, 5, 1, "trim"], [18, 16, 5, 1, "trim"],
  ],
};

const REAR_BODY: Record<KartShape, readonly Px[]> = {
  classic: [
    [5, 11, 14, 6, "body"], [4, 15, 16, 2, INK], [3, 8, 18, 2, "trim"],
    [7, 10, 1, 2, INK], [16, 10, 1, 2, INK],
  ],
  speed: [
    [4, 13, 16, 4, "body"], [3, 14, 1, 3, "trim"], [20, 14, 1, 3, "trim"], [4, 16, 16, 1, INK],
    [2, 9, 20, 2, "trim"], [6, 11, 1, 2, INK], [17, 11, 1, 2, INK],
  ],
  buggy: [
    [6, 10, 12, 7, "body"], [5, 15, 14, 2, INK],
    [6, 3, 1, 7, "trim"], [17, 3, 1, 7, "trim"], [6, 3, 12, 1, "trim"],
  ],
};

const REAR_TOP: readonly Px[] = [
  [8, 16, 2, 1, HUB], [14, 16, 2, 1, HUB],
  [9, 12, 6, 3, "#FFFDF7"],
];

const REAR_HELMET: readonly Px[] = [
  [9, 0, 6, 1, "helmet"], [8, 1, 8, 6, "helmet"], [8, 3, 8, 1, "trim"], [11, 1, 2, 6, "trim", 0.5],
];

/* Side view, 34×20 grid, facing right. Wheels go on top. */
const SIDE_BODY: Record<KartShape, readonly Px[]> = {
  classic: [
    [6, 11, 21, 4, "body"], [27, 12, 4, 3, "body"], [31, 13, 1, 2, "trim"],
    [9, 7, 2, 4, "trim"], [2, 7, 6, 2, "trim"], [4, 9, 1, 2, INK],
  ],
  speed: [
    [4, 12, 25, 3, "body"], [29, 13, 4, 2, "body"], [1, 8, 7, 2, "trim"], [3, 10, 1, 2, INK],
    [8, 11, 18, 1, "trim"],
  ],
  buggy: [
    [7, 9, 18, 6, "body"], [25, 11, 3, 4, "body"],
    [10, 2, 1, 7, "trim"], [20, 2, 1, 7, "trim"], [10, 2, 11, 1, "trim"],
  ],
};

const SIDE_DRIVER: readonly Px[] = [
  [12, 7, 5, 4, INK],
  [12, 2, 6, 5, "helmet"], [16, 3, 2, 2, INK], [12, 4, 4, 1, "trim"],
];

const SIDE_WHEELS: Record<KartWheel, readonly Px[]> = {
  std: [[5, 14, 6, 6, TYRE], [23, 14, 6, 6, TYRE], [7, 16, 2, 2, HUB], [25, 16, 2, 2, HUB]],
  big: [[4, 13, 7, 7, TYRE], [23, 13, 7, 7, TYRE], [6, 15, 3, 3, HUB], [25, 15, 3, 3, HUB]],
  slick: [[5, 15, 6, 5, TYRE], [23, 15, 6, 5, TYRE], [5, 17, 6, 1, "trim"], [23, 17, 6, 1, "trim"]],
};

function Rects({ px, kart }: { px: readonly Px[]; kart: Kart }) {
  return (
    <>
      {px.map(([x, y, w, h, fill, opacity], i) => (
        <rect
          key={i}
          x={x}
          y={y}
          width={w}
          height={h}
          fill={fill === "body" ? kart.body : fill === "trim" ? kart.trim : fill === "helmet" ? kart.helmet : fill}
          opacity={opacity}
        />
      ))}
    </>
  );
}

export const KART_GRID = { rear: { w: 24, h: 22 }, side: { w: 34, h: 20 } } as const;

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
      {view === "rear" ? (
        <>
          {shadow && <rect x="2" y="20" width="20" height="2" fill="#000" opacity={0.33} />}
          <Rects px={REAR_WHEELS[kart.wheel]} kart={kart} />
          <rect x="8" y="7" width="8" height="5" fill={INK} />
          <Rects px={REAR_BODY[kart.shape]} kart={kart} />
          <Rects px={REAR_TOP} kart={kart} />
          <text x="12" y="14.4" fontSize="1.8" textAnchor="middle" fill={INK} className="kart-num">
            {kart.num}
          </text>
          <Rects px={REAR_HELMET} kart={kart} />
        </>
      ) : (
        <>
          <Rects px={SIDE_BODY[kart.shape]} kart={kart} />
          <Rects px={SIDE_DRIVER} kart={kart} />
          <text x="20" y="14.3" fontSize="2" fill="#FFFDF7" className="kart-num">
            {kart.num}
          </text>
          <Rects px={SIDE_WHEELS[kart.wheel]} kart={kart} />
        </>
      )}
    </svg>
  );
}
