// The landing scene, drawn in code. build-pixel.mjs calls drawLanding() and writes three PNGs:
//
//   landing-sky.png     opaque: night-to-sunset sky, stars, far mountains, the cloud sea
//   landing-clouds.png  transparent strip of cumulus that the page drifts behind the islands
//   landing-scene.png   transparent: the four islands and their landmarks, bridges, hill and road
//
// Geometry (islands, bridges, kart spot) comes from lib/landing-scene.json, which the page also
// reads, so the chips and the kart drive always match the art.
//
// Drawn with the shared kit (kit.mjs), which describes the method.
// The sky's top rows are the page background (#0B0820), so the heading sits on the page colour.

import { Canvas, band, bezier, bt, clamp, fbm, hash, lerp, noise } from "./kit.mjs";

// ---------- palettes (dark to light) ----------
const SKY = ["#0B0820", "#100D2E", "#17153F", "#1F1F57", "#2A2A6E", "#3B3384", "#523B96", "#6B43A1", "#874DA9", "#A459AE", "#C268B1", "#DC7DB4", "#EF98B8"];
const FAR = { lit: "#9C8ACD", shade: "#7F6DB9", snowLit: "#EEE7FB", snowShade: "#C7BAE6", haze: "#B48BC8" };
const NEAR = { lit: "#7A63AF", shade: "#634E9D" };
const CLOUD = ["#A889C8", "#C3A5D9", "#DDC6E8", "#F1E2F3", "#FFF8FC"];
const GRASS = ["#1A4F47", "#226646", "#2E7F40", "#479B3D", "#6BB843", "#98D156", "#C2E46E"];
const ROCK = ["#2B1832", "#462334", "#653233", "#874A37", "#A86640", "#C5854D", "#DCA562"];
const TRACK = "#3A3846";
const LINE = "#F2EFF7";
const WATER = ["#3D79C4", "#5FA8D8", "#9ED9FF", "#E3F6FF"];
const STONE = ["#3F3B5E", "#615D82", "#8C89AA", "#BAB7D0"];
const INK = "#1C1830";
const WHITE = "#FFFDF7";

// ---------- sky layer ----------
function drawSky(W, H) {
  const c = new Canvas(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) c.px[y][x] = band(SKY, Math.pow(clamp((y - 6) / 184), 1.1), x, y, 0.4);

  // A sparse scatter of dim stars where the sky is darkest; the sky stays mostly plain.
  for (let y = 2; y < 80; y++)
    for (let x = 2; x < W - 2; x++) if (hash(x, y, 7) > 0.9975) c.set(x, y, "#8E84C2");

  // Two ridges of mountains, the far one snow-capped. Lit faces are left of each peak.
  const ridge = (peaks, slope) => (x) => {
    let best = Infinity, lit = true, peakY = 0;
    for (const [px, py] of peaks) {
      const y = py + Math.abs(x - px) * slope + (noise(x * 0.3, px, 9) - 0.5) * 2;
      if (y < best) { best = y; lit = x <= px; peakY = py; }
    }
    return { y: best, lit, peakY };
  };
  const far = ridge([[18, 150], [66, 137], [116, 152], [168, 133], [214, 149], [262, 135], [308, 148]], 0.78);
  const near = ridge([[0, 166], [44, 158], [98, 169], [150, 161], [206, 171], [252, 157], [300, 167]], 0.55);
  for (let x = 0; x < W; x++) {
    const f = far(x);
    for (let y = Math.ceil(f.y); y < 200; y++) {
      const snowLine = f.peakY + 7 + (hash(x, 1, 11) > 0.5 ? 1 : 0) + (x % 3 === 0 ? 1 : 0);
      let col = y < snowLine ? (f.lit ? FAR.snowLit : FAR.snowShade) : f.lit ? FAR.lit : FAR.shade;
      if (y > 170 && y >= snowLine && bt(x, y) < (y - 170) / 14) col = FAR.haze;
      c.set(x, y, col);
    }
    const n = near(x);
    for (let y = Math.ceil(n.y); y < 200; y++) c.set(x, y, n.lit ? NEAR.lit : NEAR.shade);
  }

  // Sea of clouds: two rows of puffs, lit from the top left, flat base.
  const rng = (i, s) => hash(i, s, 13);
  const puffRows = [
    { cy: 186, r: [9, 13], step: 15, seed: 1 },
    { cy: 195, r: [10, 15], step: 17, seed: 2 },
  ];
  for (const row of puffRows) {
    for (let i = -1, x = -6; x < W + 12; i++, x += row.step) {
      const px = x + (rng(i, row.seed) - 0.5) * 6;
      const r = lerp(row.r[0], row.r[1], rng(i, row.seed + 5));
      const cy = row.cy + (rng(i, row.seed + 9) - 0.5) * 4;
      c.ellipse(px, cy, r, r * 0.8, (xx, yy, u, v) => band(CLOUD, 0.58 - 0.5 * v - 0.22 * u, xx, yy, 0.35));
    }
  }
  for (let y = 200; y < H; y++) for (let x = 0; x < W; x++) c.px[y][x] = CLOUD[1];
  return c.px;
}

