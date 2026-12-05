// The four city banners (160x48), drawn in code with the same kit and method as the landing scene.
// build-pixel.mjs calls drawBanner(city) and writes each one as an SVG.
//
// Every banner shares one layout, so the player's kart (placed by CityBanner) always lands on
// the road:
//
//   y  0-29   sky, far mountains and the city's landmarks (the page crops up to ~12 rows off
//             the top on wide screens, so nothing important sits above y 12)
//   y 30-37   water or quay: the near bank, with reflections of what stands above it
//   y 38-39   a racing kerb in the world's accent and white
//   y 40-47   the road, with a dashed centre line on y 43
//
// Light comes from the top left in every city (the sun in San Francisco, the moon in Geneva).

import { Canvas, band, bt, clamp, fbm, hash, lerp, mixHex, noise, rgbOf } from "./kit.mjs";

export const W = 160;
export const H = 48;
const KERB_Y = 38;
const ROAD_Y = 40;

// ---------- helpers ----------
const dist2 = (a, b) => {
  const A = rgbOf(a), B = rgbOf(b);
  return (A[0] - B[0]) ** 2 + (A[1] - B[1]) ** 2 + (A[2] - B[2]) ** 2;
};
const nearest = (hex, pal) => pal.reduce((best, p) => (dist2(hex, p) < dist2(hex, best) ? p : best), pal[0]);

/** Sky from the top to row y1, in flat bands of `ramp` (listed top to bottom). */
function sky(c, ramp, y1, { curve = 1, lift } = {}) {
  for (let y = 0; y < y1; y++)
    for (let x = 0; x < W; x++) {
      const v = Math.pow(clamp(y / (y1 - 1)), curve) + (lift ? lift(x, y) : 0);
      c.px[y][x] = band(ramp, v, x, y, 0.4);
    }
}

/** Stars: rare dim points, rarer bright ones. Drawn before everything else, so buildings cover them. */
function stars(c, { maxY, seed, dim, bright, dens = 0.012 }) {
  for (let y = 1; y < maxY; y++)
    for (let x = 1; x < W - 1; x++) {
      const h = hash(x, y, seed);
      if (h > 1 - dens * 0.25) c.set(x, y, bright);
      else if (h > 1 - dens) c.set(x, y, dim);
    }
}

/** A four-point sparkle. */
function sparkle(c, x, y, core, arm) {
  c.set(x, y, core);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) c.set(x + dx, y + dy, arm);
}

/**
 * A mountain ridge. Each peak's left face is lit; the line between lit and shade wanders a little
 * down from the summit. Snow covers the top `snowDepth` rows of each peak; haze fades the foot.
 */
function ridge(c, { peaks, slope, base, rock, snow, snowDepth = 0, seed = 0, haze, hazeFrom }) {
  for (let x = 0; x < W; x++) {
    let best = Infinity, peak = null;
    for (const p of peaks) {
      const y = p[1] + Math.abs(x - p[0]) * slope + (noise(x * 0.3, p[0], seed) - 0.5) * 1.6;
      if (y < best) { best = y; peak = p; }
    }
    for (let y = Math.ceil(best); y < base; y++) {
      const fall = (y - peak[1]) / 10;
      const lit = x <= peak[0] + Math.round((noise(y * 0.45, peak[0] * 0.1, seed + 3) - 0.5) * 4 * fall);
      const snowLine = peak[1] + snowDepth + (hash(x, 1, seed) > 0.5 ? 1 : 0) + (x % 3 === 0 ? 1 : 0);
      let col = snow && y < snowLine ? (lit ? snow[0] : snow[1]) : lit ? rock[0] : rock[1];
      if (haze && y >= hazeFrom && bt(x, y) < ((y - hazeFrom) / (base - hazeFrom)) * 0.85) col = haze;
      c.set(x, y, col);
    }
  }
}

/**
 * A building seen front-on: a face, a shaded strip on its right (the side away from the light),
 * a lit cornice, and a grid of windows, some lit.
 */
function block(c, { x, w, top, base, face, side, sideW = 2, cap, win, lights, winOn = 0.4, step = [2, 2], seed = 0, from = 2 }) {
  for (let y = top; y < base; y++) for (let i = 0; i < w; i++) c.set(x + i, y, i >= w - sideW ? side : face);
  if (cap) c.rect(x, top, w - sideW, 1, cap);
  if (!lights) return;
  for (let y = top + from; y < base - 1; y += step[1])
    for (let xx = x + 1; xx < x + w - 1; xx += step[0]) {
      const onSide = xx >= x + w - sideW;
      if (hash(xx, y, seed) < winOn) c.set(xx, y, onSide ? lights[1] : lights[0]);
      else if (win) c.set(xx, y, win);
    }
}

