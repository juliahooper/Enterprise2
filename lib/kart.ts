/**
 * The player's kart: built in the garage, saved in this browser only.
 * Pure helpers here; the sprite itself is components/KartSprite.tsx.
 */
import { useSyncExternalStore } from "react";

export const KART_KEY = "isegp:v1:kart";

export type Swatch = readonly [name: string, hex: string];

export const BODY_COLOURS: readonly Swatch[] = [
  ["Red", "#E5322D"],
  ["Orange", "#FF8A5C"],
  ["Yellow", "#FFD23F"],
  ["Green", "#2FB65A"],
  ["Mint", "#3DF5A0"],
  ["Blue", "#2F6FD6"],
  ["Violet", "#8A4FE0"],
  ["Pink", "#FF4FB0"],
];

export const TRIM_COLOURS: readonly Swatch[] = [
  ["Ink", "#2B2350"],
  ["White", "#FFFDF7"],
  ["Gold", "#FFD23F"],
  ["Cyan", "#3DF5FF"],
  ["Pink", "#FF4FB0"],
  ["Silver", "#9A98A8"],
];

export const HELMET_COLOURS: readonly Swatch[] = [
  ["White", "#FFFDF7"],
  ["Gold", "#FFD23F"],
  ["Red", "#E5322D"],
  ["Blue", "#5FB6FF"],
  ["Violet", "#C08BFF"],
  ["Black", "#22212B"],
];

export const SHAPES = [
  ["classic", "Classic"],
  ["speed", "Speedster"],
  ["buggy", "Buggy"],
] as const;

export const WHEELS = [
  ["std", "Standard"],
  ["big", "Big"],
  ["slick", "Slick"],
] as const;

export type KartShape = (typeof SHAPES)[number][0];
export type KartWheel = (typeof WHEELS)[number][0];

export interface Kart {
  name: string;
  num: number;
  body: string;
  trim: string;
  helmet: string;
  shape: KartShape;
  wheel: KartWheel;
}

export const DEFAULT_KART: Kart = Object.freeze({
  name: "Racer",
  num: 7,
  body: "#E5322D",
  trim: "#FFD23F",
  helmet: "#FFFDF7",
  shape: "classic",
  wheel: "std",
}) as Kart;

export const MAX_NAME = 12;

const inList = (list: readonly Swatch[], hex: unknown): hex is string =>
  typeof hex === "string" && list.some(([, h]) => h.toLowerCase() === hex.toLowerCase());

/** 1–99, wrapping round at both ends. */
export function wrapNumber(n: number): number {
  if (!Number.isFinite(n)) return DEFAULT_KART.num;
  const r = Math.round(n);
  return ((((r - 1) % 99) + 99) % 99) + 1;
}

export function cleanName(name: unknown): string {
  if (typeof name !== "string") return DEFAULT_KART.name;
  const printable = [...name].filter((ch) => ch.charCodeAt(0) >= 32).join("");
  return [...printable].slice(0, MAX_NAME).join("");
}

/** Reads a saved kart defensively; anything invalid falls back to the default part. */
export function parseKart(raw: string | null | undefined): Kart {
  if (!raw) return DEFAULT_KART;
  let d: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return DEFAULT_KART;
    d = parsed as Record<string, unknown>;
  } catch {
    return DEFAULT_KART;
  }
  return {
    name: cleanName(d.name),
    num: typeof d.num === "number" && d.num >= 1 && d.num <= 99 ? Math.round(d.num) : DEFAULT_KART.num,
    body: inList(BODY_COLOURS, d.body) ? d.body : DEFAULT_KART.body,
    trim: inList(TRIM_COLOURS, d.trim) ? d.trim : DEFAULT_KART.trim,
    helmet: inList(HELMET_COLOURS, d.helmet) ? d.helmet : DEFAULT_KART.helmet,
    shape: SHAPES.some(([s]) => s === d.shape) ? (d.shape as KartShape) : DEFAULT_KART.shape,
    wheel: WHEELS.some(([w]) => w === d.wheel) ? (d.wheel as KartWheel) : DEFAULT_KART.wheel,
  };
}

function pick<T>(list: readonly T[], rand: () => number): T {
  return list[Math.floor(rand() * list.length) % list.length] as T;
}

export function randomKart(current: Kart, rand: () => number = Math.random): Kart {
  return {
    name: current.name,
    num: 1 + Math.floor(rand() * 99),
    body: pick(BODY_COLOURS, rand)[1],
    trim: pick(TRIM_COLOURS, rand)[1],
    helmet: pick(HELMET_COLOURS, rand)[1],
    shape: pick(SHAPES, rand)[0],
    wheel: pick(WHEELS, rand)[0],
  };
}

/** Colour name from its own list, so gold trim reads "gold", not "yellow". */
export function colourName(list: readonly Swatch[], hex: string): string {
  return (list.find(([, h]) => h.toLowerCase() === hex.toLowerCase())?.[0] ?? "custom").toLowerCase();
}

export function shapeName(shape: KartShape): string {
  return SHAPES.find(([s]) => s === shape)?.[1] ?? "Classic";
}

/** Alt text that follows the kart: "Your kart from behind: a red Classic with gold trim, …". */
export function describeKart(k: Kart, view: "rear" | "side"): string {
  const body = colourName(BODY_COLOURS, k.body);
  const shape = shapeName(k.shape);
  if (view === "side") return `Your kart from the side: a ${body} ${shape}, number ${k.num}.`;
  return `Your kart from behind: a ${body} ${shape} with ${colourName(TRIM_COLOURS, k.trim)} trim, a ${colourName(
    HELMET_COLOURS,
    k.helmet,
  )} helmet and number ${k.num}.`;
}

/* ---------- Store (client) ---------- */

const listeners = new Set<() => void>();
let memory: string | null = null;
let cache: { raw: string | null; value: Kart } | null = null;

function readRaw(): string | null {
  try {
    return globalThis.localStorage?.getItem(KART_KEY) ?? memory;
  } catch {
    return memory;
  }
}

export function getKart(): Kart {
  const raw = readRaw();
  if (!cache || cache.raw !== raw) cache = { raw, value: parseKart(raw) };
  return cache.value;
}

export function saveKart(k: Kart): void {
  const clean: Kart = { ...k, name: cleanName(k.name), num: wrapNumber(k.num) };
  const raw = JSON.stringify(clean);
  memory = raw;
  try {
    globalThis.localStorage?.setItem(KART_KEY, raw);
  } catch {
    // Storage blocked: the kart lasts for this visit only.
  }
  cache = { raw, value: clean };
  listeners.forEach((l) => l());
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KART_KEY) l();
  };
  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}

/** The saved kart (default kart on the server and before hydration). */
export function useKart(): Kart {
  return useSyncExternalStore(subscribe, getKart, () => DEFAULT_KART);
}

/** For tests only. */
export function __resetKartStore(): void {
  memory = null;
  cache = null;
  listeners.clear();
}
