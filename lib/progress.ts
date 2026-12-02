/**
 * Player progress: coins, cleared checkpoints, fit-check scores and saved answers.
 *
 * Kept in this browser only (localStorage, versioned key). No accounts, no analytics,
 * nothing leaves the device. If storage is unavailable (private mode, blocked cookies)
 * the site keeps working with an in-memory copy for the current visit.
 */
import { useSyncExternalStore } from "react";

export const PROGRESS_KEY = "isegp:v1:progress";

export const COINS = { fit: 10, game: 50, visit: 5 } as const;

export interface Progress {
  coins: number;
  /** Award ids already paid out, so every award happens once. */
  awarded: Record<string, true>;
  /** Cleared checkpoints, keyed "path/topic". */
  cleared: Record<string, true>;
  /** Last fit-check score (0–100) per path. */
  fit: Record<string, number>;
  /** Pre-race answers per path, keyed by question index. */
  pre: Record<string, Record<string, string>>;
  /** Finish-line answers per path, keyed by question index. */
  reflect: Record<string, Record<string, string>>;
  /** Ticked quest-log items per page, keyed by item index. */
  quests: Record<string, Record<string, boolean>>;
}

export const EMPTY_PROGRESS: Progress = Object.freeze({
  coins: 0,
  awarded: {},
  cleared: {},
  fit: {},
  pre: {},
  reflect: {},
  quests: {},
}) as Progress;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function pickRecord<T>(v: unknown, ok: (x: unknown) => x is T): Record<string, T> {
  if (!isObj(v)) return {};
  const out: Record<string, T> = {};
  for (const [k, x] of Object.entries(v)) if (ok(x)) out[k] = x;
  return out;
}

const isTrue = (x: unknown): x is true => x === true;
const isNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const isStr = (x: unknown): x is string => typeof x === "string";
const isBool = (x: unknown): x is boolean => typeof x === "boolean";
const isStrMap = (x: unknown): x is Record<string, string> => isObj(x) && Object.values(x).every(isStr);
const isBoolMap = (x: unknown): x is Record<string, boolean> => isObj(x) && Object.values(x).every(isBool);

/** Parses stored JSON defensively: anything unexpected is dropped, never thrown. */
export function parseProgress(raw: string | null | undefined): Progress {
  if (!raw) return EMPTY_PROGRESS;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return EMPTY_PROGRESS;
  }
  if (!isObj(data)) return EMPTY_PROGRESS;
  return {
    coins: isNum(data.coins) && data.coins >= 0 ? Math.floor(data.coins) : 0,
    awarded: pickRecord(data.awarded, isTrue),
    cleared: pickRecord(data.cleared, isTrue),
    fit: pickRecord(data.fit, isNum),
    pre: pickRecord(data.pre, isStrMap),
    reflect: pickRecord(data.reflect, isStrMap),
    quests: pickRecord(data.quests, isBoolMap),
  };
}

/** Pays `amount` coins for `id`, once. Returns the same object if already paid. */
export function award(p: Progress, id: string, amount: number): Progress {
  if (p.awarded[id]) return p;
  return { ...p, coins: p.coins + amount, awarded: { ...p.awarded, [id]: true } };
}

export const topicKey = (path: string, topic: string) => `${path}/${topic}`;

/** Marks a checkpoint cleared (a game reached an ending) and pays the game award once. */
export function clearTopic(p: Progress, path: string, topic: string): Progress {
  const key = topicKey(path, topic);
  const next = p.cleared[key] ? p : { ...p, cleared: { ...p.cleared, [key]: true as const } };
  return award(next, `game:${key}`, COINS.game);
}

/** Pays the one-off reward for opening a checkpoint page. */
export function visitTopic(p: Progress, path: string, topic: string): Progress {
  return award(p, `visit:${topicKey(path, topic)}`, COINS.visit);
}

/** Saves the latest fit-check score for a path and pays the first-time award. */
export function setFit(p: Progress, path: string, score: number): Progress {
  return award({ ...p, fit: { ...p.fit, [path]: score } }, `fit:${path}`, COINS.fit);
}

export function setAnswer(p: Progress, kind: "pre" | "reflect", path: string, q: number, text: string): Progress {
  const current = p[kind][path] ?? {};
  return { ...p, [kind]: { ...p[kind], [path]: { ...current, [String(q)]: text } } };
}

export function setQuest(p: Progress, pageKey: string, i: number, done: boolean): Progress {
  const current = p.quests[pageKey] ?? {};
  return { ...p, quests: { ...p.quests, [pageKey]: { ...current, [String(i)]: done } } };
}

export function isCleared(p: Progress, path: string, topic: string): boolean {
  return p.cleared[topicKey(path, topic)] === true;
}

/** True when every listed checkpoint of a world is cleared (and there is at least one). */
export function isWorldComplete(p: Progress, path: string, topicSlugs: string[]): boolean {
  return topicSlugs.length > 0 && topicSlugs.every((t) => isCleared(p, path, t));
}

/* ---------- Store (client) ---------- */

type Listener = () => void;
const listeners = new Set<Listener>();
let memory: string | null = null;
let cache: { raw: string | null; value: Progress } | null = null;

function readRaw(): string | null {
  try {
    return globalThis.localStorage?.getItem(PROGRESS_KEY) ?? memory;
  } catch {
    return memory;
  }
}

function writeRaw(raw: string): void {
  memory = raw;
  try {
    globalThis.localStorage?.setItem(PROGRESS_KEY, raw);
  } catch {
    // Storage full or blocked: keep the in-memory copy for this visit.
  }
}

export function getProgress(): Progress {
  const raw = readRaw();
  if (!cache || cache.raw !== raw) cache = { raw, value: parseProgress(raw) };
  return cache.value;
}

export function updateProgress(fn: (p: Progress) => Progress): void {
  const prev = getProgress();
  const next = fn(prev);
  if (next === prev) return;
  const raw = JSON.stringify(next);
  writeRaw(raw);
  cache = { raw, value: next };
  listeners.forEach((l) => l());
}

export function subscribeProgress(listener: Listener): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === PROGRESS_KEY) listener();
  };
  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}

const serverSnapshot = () => EMPTY_PROGRESS;

/** React hook: the current progress, re-rendering when it changes (in any tab). */
export function useProgress(): Progress {
  return useSyncExternalStore(subscribeProgress, getProgress, serverSnapshot);
}

/** For tests only. */
export function __resetProgressStore(): void {
  memory = null;
  cache = null;
  listeners.clear();
}