/**
 * Water from row y0 to y1 (and from x0 to x1): it mirrors what stands above the line, wobbled
 * by slow ripples, darkened with depth, and snapped to the water palette so it keeps its hues.
 * Thin horizontal streaks, one step darker, read as wind on the surface.
 */
function water(c, y0, y1, pal, { deep, seed = 0, x0 = 0, x1 = W, ripple = 1, k0 = 0.3, k1 = 0.65, glitter } = {}) {
  const src = c.px.map((r) => r.slice());
  for (let y = y0; y < y1; y++) {
    const d = y - y0, t = d / Math.max(1, y1 - y0 - 1);
    for (let x = x0; x < x1; x++) {
      const wob = Math.round((noise(x * 0.11, y * 0.9, seed) - 0.5) * 2 * ripple * (0.5 + t));
      const s = src[y0 - 1 - d]?.[Math.max(0, Math.min(W - 1, x + wob))] ?? deep;
      let k = lerp(k0, k1, t);
      if (noise(x * 0.06, y * 1.4, seed + 5) > 0.66) k += 0.22;
      c.px[y][x] = nearest(mixHex(s, deep, Math.min(1, k)), pal);
      if (glitter && Math.abs(x - glitter.x) < 2 + d * 1.6 && noise(x * 0.5, y * 3, seed + 9) > 0.5 + Math.abs(x - glitter.x) / (8 + d * 6))
        c.px[y][x] = glitter.cols[d < 2 ? 0 : 1];
    }
  }
}

/** The racing kerb (4-pixel blocks, accent and white, lit top row) and the road with its centre line. */
function road(c, { accent, asphalt, line, seed = 0 }) {
  const accentShade = mixHex(accent, "#1C1440", 0.35);
  for (let x = 0; x < W; x++) {
    const red = Math.floor(x / 4) % 2 === 0;
    c.set(x, KERB_Y, red ? accent : "#FFFDF7");
    c.set(x, KERB_Y + 1, red ? accentShade : "#C9C3DC");
  }
  for (let y = ROAD_Y; y < H; y++)
    for (let x = 0; x < W; x++) {
      const v = y === ROAD_Y ? 0 : 0.7 - ((y - ROAD_Y) / 8) * 0.35 + (fbm(x * 0.04, y * 0.2, seed) - 0.5) * 0.08;
      c.set(x, y, band(asphalt, v, x, y, 0.3));
    }
  for (let x = 0; x < W; x++) if (x % 12 >= 4 && x % 12 <= 9) c.set(x, 43, line);
}

/** Thin falling streaks (rain) or flakes (snow), skipping the road's centre line. */
function weather(c, { kind, count, seed, cols, maxY = H }) {
  for (let i = 0; i < count; i++) {
    const x = Math.floor(hash(i, 1, seed) * W);
    const y = Math.floor(hash(i, 2, seed) * maxY);
    const col = cols[i % cols.length];
    if (kind === "rain") {
      for (const [dx, dy] of [[0, 0], [0, 1], [-1, 2], [-1, 3]]) c.set(x + dx, y + dy, col);
    } else {
      c.set(x, y, col);
    }
  }
}

/** A palm tree in silhouette: a curved trunk and drooping fronds. */
function palm(c, x, base, h, col, lean = 1) {
  for (let j = 0; j <= h; j++) c.set(x + Math.round(((j / h) ** 2) * 1.5 * lean), base - j, col);
  const tx = x + Math.round(1.5 * lean), ty = base - h;
  const fronds = [
    [[-1, -1], [-2, -1], [-3, -1], [-4, 0], [-5, 1]],
    [[1, -1], [2, -1], [3, -1], [4, 0], [5, 1]],
    [[-1, 0], [-2, 1], [-3, 2], [-3, 3]],
    [[1, 0], [2, 1], [3, 2], [3, 3]],
    [[0, -1], [-1, -2], [-2, -3]],
    [[0, -1], [1, -2], [2, -2], [3, -3]],
  ];
  c.set(tx, ty, col);
  for (const f of fronds) for (const [dx, dy] of f) c.set(tx + dx, ty + dy, col);
}

/** A gull: two wing strokes. */
function gull(c, x, y, col) {
  for (const [dx, dy] of [[-2, 0], [-1, -1], [0, 0], [1, -1], [2, 0]]) c.set(x + dx, y + dy, col);
}