// ---------- drifting clouds (a strip that wraps left to right) ----------
function drawClouds(W) {
  const H = 40;
  const c = new Canvas(W, H);
  const wrapSet = (x, y, col) => c.set(((Math.round(x) % W) + W) % W, y, col);
  const clouds = [
    { x: 34, base: 30, puffs: [[0, 0, 7], [8, -4, 9], [17, -1, 7], [24, 2, 5], [-7, 3, 5]] },
    { x: 150, base: 22, puffs: [[0, 0, 5], [6, -3, 7], [14, -1, 5], [-5, 2, 4]] },
    { x: 246, base: 34, puffs: [[0, 0, 8], [10, -5, 10], [21, -1, 8], [29, 2, 6], [-8, 3, 5]] },
  ];
  for (const cl of clouds) {
    for (const [dx, dy, r] of cl.puffs) {
      const cx = cl.x + dx, cy = cl.base + dy;
      for (let y = Math.floor(cy - r); y <= cl.base + 3; y++)
        for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
          const u = (x - cx) / r, v = (y - cy) / r;
          if (u * u + v * v > 1 && y < cy) continue;
          if (Math.abs(u) > 1) continue;
          if (y > cl.base + 3) continue;
          if (y > cy && u * u + v * v > 1 && y > cl.base) continue;
          const flat = y >= cl.base + 2;
          const col = flat ? CLOUD[1] : band(CLOUD, 0.62 - 0.48 * v - 0.2 * u, x, y, 0.35);
          if (y >= 0 && y < H) wrapSet(x, y, col);
        }
    }
  }
  return c.px;
}

// ---------- islands ----------
function surfaceY(isl, x) {
  const dx = (x - isl.cx) / isl.hw;
  return isl.top + 5 + 6 * Math.sqrt(Math.max(0, 1 - dx * dx));
}

