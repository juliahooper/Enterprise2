// Shared drawing kit for the scenes drawn in code (the landing scene and the city banners).
//
// Method (from the codixel skill): one light from the top left, hue-shifted ramps (dark steps
// lean purple, light steps lean yellow), flat colour bands with a thin dithered strip only where
// two bands meet, smooth noise for large variation and never per-pixel grain.

// ---------- maths ----------
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, u) => a + (b - a) * u;
export const hash = (a, b, s = 0) => {
  let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(s | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export const noise = (x, y, s = 0) => {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy, s), b = hash(ix + 1, iy, s), c = hash(ix, iy + 1, s), d = hash(ix + 1, iy + 1, s);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
};
export const fbm = (x, y, s = 0) => (noise(x, y, s) * 4 + noise(x * 2, y * 2, s + 1) * 2 + noise(x * 4, y * 4, s + 2)) / 7;

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
/** Ordered-dither threshold (0..1) for a pixel. */
export const bt = (x, y) => BAYER[((y & 3) << 2) | (x & 3)];

/** 0..1 to a ramp colour: flat bands, mixed by ordered dither only in a thin strip at each seam. */
export function band(ramp, v, x, y, strip = 0.3) {
  const n = ramp.length;
  const k = Math.floor(clamp(v, 0, 0.9999) * n + (bt(x, y) - 0.5) * strip);
  return ramp[Math.max(0, Math.min(n - 1, k))];
}

export function bezier([p0, p1, p2, p3], t) {
  const u = 1 - t;
  const f = (i) => u ** 3 * p0[i] + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t ** 3 * p3[i];
  return [f(0), f(1)];
}

// ---------- colour ----------
const hex2 = (v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0");
export const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const mixHex = (a, b, t) => {
  const A = rgbOf(a), B = rgbOf(b);
  return ("#" + A.map((v, i) => hex2(v + (B[i] - v) * t)).join("")).toUpperCase();
};
export function hsl(h, s, l) {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return ("#" + [r, g, b].map((v) => hex2((v + m) * 255)).join("")).toUpperCase();
}

/**
 * A ramp of n colours, dark to light, that shifts in hue: dark steps turn toward blue-purple
 * (250), light steps toward yellow (55), by up to `shift` degrees; saturation peaks mid-ramp.
 */
export function hueRamp(n, { hue = 110, shift = 50, sat = 0.55, satDrop = 0.3, light = [0.12, 0.7] } = {}) {
  const toward = (h, target, amt) => {
    const d = ((target - h + 540) % 360) - 180;
    return h + Math.sign(d) * Math.min(Math.abs(d), amt);
  };
  return Array.from({ length: n }, (_, i) => {
    const t = n > 1 ? i / (n - 1) : 0.5, e = Math.abs(2 * t - 1);
    const h = toward(hue, t < 0.5 ? 250 : 55, shift * e);
    return hsl(h, sat * (1 - satDrop * e), lerp(light[0], light[1], t));
  });
}

// ---------- canvas ----------
const GLYPHS = {
  C: ["###", "#..", "#..", "#..", "###"],
  E: ["###", "#..", "##.", "#..", "###"],
  R: ["##.", "#.#", "##.", "#.#", "#.#"],
  N: ["#..#", "##.#", "#.##", "#..#", "#..#"],
  D: ["##.", "#.#", "#.#", "#.#", "##."],
  P: ["##.", "#.#", "##.", "#..", "#.."],
  L: ["#..", "#..", "#..", "#..", "###"],
};

export class Canvas {
  constructor(w, h, fill = null) {
    this.w = w;
    this.h = h;
    this.px = Array.from({ length: h }, () => Array(w).fill(fill));
  }
  set(x, y, c) {
    x = Math.round(x);
    y = Math.round(y);
    if (c && x >= 0 && y >= 0 && x < this.w && y < this.h) this.px[y][x] = c;
  }
  get(x, y) {
    return this.px[y]?.[x] ?? null;
  }
  rect(x, y, w, h, c) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
  }
  line(x0, y0, x1, y1, c) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) {
      this.set(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
  }
  /** Fills an ellipse; colour(x, y, u, v) gets the offset from the centre in radii (-1..1). */
  ellipse(cx, cy, rx, ry, colour) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++)
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const u = (x - cx) / rx, v = (y - cy) / ry;
        if (u * u + v * v <= 1) this.set(x, y, typeof colour === "function" ? colour(x, y, u, v) : colour);
      }
  }
  /** Draws a 3x5 pixel-font word. */
  text(x, y, word, c) {
    for (const ch of word) {
      const g = GLYPHS[ch];
      g.forEach((row, j) => [...row].forEach((p, i) => p === "#" && this.set(x + i, y + j, c)));
      x += g[0].length + 1;
    }
  }
}