/** A street lamp on the quay, with a soft dithered halo on the pixels around its head. */
function lamp(c, x, top, base, { post, light, halo }) {
  for (let y = top + 1; y < base; y++) c.set(x, y, post);
  c.rect(x - 1, top - 1, 3, 1, post);
  c.rect(x - 1, top, 3, 1, light);
  if (!halo) return;
  for (let y = top - 3; y <= top + 3; y++)
    for (let xx = x - 3; xx <= x + 3; xx++) {
      const d = Math.hypot(xx - x, (y - top) * 1.2);
      if (d < 1.6 || d > 3.2) continue;
      if (xx === x && y > top) continue;
      if (bt(xx, y) < 0.42 * (1 - (d - 1.6) / 1.6) + 0.12) c.set(xx, y, halo);
    }
}

// ---------- San Francisco: golden sunset ----------
function sanFrancisco() {
  const c = new Canvas(W, H);
  const SKY = ["#1A1038", "#251548", "#331A58", "#4A2066", "#652870", "#863276", "#A63F78", "#C44F74", "#DD656C", "#EF8163", "#F9A05C", "#FFC161", "#FFDE84"];
  sky(c, SKY, 30, { curve: 0.85 });
  // The sun, low on the left, half behind the headlands; a ring of glow one step lighter than the sky.
  // Glow: one flat colour around the sun, dithered only along its outer edge.
  for (let y = 10; y < 30; y++)
    for (let x = 8; x < 38; x++) {
      const d = Math.hypot(x - 22, (y - 21) * 1.15);
      if (d < 8 || (d < 9.2 && bt(x, y) < (9.2 - d) / 1.2)) c.set(x, y, "#FFD47E");
    }
  c.ellipse(22, 21, 5.6, 5.6, (x, y, u, v) => (u * u + v * v < 0.42 && u + v < 0.2 ? "#FFF8DA" : "#FFE48F"));
  gull(c, 62, 14, "#3A1E4E");
  gull(c, 70, 12, "#3A1E4E");
  gull(c, 77, 16, "#4E2660");

  // Hills behind the city (hazy, lit by the low sun), then the Marin Headlands in silhouette.
  ridge(c, { peaks: [[98, 25], [124, 22], [152, 24]], slope: 0.34, base: 30, rock: ["#C86A82", "#AE5C7C"], seed: 3 });
  ridge(c, { peaks: [[4, 19], [30, 22], [54, 25], [72, 28]], slope: 0.42, base: 30, rock: ["#7E4278", "#62346C"], seed: 1 });

  // The Golden Gate Bridge: two towers, a sagging main cable with suspenders, side spans.
  const OR = ["#4A1630", "#7E2228", "#B5321F", "#E04A26", "#FF7A3D"];
  const deck = 25, topY = 12, t1 = 14, t2 = 46;
  const cable = (x) => {
    if (x < t1) return lerp(20, topY, x / t1);
    if (x > t2) return lerp(topY, deck - 1, (x - t2) / (74 - t2));
    const u = ((x - t1) / (t2 - t1)) * 2 - 1;
    return topY + (deck - 2 - topY) * (1 - u * u);
  };
  for (let x = 0; x <= 74; x++) {
    const y = Math.round(cable(x));
    c.set(x, y, OR[3]);
    if (x % 2 === 0) for (let yy = y + 1; yy < deck; yy++) c.set(x, yy, OR[1]);
  }
  c.rect(0, deck, 76, 1, OR[3]);
  c.rect(0, deck + 1, 76, 1, OR[1]);
  for (let x = 0; x < 76; x += 2) c.set(x, deck + 2, OR[0]);
  for (const tx of [t1 - 2, t2 - 2]) {
    for (let y = topY; y < 31; y++) {
      c.set(tx, y, OR[4]);
      c.set(tx + 1, y, OR[3]);
      c.set(tx + 3, y, OR[2]);
      c.set(tx + 4, y, OR[1]);
    }
    for (const y of [topY, topY + 4, topY + 8]) c.rect(tx + 2, y, 1, 2, OR[2]);
    c.rect(tx + 1, topY - 1, 3, 1, OR[3]);
  }

  // The city on the right: Telegraph Hill with Coit Tower, towers, the Transamerica Pyramid.
  c.ellipse(90, 31, 11, 6, (x, y, u) => (u < -0.3 ? "#6A3868" : "#4E2C5E"));
  c.rect(89, 19, 1, 8, "#F2C9A8");
  c.rect(90, 19, 1, 8, "#D49A8E");
  c.rect(91, 19, 1, 8, "#9E6A7E");
  c.rect(88, 18, 5, 1, "#D49A8E");
  const BLD = { face: "#6E3A6C", side: "#4A2858", cap: "#D47A7A", win: "#3A2052", lights: ["#FFD27A", "#D9975E"] };
  const towers = [[100, 7, 20], [107, 6, 23], [125, 8, 16], [133, 6, 21], [139, 9, 13], [148, 6, 19], [154, 6, 24]];
  towers.forEach(([x, w, top], i) => block(c, { ...BLD, x, w, top, base: 30, seed: 40 + i, winOn: 0.35 }));
  // Sunset glint down the lit edge of the two tallest towers.
  for (const [x, top] of [[125, 16], [139, 13]]) for (let y = top + 1; y < 30; y++) if (bt(x, y) < 0.6) c.set(x, y, "#F5A86A");
  for (let y = 7; y < 30; y++) {
    const half = y < 10 ? 0 : (y - 10) * 0.23;
    for (let x = Math.round(118 - half); x <= Math.round(118 + half); x++) {
      let col = x <= 118 ? "#F0CDB4" : "#A8788E";
      if (y > 12 && y % 3 === 0 && x !== 118) col = x < 118 ? "#D7AE9C" : "#8E6680";
      c.set(x, y, col);
    }
  }

  // The bay mirrors the sky, the sun, the bridge and the city; then the Embarcadero sea wall.
  const BAY = ["#1E1238", "#2E1848", "#45205A", "#62286A", "#863276", "#AE4474", "#D8606A", "#F08A5E", "#FFB45C", "#FFD884", "#FFF0BC"];
  water(c, 30, 36, BAY, { deep: "#1E1238", seed: 5, k0: 0.12, k1: 0.45, glitter: { x: 22, cols: ["#FFF0BC", "#FFD884"] } });
  c.rect(0, 36, W, 1, "#B06A7A");
  c.rect(0, 37, W, 1, "#6E3E66");
  for (const [x, h, lean] of [[96, 9, 1], [131, 10, -1], [150, 8, 1]]) palm(c, x, 35, h, "#2A1A3E", lean);

  road(c, { accent: "#FF8A5C", asphalt: ["#1E1630", "#2A2140", "#382C4C", "#4A3A58"], line: "#FFE9C8", seed: 7 });
  return c.px;
}