function drawIsland(c, isl, seed) {
  const { cx, top, hw, depth } = isl;
  const sy = top + 5;
  // Rock underside: an uneven cone with strata, lit from the left.
  for (let y = sy; y <= sy + depth; y++) {
    const t = (y - sy) / depth;
    const half = hw * (1 - Math.pow(t, 1.5)) + (noise(y * 0.35, seed, 21) - 0.5) * 4;
    const mid = cx + (noise(t * 2.5, seed, 22) - 0.5) * 8 * t;
    for (let x = Math.floor(mid - half); x <= Math.ceil(mid + half); x++) {
      const lx = (mid - x) / hw;
      const layer = Math.floor((y - sy + (noise(x * 0.12, y * 0.05, seed) - 0.5) * 3) / 5) % 2 ? 0.05 : -0.04;
      let v = 0.58 + 0.28 * lx - 0.38 * t + layer + (fbm(x * 0.08, y * 0.1, seed) - 0.5) * 0.1;
      if (x >= mid + half - 1) v -= 0.12;
      if (x <= mid - half + 1) v += 0.08;
      c.set(x, y, band(ROCK, v, x, y));
    }
  }
  // Cracks, one ramp step darker than the rock.
  for (let k = 0; k < 4; k++) {
    let x = cx + (hash(k, seed, 23) - 0.5) * hw * 1.2;
    const y0 = sy + 8 + hash(k, seed, 24) * depth * 0.3;
    const len = 6 + hash(k, seed, 25) * 10;
    for (let y = y0; y < y0 + len; y++) {
      if (hash(k, Math.round(y), 26) > 0.7) x += hash(k, Math.round(y), 27) > 0.5 ? 1 : -1;
      if (c.get(Math.round(x), Math.round(y))) c.set(x, y, ROCK[1]);
    }
  }
  // Grass lip along the front edge, with tufts hanging over the rock.
  for (let x = cx - hw; x <= cx + hw; x++) {
    const ye = Math.round(surfaceY(isl, x));
    const hang = hash(x, seed, 28) > 0.72 ? 2 : hash(x, seed, 29) > 0.5 ? 1 : 0;
    for (let y = ye - 1; y <= ye + 1 + hang; y++) c.set(x, y, y > ye + 1 ? GRASS[1] : GRASS[2]);
  }
  // Roots and vines hanging under the lip.
  for (let k = 0; k < 6; k++) {
    const x = Math.round(cx + (hash(k, seed, 30) - 0.5) * hw * 1.7);
    const ye = Math.round(surfaceY(isl, x)) + 2;
    const len = 3 + Math.round(hash(k, seed, 31) * 6);
    for (let y = ye; y < ye + len; y++) c.set(x + (y - ye > len / 2 && k % 2 ? 1 : 0), y, k % 3 ? GRASS[0] : ROCK[1]);
  }
  // Top surface, seen a little from above.
  c.ellipse(cx, sy, hw, 6, (x, y, u, v) => {
    let val = 0.64 - 0.2 * u - 0.22 * v + (fbm(x * 0.12, y * 0.3, seed + 3) - 0.5) * 0.12;
    if (v < -0.75) val += 0.12;
    return band(GRASS, val, x, y);
  });
  // Grass tufts on the surface.
  for (let k = 0; k < hw; k++) {
    const x = Math.round(cx + (hash(k, seed, 32) - 0.5) * hw * 1.8);
    const y = Math.round(sy + (hash(k, seed, 33) - 0.5) * 8);
    if ((x - cx) ** 2 / hw ** 2 + (y - sy) ** 2 / 36 < 0.8) c.set(x, y, GRASS[2]);
  }
}

function drawWaterfall(c, x, y0, y1) {
  for (let y = y0; y <= y1; y++) {
    const fade = (y - y0) / (y1 - y0);
    for (let i = 0; i < 3; i++) {
      if (fade > 0.75 && bt(x + i, y) < (fade - 0.75) * 4) continue;
      const streak = (y + i * 3) % 6 === 0;
      c.set(x + i, y, streak ? WATER[3] : i === 0 ? WATER[2] : WATER[1]);
    }
  }
  for (let k = 0; k < 10; k++) c.set(x - 2 + Math.round(hash(k, x, 34) * 6), y1 - Math.round(hash(k, x, 35) * 4), CLOUD[4]);
}

function drawTree(c, x, base, r, seed, cols = GRASS) {
  c.rect(x, base - r - 1, 2, r + 1, ROCK[2]);
  c.set(x, base - r - 1, ROCK[3]);
  const puffs = [[0, -r * 1.6, r], [-r * 0.7, -r * 1.2, r * 0.75], [r * 0.8, -r * 1.25, r * 0.7], [0.2 * r, -r * 2.2, r * 0.7]];
  for (const [dx, dy, rr] of puffs)
    c.ellipse(x + 1 + dx, base + dy, rr, rr, (xx, yy, u, v) =>
      band(cols, 0.55 - 0.32 * v - 0.25 * u + (hash(xx, yy, seed) > 0.85 ? -0.1 : 0), xx, yy));
}

function drawPine(c, x, base, h) {
  c.set(x, base, ROCK[2]);
  c.set(x, base - 1, ROCK[2]);
  for (let j = 0; j < h; j++) {
    const half = Math.floor(((j % 4) + 1 + j / 3) / 2);
    for (let i = -half; i <= half; i++) c.set(x + i, base - 2 - (h - 1 - j), i < 0 ? GRASS[2] : GRASS[1]);
  }
  c.set(x, base - 2 - h, "#FFFFFF");
}

