// Builds the site's pixel art from the text maps in scripts/pixel/maps.
//
//   npm run pixel
//
// Every map is a grid of characters, one per pixel ("." is transparent). Output SVGs use one
// <path> per colour with whole-pixel rectangles (runs merged), so they stay small and crisp.
//
// - icons/*.txt     16x16 checkpoint icons on the shared ICON_PALETTE. Each city gets its own
//                   accent tint (a, A, l, D) and a weather overlay drawn only on empty pixels.
// - ui/*.txt        small interface symbols (quiz cursor, flag, trophy, start lights), each with
//                   its own palette, written at one unit per pixel for CSS to size.
// - scenes/banners.mjs  the four 160x48 city banners, drawn in code (see that file for the layout
//                   every banner shares, so the kart stays on the road).
// - scenes/landing.mjs  the 320x256 landing scene, drawn in code from lib/landing-scene.json and
//                   written as three PNGs (sky, drifting clouds, foreground) that the page
//                   scales 4x with image-rendering: pixelated.
//
// No dependencies: plain Node.

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { drawLanding } from "./scenes/landing.mjs";
import { BANNER_CITIES, drawBanner } from "./scenes/banners.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MAPS = path.join(HERE, "maps");
const PUBLIC = path.join(HERE, "..", "..", "public", "pixel");

/**
 * Shared icon palette: a hue-shifted ramp per material, dark to light (outline, shade, mid, lit).
 * Each part of an icon has a selective outline: its shade tone on the lit top and left edges, its
 * darkest tone on the bottom and right, so edges stay visible on the dark page.
 * a/A/l/D are filled per city: the accent, its shade, its tint and its outline.
 */
const ICON_PALETTE = {
  k: "#1C1440", // ink (keyhole)
  1: "#4E4A7A", 2: "#B8B2D8", 3: "#E4E0F2", 4: "#FFFDF7", // paper
  5: "#6A2E2A", 6: "#C47A22", 7: "#F2B42E", 8: "#FFDC6E", 9: "#FFF6D0", // gold (9 = glint)
  s: "#2E2A52", t: "#5E5A86", u: "#9A96BC", v: "#D4D2EA", // steel
  e: "#123A44", f: "#1E7A4A", g: "#3DB04E", h: "#9BDC5A", // leaf
  b: "#1E3A6E", c: "#3D79C4", d: "#7CC0F0", i: "#D6F0FF", // glass
  j: "#5E2E3A", m: "#C9856A", n: "#F2B48E", o: "#FFDCC0", // skin
};

const CITIES = {
  "san-francisco": { accent: "#FF8A5C", weather: "sparkle", tint: "#FFC87A" },
  dublin: { accent: "#3DF5A0", weather: "rain", tint: "#8FA9DE" },
  zurich: { accent: "#5FB6FF", weather: "snow", tint: "#E8F0FF" },
  geneva: { accent: "#C08BFF", weather: "stars", tint: "#E9DDFF" },
};

const BANNER_LABELS = {
  "san-francisco": "Pixel art of San Francisco at golden sunset: the Golden Gate Bridge over the bay, Coit Tower on its hill, the Transamerica Pyramid among the towers and palms along the waterfront.",
  dublin: "Pixel art of Dublin in the evening drizzle: a brick Georgian terrace, the Samuel Beckett harp bridge over the Liffey, the Convention Centre's tilted glass drum and the red-and-white Poolbeg chimneys.",
  zurich: "Pixel art of Zurich at a snowy blue hour: the Alps behind the old town's snowy gables, the twin towers of the Grossmünster, the Fraumünster spire, glass offices and a blue-and-white tram.",
  geneva: "Pixel art of Geneva on a clear starry night: a crescent moon over the Palais des Nations and its row of flags, the wooden globe at CERN, Mont Blanc and the Jet d'Eau on the lake.",
};


// ---------- colour helpers ----------
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (c) => "#" + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("").toUpperCase();
const mix = (a, b, t) => toHex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t));