// ---------- Dublin: evening drizzle ----------
function dublin() {
  const c = new Canvas(W, H);
  const SKY = ["#121433", "#171B40", "#1D234C", "#252C58", "#2F3663", "#3B416D", "#4A4C76", "#5B587E", "#6E6585", "#83738B", "#9A8290"];
  // Low stratus: long soft bands, one step lighter than the sky behind them.
  const cloud = (x, y) => (fbm(x * 0.03 + y * 0.05, y * 0.2, 11) > 0.56 ? 0.1 : 0);
  sky(c, SKY, 30, { curve: 1, lift: cloud });

  // Far right: the Poolbeg chimneys in the haze, docklands blocks in front of them.
  for (const [x, top] of [[141, 11], [150, 14]]) {
    for (let y = top; y < 30; y++) {
      const red = Math.floor((y - top) / 3) % 2 === 0;
      c.set(x, y, red ? "#C25A5E" : "#D8D0E0");
      c.set(x + 1, y, red ? "#A84A58" : "#B8B2CC");
      c.set(x + 2, y, red ? "#8A3E54" : "#9A94B4");
    }
    c.rect(x, top - 1, 3, 1, "#2A2640");
    c.set(x + 1, top - 2, "#FF5A4A");
  }
  const DOCK = { face: "#2E3260", side: "#252A52", cap: "#4A4C7A", lights: ["#E8B86A", "#B88A5A"], winOn: 0.28 };
  [[84, 9, 22], [93, 8, 19], [126, 8, 21], [134, 7, 24], [145, 6, 23], [155, 6, 20]].forEach(([x, w, top], i) =>
    block(c, { ...DOCK, x, w, top, base: 30, seed: 60 + i }));

  // The Convention Centre: a dark glass block, one lit floor in three, with its glass drum
  // leaning out of the front: a slanted tube, lit warm inside, rimmed in pale steel.
  for (let y = 17; y < 30; y++)
    for (let x = 100; x < 126; x++) c.set(x, y, (y - 17) % 3 === 2 ? "#E2B266" : x > 122 ? "#1E2A48" : "#2A3A5E");
  c.rect(100, 16, 23, 1, "#4A5A84");
  const tilt = (-24 * Math.PI) / 180;
  for (let y = 9; y < 30; y++)
    for (let x = 100; x < 124; x++) {
      const dx = x - 111, dy = y - 20;
      const a = (dx * Math.cos(tilt) + dy * Math.sin(tilt)) / 5.6;
      const b = (-dx * Math.sin(tilt) + dy * Math.cos(tilt)) / 8.6;
      const r = a * a + b * b;
      if (r > 1) continue;
      let col = a < 0.1 ? "#F6C46A" : "#D99A52";
      if (Math.abs(b + 0.3) < 0.07 || Math.abs(b - 0.3) < 0.07) col = "#8A6458";
      if (r > 0.7) col = a < 0 || b < -0.6 ? "#DDE2F2" : "#9AA0C4";
      c.set(x, y, col);
    }

  // Far left: a Georgian terrace in brick, with lit sash windows and bright doors.
  const BRICK = { face: "#86392F", side: "#6A2E2E", cap: "#C56C4A", win: "#3A1E2E", lights: ["#FFD27A", "#E0A060"], winOn: 0.55, step: [3, 3], sideW: 1 };
  [[0, 9, 18], [9, 10, 16], [19, 10, 19]].forEach(([x, w, top], i) => {
    block(c, { ...BRICK, x, w, top, base: 30, seed: 80 + i });
    c.rect(x + 2, top - 2, 2, 2, "#5E2A30");
    c.set(x + 2, top - 3, "#C56C4A");
    const door = ["#D93A3A", "#2F6FD6", "#F2C230"][i];
    c.rect(x + w - 4, 27, 2, 3, door);
    c.rect(x + w - 4, 26, 2, 1, "#FFE6A0");
  });

  // The Samuel Beckett Bridge: a white curved pylon like a harp, its strings fanned to the deck.
  const pyl = (t) => {
    const P0 = [74, 28], P1 = [70, 13], P2 = [84, 11];
    const u = 1 - t;
    return [u * u * P0[0] + 2 * u * t * P1[0] + t * t * P2[0], u * u * P0[1] + 2 * u * t * P1[1] + t * t * P2[1]];
  };
  for (let i = 0; i < 6; i++) {
    const [px, py] = pyl(0.32 + i * 0.12);
    c.line(px, py, 36 + i * 6, 27, "#8A94BE");
  }
  for (const [t, x] of [[0.92, 88], [1, 92]]) {
    const [px, py] = pyl(t);
    c.line(px, py, x, 27, "#9AA6CC");
  }
  for (let i = 0; i <= 60; i++) {
    const [px, py] = pyl(i / 60);
    c.set(px, py, "#F4F2F8");
    c.set(px + 1, py, "#B9BBD3");
  }
  c.rect(28, 27, 68, 1, "#E6E4F0");
  c.rect(28, 28, 68, 1, "#7E7FA6");
  for (const x of [40, 73]) c.rect(x, 29, 2, 2, "#3A3A62");

  // The Liffey, then the granite quay with its lamps.
  const LIFFEY = ["#0E1430", "#162048", "#1F2E5C", "#2E4070", "#4A5884", "#7A7896", "#B9BBD3", "#C9A070", "#F2C36E"];
  water(c, 30, 36, LIFFEY, { deep: "#0E1430", seed: 9, k0: 0.18, k1: 0.5 });
  c.rect(0, 36, W, 1, "#7E7A98");
  c.rect(0, 37, W, 1, "#4A4868");
  const LAMPS = [12, 54, 98, 138];
  for (const x of LAMPS) lamp(c, x, 26, 36, { post: "#1C1830", light: "#FFE6A0" });

  road(c, { accent: "#3DF5A0", asphalt: ["#14162A", "#1E2238", "#2A2E46", "#3A3E58"], line: "#F2EFF7", seed: 11 });
  // The wet road holds a warm smear under each lamp.
  for (const x of LAMPS)
    for (let y = ROAD_Y + 1; y < ROAD_Y + 6; y++) {
      const f = 1 - (y - ROAD_Y - 1) / 5;
      if (y !== 43 && bt(x, y) < f) c.set(x, y, y < ROAD_Y + 3 ? "#C9A070" : "#6E5A5A");
    }
  weather(c, { kind: "rain", count: 46, seed: 77, cols: ["#8E9CC8", "#727FAE"], maxY: 36 });
  return c.px;
}