// ---------- landmarks ----------
/** San Francisco: a span of the Golden Gate and the Y Combinator sign. */
function sanFrancisco(c, isl) {
  const RED = ["#8E2418", "#C2311F", "#E5432D"];
  const deck = 106;
  const towers = [24, 42];
  const topY = 90;
  // Cables: a sag between the towers, and side spans down to the deck ends.
  const cable = (x) => {
    if (x < towers[0]) return lerp(deck - 1, topY + 1, (x - 14) / (towers[0] - 14));
    if (x > towers[1] + 2) return lerp(topY + 1, deck - 1, (x - towers[1] - 2) / (52 - towers[1] - 2));
    const u = (x - towers[0] - 1) / (towers[1] - towers[0]) * 2 - 1;
    return topY + 1 + (deck - 4 - topY) * (1 - u * u);
  };
  for (let x = 14; x <= 52; x++) {
    const y = Math.round(cable(x));
    c.set(x, y, RED[2]);
    if (x % 3 === 0) for (let yy = y + 1; yy < deck; yy++) c.set(x, yy, RED[0]);
  }
  for (const tx of towers) {
    const base = Math.round(surfaceY(isl, tx + 1)) - 1;
    for (let y = topY; y <= base; y++) {
      c.set(tx, y, RED[2]);
      c.set(tx + 2, y, RED[1]);
      if (y === topY || (y - topY) % 6 === 0) c.set(tx + 1, y, RED[1]);
    }
    c.set(tx + 1, topY - 1, RED[2]);
  }
  c.rect(14, deck, 39, 1, RED[2]);
  c.rect(14, deck + 1, 39, 1, RED[0]);

  // Y Combinator: the orange square with the white Y, on two legs.
  const bx = 61, by = 87, s = 13;
  for (const lx of [bx + 3, bx + 9]) {
    const base = Math.round(surfaceY(isl, lx));
    for (let y = by + s; y <= base - 1; y++) c.set(lx, y, ROCK[1]);
  }
  c.rect(bx, by, s, s, "#F26522");
  c.rect(bx, by, s, 1, "#FF915A");
  c.rect(bx, by, 1, s, "#FF915A");
  c.rect(bx, by + s - 1, s, 1, "#A9441A");
  c.rect(bx + s - 1, by, 1, s, "#A9441A");
  const Y = ["##.....##", ".##...##.", "..##.##..", "...###...", "...###...", "...###...", "...###...", "...###..."];
  Y.forEach((row, j) => [...row].forEach((p, i) => p === "#" && c.set(bx + 2 + i, by + 2 + j, WHITE)));
}

/** Dublin: a brick warehouse with the DPL sign on its roof, and the striped Poolbeg chimneys. */
function dublin(c, isl) {
  const BRICK = ["#5E2A24", "#86392C", "#A84D36", "#C46A45"];
  const x0 = 101, x1 = 131, wallTop = 90;
  for (let x = x0; x <= x1; x++) {
    const base = Math.round(surfaceY(isl, x)) - 3;
    for (let y = wallTop; y <= base; y++) {
      let col = x === x0 ? BRICK[3] : x >= x1 - 1 ? BRICK[1] : BRICK[2];
      if ((y - wallTop) % 3 === 2 && (x + (Math.floor((y - wallTop) / 3) % 2) * 2) % 4 === 0) col = BRICK[1];
      c.set(x, y, col);
    }
  }
  c.rect(x0 - 1, wallTop - 2, x1 - x0 + 3, 1, "#4A4466");
  c.rect(x0 - 1, wallTop - 1, x1 - x0 + 3, 1, "#2E2A48");
  c.rect(x0 + 4, wallTop - 3, 18, 1, "#9ED9FF");
  // Arched, lit windows and a door.
  for (let x = x0 + 3; x < x1 - 2; x += 5) {
    c.rect(x, wallTop + 4, 3, 4, "#FFD27A");
    c.set(x + 1, wallTop + 3, "#FFD27A");
    c.rect(x, wallTop + 7, 3, 1, "#E8A94A");
  }
  c.rect(115, 99, 3, 5, "#2E2A48");
  c.set(116, 98, "#2E2A48");
  // The DPL sign on the roof.
  const sx = 108, sy = 77;
  c.rect(sx + 3, sy + 9, 1, 2, INK);
  c.rect(sx + 13, sy + 9, 1, 2, INK);
  c.rect(sx, sy, 17, 9, "#E9FFF4");
  c.rect(sx + 1, sy + 1, 15, 7, "#0F2A24");
  c.text(sx + 3, sy + 2, "DPL", "#3DF5A0");
  // Poolbeg chimneys: red and white bands, lit on the left.
  for (const [cx, topY] of [[140, 79], [146, 82]]) {
    const base = Math.round(surfaceY(isl, cx + 1)) - 2;
    for (let y = topY; y <= base; y++) {
      const red = Math.floor((y - topY) / 3) % 2 === 0;
      c.set(cx, y, red ? "#F0624A" : WHITE);
      c.set(cx + 1, y, red ? "#D9452B" : "#E6DDF0");
      c.set(cx + 2, y, red ? "#A8301E" : "#BDB2D2");
    }
    c.rect(cx, topY - 1, 3, 1, INK);
  }
  drawTree(c, 94, 108, 3, 4);
}