// ---------- map reading ----------
/** Reads "<char> <#hex>" palette lines, a "---" line, then the grid. Lines starting // are comments. */
function readMap(file, palette) {
  const lines = fs.readFileSync(file, "utf8").replace(/\r/g, "").split("\n").filter((l) => !l.startsWith("//"));
  let pal = palette ? { ...palette } : {};
  let rows = lines;
  const sep = lines.indexOf("---");
  if (sep >= 0) {
    for (const l of lines.slice(0, sep)) {
      const m = l.match(/^(\S) (#[0-9A-Fa-f]{6})$/);
      if (!m) throw new Error(`${file}: bad palette line "${l}"`);
      pal[m[1]] = m[2].toUpperCase();
    }
    rows = lines.slice(sep + 1);
  }
  rows = rows.filter((l) => l.length > 0);
  const width = rows[0].length;
  return rows.map((r, y) => {
    if (r.length !== width) throw new Error(`${file}: row ${y + 1} is ${r.length} wide, expected ${width}`);
    return [...r].map((ch, x) => {
      if (ch === ".") return null;
      if (!(ch in pal)) throw new Error(`${file}: unknown colour "${ch}" at ${x},${y}`);
      return pal[ch];
    });
  });
}

const blank = (w, h) => Array.from({ length: h }, () => Array(w).fill(null));

// ---------- SVG writing ----------
/** One path per colour; each subpath is a rectangle of identical runs stacked vertically. */
function toPaths(grid) {
  const H = grid.length;
  const W = grid[0].length;
  const used = blank(W, H);
  const byColour = new Map();
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; ) {
      const c = grid[y][x];
      if (!c || used[y][x]) { x++; continue; }
      let w = 1;
      while (x + w < W && grid[y][x + w] === c && !used[y][x + w]) w++;
      let h = 1;
      const rowMatches = (yy) => {
        if (x > 0 && grid[yy][x - 1] === c && !used[yy][x - 1]) return false;
        for (let i = 0; i < w; i++) if (grid[yy][x + i] !== c || used[yy][x + i]) return false;
        return !(x + w < W && grid[yy][x + w] === c && !used[yy][x + w]);
      };
      while (y + h < H && rowMatches(y + h)) h++;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) used[y + j][x + i] = true;
      if (!byColour.has(c)) byColour.set(c, []);
      byColour.get(c).push(`M${x} ${y}h${w}v${h}h-${w}z`);
      x += w;
    }
  }
  return [...byColour].map(([c, d]) => `<path fill="${c}" d="${d.join("")}"/>`).join("");
}

function svg(grid, { width, height, label, size }) {
  const W = grid[0].length;
  const H = grid.length;
  const dims = size ?? `width="${width}" height="${height}"`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" ${dims} shape-rendering="crispEdges" role="img" aria-label="${label}">` +
    toPaths(grid) +
    `</svg>\n`
  );
}

function write(rel, content) {
  const file = path.join(PUBLIC, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  return content.length;
}

// ---------- icons ----------
/** Places a 16x16 map in the middle of a 20x20 canvas. */
function centre(map, size = 20) {
  let x0 = 99, x1 = -1, y0 = 99, y1 = -1;
  map.forEach((r, y) => r.forEach((v, x) => {
    if (v) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }));
  const ox = Math.floor((size - (x1 - x0 + 1)) / 2) - x0;
  const oy = Math.floor((size - (y1 - y0 + 1)) / 2) - y0;
  const g = blank(size, size);
  map.forEach((r, y) => r.forEach((v, x) => { if (v) g[y + oy][x + ox] = v; }));
  return g;
}

/** True when every cell of the stamp, and a 1px ring around it, is empty and on the canvas. */
function fits(g, cells, margin = 1) {
  const S = g.length;
  for (const [x, y] of cells) {
    if (x < 0 || y < 0 || x >= S || y >= S) return false;
    for (let j = -margin; j <= margin; j++)
      for (let i = -margin; i <= margin; i++) {
        const v = g[y + j]?.[x + i];
        if (v && !cells.some(([cx, cy]) => cx === x + i && cy === y + j)) return false;
      }
  }
  return true;
}

const PLUS = [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]];
const DOT = [[0, 0]];
const DASH = [[0, 0], [0, 1]];

/** Tries anchor points in order and stamps the shape at the first `count` that fit. */
function scatter(g, shape, anchors, colour, count) {
  let placed = 0;
  for (const [ax, ay] of anchors) {
    if (placed >= count) break;
    const cells = shape.map(([x, y]) => [ax + x, ay + y]);
    if (fits(g, cells)) {
      for (const [x, y] of cells) g[y][x] = colour;
      placed++;
    }
  }
}

const CORNERS = [[16, 1], [1, 16], [16, 16], [1, 1], [17, 8], [0, 8], [8, 17], [8, 0]];
const EDGE_DOTS = [[18, 4], [1, 12], [18, 13], [1, 5], [12, 1], [5, 18], [14, 18], [4, 1], [18, 18], [1, 1]];