// ---------- Zurich: snowy blue hour ----------
function zurich() {
  const c = new Canvas(W, H);
  const SKY = ["#0C1238", "#111A48", "#172456", "#1E2F66", "#273D76", "#324D86", "#405F96", "#5274A6", "#6889B5", "#839FC3", "#A3B7D2", "#C6D2E2"];
  sky(c, SKY, 30, { curve: 1 });
  stars(c, { maxY: 10, seed: 21, dim: "#4A5C9A", bright: "#C6D2F2", dens: 0.01 });

  // The Alps: a far, hazy range and a nearer one, snow lit on the left.
  ridge(c, { peaks: [[18, 15], [44, 13], [70, 16], [96, 12], [124, 15], [150, 13]], slope: 0.6, base: 30, rock: ["#6878B0", "#5262A0"], snow: ["#E6ECFF", "#A9B8E0"], snowDepth: 5, seed: 31, haze: "#8FA4D0", hazeFrom: 22 });
  ridge(c, { peaks: [[6, 21], [32, 19], [62, 22], [88, 18], [114, 21], [142, 19]], slope: 0.55, base: 30, rock: ["#4A5890", "#3A4680"], snow: ["#F4F7FF", "#B8C6EA"], snowDepth: 3, seed: 32 });
  // The lake mirrors the Alps; the town stands in front of it, so it shows only between buildings.
  const LAKE = ["#0C1238", "#172456", "#273D76", "#3A4680", "#4A5890", "#6878B0", "#A9B8E0", "#E6ECFF"];
  water(c, 30, 37, LAKE, { deep: "#111A48", seed: 34 });

  // The old town: narrow houses with steep, snowy gables and lit windows.
  const WALLS = ["#8C7F9E", "#9E8A86", "#7F8FA8", "#A88E7E", "#8A96AE"];
  const house = (x, w, wallTop, i) => {
    const wall = WALLS[i % WALLS.length];
    block(c, { x, w, top: wallTop, base: 37, face: wall, side: mixHex(wall, "#1C2448", 0.35), sideW: 1, lights: ["#FFD98A", "#E0B068"], win: "#3A4570", winOn: 0.5, seed: 100 + i, from: 2 });
    const mid = x + (w - 1) / 2;
    for (let r = 0; r <= Math.ceil(w / 2); r++)
      for (let xx = Math.ceil(x - 1 + r); xx <= Math.floor(x + w - r); xx++) c.set(xx, wallTop - 1 - r, xx <= mid ? "#F2F5FF" : "#B8C6E6");
    if (i % 2 === 0) c.rect(x + w - 3, wallTop - Math.ceil(w / 2) - 1, 1, 2, "#5A4E6E");
  };
  [[0, 7, 26], [7, 6, 24], [13, 8, 27], [21, 6, 25], [27, 7, 24], [33, 6, 26]].forEach(([x, w, t], i) => house(x, w, t, i));
  [[57, 7, 25], [64, 6, 27], [70, 8, 24], [78, 6, 26], [84, 6, 27]].forEach(([x, w, t], i) => house(x, w, t, i + 6));

  // The Grossmünster: twin sandstone towers with domed helmets, floodlit warm against the blue.
  const STONE = { lit: "#F0E0C0", face: "#D2BE98", shade: "#9C8A72", band: "#B9A684" };
  // Nave between the towers, its roof under snow.
  for (let y = 26; y < 37; y++) for (let x = 45; x < 51; x++) c.set(x, y, x === 45 ? STONE.lit : "#C2AE8A");
  c.rect(45, 24, 6, 2, "#E8EEFF");
  c.rect(48, 24, 3, 2, "#B8C6E6");
  // Each tower: a sandstone shaft with two string courses, a belfry opening and a clock, under a
  // tall domed helmet (slate, lit on its left, a cap of snow and a finial on top).
  const HELMET = [[0, 6], [0, 6], [1, 4], [1, 4], [2, 2]];
  for (const tx of [39, 51]) {
    for (let y = 19; y < 37; y++)
      for (let i = 0; i < 6; i++) c.set(tx + i, y, i === 0 ? STONE.lit : i === 5 ? STONE.shade : y === 19 || y === 28 ? STONE.band : STONE.face);
    c.rect(tx + 2, 21, 2, 3, "#3A3050");
    c.set(tx + 2, 21, STONE.face);
    c.rect(tx + 2, 25, 2, 1, "#FFD27A");
    HELMET.forEach(([off, w], j) => {
      const y = 18 - j;
      for (let i = 0; i < w; i++) c.set(tx + off + i, y, i === 0 ? "#6A7AA8" : i === w - 1 ? "#2A3460" : "#3E4A78");
    });
    c.rect(tx + 2, 14, 2, 1, "#E9EEFF");
    c.set(tx + 2, 13, "#1E2648");
    c.set(tx + 2, 12, "#FFD27A");
  }

  // The Fraumünster's slim copper spire.
  for (let y = 23; y < 37; y++)
    for (let x = 90; x < 95; x++) c.set(x, y, x === 90 ? STONE.lit : x === 94 ? STONE.shade : y === 27 ? STONE.band : STONE.face);
  c.rect(91, 25, 2, 2, "#3A3050");
  for (let y = 12; y < 23; y++) {
    const half = y < 16 ? 0 : y < 20 ? 1 : 2;
    for (let x = 92 - half; x <= 92 + half; x++) c.set(x, y, x < 92 || half === 0 ? "#5FA59C" : "#3E7A78");
  }

  // Glass offices by the station, snow along their roofs.
  const GLASS = { face: "#2E4C88", side: "#22396E", cap: "#EEF3FF", win: "#1C2E5E", lights: ["#D6E8FF", "#9FBDE8"], winOn: 0.5 };
  [[100, 12, 18], [112, 12, 15], [124, 10, 20], [134, 14, 14], [148, 12, 19]].forEach(([x, w, top], i) =>
    block(c, { ...GLASS, x, w, top, base: 37, seed: 120 + i }));

  // A blue-and-white tram under its wire.
  c.rect(92, 27, 68, 1, "#1E2850");
  for (const x of [97, 152]) c.rect(x, 27, 1, 10, "#3A4570");
  c.rect(103, 30, 36, 1, "#D9DEEC");
  for (let x = 102; x < 140; x++) {
    for (let y = 31; y < 34; y++) c.set(x, y, "#F4F6FF");
    for (let y = 34; y < 36; y++) c.set(x, y, y === 34 ? "#4A8AEA" : "#2F6FD6");
    c.set(x, 36, "#1E4FA8");
    if ((x - 103) % 5 < 3 && x > 103 && x < 136) c.rect(x, 32, 1, 2, "#FFE3A0");
  }
  c.rect(136, 31, 3, 1, "#FFB84A");
  c.set(139, 35, "#FFF6C0");
  for (const [dx, dy] of [[0, -1], [-1, -2], [1, -2], [0, -3]]) c.set(120 + dx, 30 + dy, "#2A3358");

  // Snowy pavement, kerb, road, falling snow.
  c.rect(0, 37, W, 1, "#E6EDFF");
  road(c, { accent: "#5FB6FF", asphalt: ["#10162E", "#1A2240", "#26304E", "#363F60"], line: "#F2F5FF", seed: 13 });
  weather(c, { kind: "snow", count: 75, seed: 33, cols: ["#F4F7FF", "#C9D6F0", "#F4F7FF"], maxY: 37 });
  return c.px;
}