/** Zurich: a snowy peak and a glass Google office with the four-colour G. */
function zurich(c, isl) {
  // Mountain behind the office.
  const px = 178, py = 75;
  for (let y = py; y <= 104; y++) {
    const half = (y - py) * 0.62;
    for (let x = Math.round(px - half); x <= Math.round(px + half); x++) {
      const lit = x <= px;
      const snow = y < py + 8 + (hash(x, 3, 36) > 0.5 ? 1 : 0);
      c.set(x, y, snow ? (lit ? "#FFFFFF" : "#CBD4F0") : lit ? "#A6B0DE" : "#7A84B6");
    }
  }
  // Glass office.
  const x0 = 189, x1 = 219, roof = 81;
  for (let x = x0; x <= x1; x++) {
    const base = Math.round(surfaceY(isl, x)) - 3;
    for (let y = roof; y <= base; y++) {
      const frame = (x - x0) % 4 === 0 || (y - roof) % 4 === 0;
      const streak = (x - x0) + (y - roof) * 0.6;
      const glass = streak % 14 < 3 ? "#BDE6FF" : x > x1 - 8 ? "#3D79C4" : "#7CC8F5";
      c.set(x, y, frame ? "#2A4C8C" : glass);
    }
  }
  c.rect(x0 - 1, roof - 1, x1 - x0 + 3, 1, "#1E2F5C");
  c.rect(x0 - 1, roof - 2, x1 - x0 + 3, 1, "#5A6FA8");
  // The G on a white panel.
  const gx = 198, gy = 84;
  c.rect(gx, gy, 13, 13, WHITE);
  c.rect(gx, gy + 12, 13, 1, "#C9C6DA");
  const cx = gx + 6, cy = gy + 6;
  for (let y = gy + 1; y < gy + 12; y++)
    for (let x = gx + 1; x < gx + 12; x++) {
      const dx = x - cx, dy = y - cy;
      const d = Math.hypot(dx, dy);
      const bar = dy >= 0 && dy <= 1 && dx >= 0 && dx <= 4;
      if (!bar && (d < 2.6 || d > 4.8)) continue;
      const a = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (!bar && a > -52 && a < -2) continue;
      let col;
      if (bar || (a >= -2 && a < 42)) col = "#4285F4";
      else if (a >= 42 && a < 128) col = "#34A853";
      else if (a >= 128 || a < -158) col = "#FBBC05";
      else col = "#EA4335";
      c.set(x, y, col);
    }
  c.rect(202, 100, 4, 4, "#1E2F5C");
  drawPine(c, 171, 107, 7);
  drawPine(c, 223, 106, 6);
}