function weather(g, kind, tint) {
  if (kind === "sparkle") {
    scatter(g, PLUS, CORNERS, tint, 2);
  } else if (kind === "rain") {
    const streaks = [[18, 2], [1, 4], [18, 11], [1, 13], [15, 17], [4, 17], [11, 0], [6, 0], [18, 16], [1, 9]];
    scatter(g, DASH, streaks, tint, 5);
  } else if (kind === "snow") {
    // Snow settles on every top edge: an empty cell directly above an outline pixel, along the topmost row.
    const S = g.length;
    let top = S;
    g.forEach((r, y) => r.forEach((v) => { if (v && y < top) top = y; }));
    for (let x = 0; x < S; x++) {
      const y0 = g.findIndex((r) => r[x]);
      if (y0 > 0 && y0 <= top + 1 && !g[y0 - 1][x]) g[y0 - 1][x] = "#FFFFFF";
    }
    scatter(g, DOT, EDGE_DOTS, tint, 4);
  } else if (kind === "stars") {
    scatter(g, PLUS, [[16, 1], [1, 15], [16, 15], [1, 1]], tint, 1);
    scatter(g, DOT, EDGE_DOTS, tint, 3);
  }
  return g;
}

function buildIcons() {
  let bytes = 0;
  const dir = path.join(MAPS, "icons");
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".txt"))) {
    const name = file.replace(".txt", "");
    for (const [city, c] of Object.entries(CITIES)) {
      const palette = {
        ...ICON_PALETTE,
        a: c.accent,
        A: mix(c.accent, "#000000", 0.35),
        l: mix(c.accent, "#FFFFFF", 0.45),
        D: mix(c.accent, "#0B0820", 0.62),
      };
      const map = readMap(path.join(dir, file), palette);
      if (map.length > 16 || map[0].length > 16) throw new Error(`${file}: icons are at most 16x16`);
      const g = weather(centre(map), c.weather, c.tint);
      bytes += write(`icons/${city}/${name}.svg`, svg(g, { width: 160, height: 160, label: name }));
    }
  }
  return bytes;
}

// ---------- interface symbols ----------
function buildUi() {
  let bytes = 0;
  const dir = path.join(MAPS, "ui");
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".txt"))) {
    const name = file.replace(".txt", "");
    const map = readMap(path.join(dir, file));
    bytes += write(`ui/${name}.svg`, svg(map, { width: map[0].length, height: map.length, label: name }));
  }
  return bytes;
}

// ---------- banners ----------
function buildBanners() {
  let bytes = 0;
  for (const city of BANNER_CITIES)
    bytes += write(`banners/${city}.svg`, svg(drawBanner(city), { size: 'width="100%"', label: BANNER_LABELS[city] ?? city }));
  return bytes;
}

// ---------- landing ----------
const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
/**
 * Minimal PNG, one pixel per grid cell; the page scales it up with image-rendering: pixelated.
 * RGB when every cell is filled, RGBA (empty cells transparent) when `alpha` is set.
 */
function png(grid, { alpha = false } = {}) {
  const H = grid.length;
  const W = grid[0].length;
  const ch = alpha ? 4 : 3;
  const raw = Buffer.alloc(H * (1 + W * ch));
  grid.forEach((row, y) => {
    const o = y * (1 + W * ch);
    raw[o] = 0;
    row.forEach((c, x) => {
      const [r, g, b] = rgb(c ?? "#000000");
      const p = o + 1 + x * ch;
      raw[p] = r;
      raw[p + 1] = g;
      raw[p + 2] = b;
      if (alpha) raw[p + 3] = c ? 255 : 0;
    });
  });
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = alpha ? 6 : 2; // truecolour (+ alpha)
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function buildLanding() {
  const geo = JSON.parse(fs.readFileSync(path.join(HERE, "..", "..", "lib", "landing-scene.json"), "utf8"));
  const { sky, clouds, scene } = drawLanding(geo);
  return (
    write("landing-sky.png", png(sky)) +
    write("landing-clouds.png", png(clouds, { alpha: true })) +
    write("landing-scene.png", png(scene, { alpha: true }))
  );
}

const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
console.log(`icons    ${kb(buildIcons())}`);
console.log(`ui       ${kb(buildUi())}`);
console.log(`banners  ${kb(buildBanners())}`);
console.log(`landing  ${kb(buildLanding())}`);