// ---------- Geneva: clear starry night ----------
function geneva() {
  const c = new Canvas(W, H);
  const SKY = ["#06051A", "#0A0824", "#0F0C30", "#15113C", "#1C1749", "#241E57", "#2E2665", "#3A2F73", "#473980", "#55438A"];
  sky(c, SKY, 30, { curve: 1.1 });
  stars(c, { maxY: 26, seed: 41, dim: "#6A60A8", bright: "#E9DDFF", dens: 0.016 });
  for (const [x, y] of [[48, 6], [92, 9], [150, 5], [70, 16]]) sparkle(c, x, y, "#FFFFFF", "#9E92D8");
  // A crescent moon, top left: the scene's light.
  c.ellipse(24, 15, 4.6, 4.6, (x, y) => (Math.hypot(x - 26.2, y - 13.6) < 4.2 ? null : x < 23 ? "#FFF6D8" : "#E2D6B2"));

  // The Jura low on the left; Mont Blanc's snowy massif across the lake on the right.
  ridge(c, { peaks: [[10, 23], [40, 22], [66, 24]], slope: 0.3, base: 30, rock: ["#2A2466", "#221D58"], seed: 51 });
  ridge(c, { peaks: [[86, 22], [104, 14], [118, 17], [146, 19]], slope: 0.55, base: 30, rock: ["#4A4380", "#3A3470"], snow: ["#DCD8F6", "#8E88C4"], snowDepth: 7, seed: 52, haze: "#5A4E92", hazeFrom: 25 });

  // Trees of the park, then the Palais des Nations with its colonnade and the row of flags.
  for (const [x, y, r] of [[4, 24, 4], [12, 23, 4.5], [36, 24, 4], [44, 25, 3.5]])
    c.ellipse(x, y, r, r * 0.8, (xx, yy, u, v) => (u + v < -0.6 ? "#2A2860" : "#1C1A48"));
  for (let y = 25; y < 36; y++)
    for (let x = 2; x < 48; x++) c.set(x, y, y === 25 ? "#D8CEF0" : x === 47 ? "#7A6EA2" : "#B4A8D0");
  for (let y = 26; y < 35; y++) for (let x = 18; x < 31; x++) c.set(x, y, x % 2 === 0 ? "#E2DAF6" : "#4A4078");
  c.rect(18, 25, 13, 1, "#D8CEF0");
  for (const y of [27, 30, 33])
    for (let x = 4; x < 46; x += 2) if (x < 17 || x > 31) c.set(x, y, hash(x, y, 61) < 0.45 ? "#F2D28A" : "#5A4E88");
  const FLAGS = ["#E5322D", "#2F6FD6", "#FFD23F", "#3DCB5A", "#FFFDF7", "#FF8A5C", "#5FB6FF"];
  // A row of flags along the roofline, so they read against the sky.
  for (let x = 5; x < 48; x += 4) {
    c.rect(x, 21, 1, 4, "#8E86B8");
    c.rect(x + 1, 21, 2, 2, FLAGS[Math.floor(hash(x, 3, 62) * FLAGS.length)]);
  }

  // The wooden Globe of Science, lit from the top left.
  const WOOD = ["#3A1E24", "#5E3426", "#8A5230", "#B07443", "#D09A5E"];
  // Its wooden slats run round it: every third row is one ramp step darker.
  for (let y = 26; y < 36; y++)
    for (let x = 56; x <= 76; x++) {
      const u = (x - 66) / 10, v = (y - 36) / 10;
      if (u * u + v * v > 1) continue;
      const k = WOOD.indexOf(band(WOOD, 0.66 - 0.4 * u - 0.32 * v, x, y, 0.25));
      c.set(x, y, WOOD[(36 - y) % 3 === 1 ? Math.max(0, k - 1) : k]);
    }

  // The lake, from the globe to the right edge; the Jet d'Eau, floodlit, its spray blown right.
  const LAKE = ["#07061A", "#0E0C2C", "#181540", "#241E57", "#352C70", "#4E4290", "#8E88C4", "#CFC8F0", "#FFFFFF"];
  // The plume: water thrown up the column bursts at the top and falls back as a veil, blown to
  // the right. Its upper edge arcs down from the top; under it the veil thins as it falls.
  for (let y = 9; y < 34; y++)
    for (let x = 129; x < 146; x++) {
      const dx = x - 132;
      const edge = 11 + Math.max(0, dx) * 0.55 + Math.max(0, dx) ** 2 * 0.05 + Math.max(0, -dx) * 1.5;
      if (y < edge) continue;
      const v = 1 - (y - edge) / (6 + Math.max(0, dx) * 1.4) - Math.abs(dx) / 13;
      if (v > 0.62 && y - edge < 2) c.set(x, y, "#CFE6FF");
      else if (v > 0 && bt(x, y) < v * 1.3) c.set(x, y, "#8FB2E0");
    }
  for (let y = 12; y < 34; y++) {
    c.set(131, y, "#CFE6FF");
    c.set(132, y, "#FFFFFF");
  }
  c.rect(131, 11, 2, 1, "#CFE6FF");
  water(c, 30, 36, LAKE, { deep: "#0A0824", seed: 15, x0: 78 });
  // The park lawn under the Palais and the globe; foam where the jet meets the lake.
  for (let y = 30; y < 36; y++) for (let x = 0; x < 78; x++) if (!c.get(x, y)) c.set(x, y, "#1C2448");
  c.rect(0, 35, 78, 1, "#26305A");
  c.rect(129, 33, 7, 1, "#CFE6FF");
  c.rect(130, 32, 5, 1, "#8FB2E0");

  // The quay with lamps and a string of lights between them.
  c.rect(0, 36, W, 1, "#6A6298");
  c.rect(0, 37, W, 1, "#3E3870");
  const posts = [88, 110, 152];
  for (const x of posts) lamp(c, x, 31, 36, { post: "#2A2458", light: "#F6F0FF" });
  for (let i = 0; i < posts.length - 1; i++) {
    const a = posts[i], b = posts[i + 1];
    for (let x = a + 2; x < b - 1; x += 3) {
      const u = (x - a) / (b - a);
      c.set(x, 31 + Math.round(3 * Math.sin(Math.PI * u)), x % 2 ? "#FFD98A" : "#FFB0D0");
    }
  }

  road(c, { accent: "#C08BFF", asphalt: ["#0E0C26", "#181536", "#241F48", "#332C5A"], line: "#F2EFF7", seed: 17 });
  return c.px;
}

const SCENES = { "san-francisco": sanFrancisco, dublin, zurich, geneva };
export const BANNER_CITIES = Object.keys(SCENES);

/** The banner for a city slug, as rows of "#RRGGBB" (every pixel filled). */
export function drawBanner(city) {
  const draw = SCENES[city];
  if (!draw) throw new Error(`No banner scene for "${city}"`);
  const px = draw();
  px.forEach((row, y) => row.forEach((v, x) => { if (!v) throw new Error(`${city}: empty pixel at ${x},${y}`); }));
  return px;
}