/** Geneva: the wooden Globe of Science, the CERN sign and the Jet d'Eau on the lake. */
function geneva(c, isl) {
  const WOOD = ["#4A2A1E", "#6B3C24", "#8E5530", "#B07443", "#C9935A"];
  const gx = 246, gy = 117, r = 11;
  for (let y = gy - r; y <= gy; y++)
    for (let x = gx - r; x <= gx + r; x++) {
      const u = (x - gx) / r, v = (y - gy) / r;
      if (u * u + v * v > 1) continue;
      let val = 0.62 - 0.35 * u - 0.3 * v;
      const rib = (y - gy) % 3 === 0 || Math.round(Math.asin(clamp(u)) * 6) !== Math.round(Math.asin(clamp((x + 1 - gx) / r)) * 6);
      if (rib) val -= 0.22;
      c.set(x, y, band(WOOD, val, x, y, 0.2));
    }
  // CERN sign: white board, blue rounded border and letters.
  const BLUE = "#1E5BC6";
  const bx = 260, by = 94;
  for (const lx of [bx + 3, bx + 16]) {
    const base = Math.round(surfaceY(isl, lx));
    for (let y = by + 9; y <= base - 1; y++) c.set(lx, y, "#5E5C70");
  }
  c.rect(bx + 1, by, 18, 9, BLUE);
  c.rect(bx, by + 1, 20, 7, BLUE);
  c.rect(bx + 1, by + 1, 18, 7, WHITE);
  c.text(bx + 2, by + 2, "CERN", BLUE);
  // Lake and fountain, with spray drifting right.
  c.ellipse(295, 118, 8, 2.2, (x, y, u) => (u < -0.3 ? WATER[2] : WATER[1]));
  for (let y = 86; y <= 117; y++) {
    c.set(295, y, y < 96 ? WATER[3] : WHITE);
    if (y > 108) c.set(294, y, WATER[3]);
  }
  for (const [dx, dy] of [[1, 0], [2, 1], [1, 2], [3, 3], [2, 4], [4, 5], [3, 7], [-1, 1], [5, 9]]) c.set(295 + dx, 86 + dy, WATER[3]);
  drawTree(c, 280, 121, 3, 5);
}

const LANDMARKS = { founder: sanFrancisco, startup: dublin, mnc: zurich, "not-for-profit": geneva };

// ---------- the race track: plain dark grey, one dashed white line on the straight ----------
/** A short stretch of track on an island top, from the branch's end to the landmark. */
function drawPath(c, [x0, y0], [x1, y1]) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = lerp(x0, x1, t), y = lerp(y0, y1, t);
    for (const [dx, dy] of [[-1, 0], [0, 0], [1, 0], [0, 1]]) c.set(x + dx, y + dy, TRACK);
  }
  c.ellipse(x1, y1, 2.5, 1.5, TRACK);
}

/**
 * Distance from (px, py) to the edge of a branch along a cubic curve (negative inside). The
 * branch narrows from 4.6 to 2.4 pixels either side of its centre as it goes away from the viewer.
 */
function branchField(curve) {
  const N = 260;
  const pts = Array.from({ length: N + 1 }, (_, i) => [...bezier(curve, i / N), lerp(4.6, 2.4, i / N)]);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const box = [Math.min(...xs) - 16, Math.min(...ys) - 16, Math.max(...xs) + 16, Math.max(...ys) + 16];
  return (px, py) => {
    if (px < box[0] || px > box[2] || py < box[1] || py > box[3]) return 99;
    let d = 99;
    for (const [x, y, half] of pts) d = Math.min(d, Math.hypot(px - x, py - y) - half);
    return d;
  };
}

/** Smooth minimum: like min(a, b), but rounds the corner where two shapes meet by about k pixels. */
function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
}

/**
 * The race track: the home straight from the bottom edge, splitting into a branch to each
 * island. Every piece is a distance field, joined with a smooth minimum, so the fork curves out
 * of the straight instead of meeting it at a corner. The blend is wide at the fork and tight
 * higher up, where the two middle branches run close together. Only the straight has a line.
 */
function drawRoads(c, H, geo, slugs) {
  const cx = geo.kart[0];
  const yTop = 193;
  const halfAt = (y) => 9 + (y - yTop) * 0.27; // wider nearer the viewer
  const straight = (x, y) => Math.max(Math.abs(x - cx) - halfAt(Math.max(y, yTop)), yTop - y);
  const branches = slugs.map((slug) => branchField(geo.islands[slug].bridge));
  for (let y = 90; y < H; y++) {
    const k = 1 + 9 * Math.min(1, Math.max(0, (y - 172) / 22));
    for (let x = 0; x < c.w; x++) {
      let d = straight(x + 0.5, y + 0.5);
      for (const f of branches) d = smin(d, f(x + 0.5, y + 0.5), k);
      if (d < 0) c.set(x, y, TRACK);
    }
  }
  // The dashed centre line, from partway down the straight. Perspective: z = K / (y - horizon),
  // so the dashes get longer towards the bottom.
  for (let y = yTop + 25; y < H; y++) {
    if (Math.floor((60 / (y - 168)) * 6) % 2 === 0) for (let x = cx - 1; x <= cx + 1; x++) c.set(x, y, LINE);
  }
}

function drawHill(c, W, H) {
  const crest = (x) => 192 + 14 * ((x - 160) / 160) ** 2 + (noise(x * 0.07, 1, 50) - 0.5) * 1.5;
  for (let x = 0; x < W; x++) {
    const top = Math.round(crest(x));
    for (let y = top; y < H; y++) {
      let v = 0.8 - Math.min(1, (y - top) / 75) * 0.62 + ((160 - x) / 160) * 0.06 + (fbm(x * 0.035, y * 0.07, 51) - 0.5) * 0.14;
      if (y === top) v = 0.97;
      c.set(x, y, band(GRASS, v, x, y));
    }
  }
  // Tufts, one step off the grass below them, and a few flowers.
  for (let k = 0; k < 260; k++) {
    const x = Math.round(hash(k, 1, 52) * W);
    const y = Math.round(crest(x) + 4 + hash(k, 2, 52) * (H - crest(x) - 6));
    const under = c.get(x, y);
    const i = GRASS.indexOf(under);
    if (i < 1) continue;
    c.set(x, y, GRASS[i - 1]);
    c.set(x - 1, y + 1, GRASS[i - 1]);
    c.set(x + 1, y + 1, GRASS[i - 1]);
    if (k % 9 === 0) c.set(x, y - 1, ["#FFD23F", "#FF8AC4", WHITE][k % 3]);
  }
  // A boulder on the left and two trees framing the view.
  c.ellipse(38, 216, 10, 5, (x, y, u, v) => band(STONE, 0.62 - 0.4 * v - 0.3 * u, x, y));
  c.ellipse(36, 221, 10, 1.5, GRASS[1]);
  drawTree(c, 20, 214, 7, 7);
  drawTree(c, 296, 216, 6, 8);
  drawTree(c, 284, 220, 4, 9);
  // Nearer the viewer, lower down the hill: bigger trees and a second boulder.
  drawTree(c, 62, 246, 9, 10);
  drawTree(c, 252, 250, 10, 11);
  drawTree(c, 8, 262, 8, 12);
  drawTree(c, 306, 266, 9, 13);
  c.ellipse(274, 236, 7, 3.5, (x, y, u, v) => band(STONE, 0.62 - 0.4 * v - 0.3 * u, x, y));
  c.ellipse(273, 240, 7, 1.2, GRASS[1]);
}

// ---------- assembly ----------
export function drawLanding(geo) {
  const [W, H] = geo.size;
  const sky = drawSky(W, H);
  const clouds = drawClouds(W);

  const c = new Canvas(W, H);
  const order = ["startup", "mnc", "founder", "not-for-profit"];
  const waterfalls = { founder: [22, 128], startup: [146, 112], "not-for-profit": [292, 125] };
  order.forEach((slug, i) => {
    const isl = geo.islands[slug];
    if (!isl) return;
    drawIsland(c, isl, i + 1);
    if (waterfalls[slug]) drawWaterfall(c, waterfalls[slug][0], waterfalls[slug][1], 186);
  });
  for (const slug of order) {
    const isl = geo.islands[slug];
    if (!isl) continue;
    drawPath(c, isl.bridge[3], isl.path);
    LANDMARKS[slug]?.(c, isl);
  }
  drawHill(c, W, H);
  drawRoads(c, H, geo, order.filter((slug) => geo.islands[slug]));
  return { sky, clouds, scene: c.px };
}
