"use client";

import { useSyncExternalStore } from "react";
import { WRITER_HEADER } from "@/lib/review/types";

/**
 * Reader/writer mode and the picked name, shared by the header controls and
 * every page's review layer. Stored in localStorage so it survives reloads.
 */
export interface WriterState {
  mode: "reader" | "writer";
  userId: string | null;
}

const KEY = "enterprise2:writer";
const EVENT = "enterprise2:writer-change";
const SERVER: WriterState = { mode: "reader", userId: null };

let cache: { raw: string | null; state: WriterState } | undefined;

function read(): WriterState {
  const raw = localStorage.getItem(KEY);
  if (cache && cache.raw === raw) return cache.state;
  let state = SERVER;
  try {
    const parsed = raw ? (JSON.parse(raw) as Partial<WriterState>) : {};
    state = {
      mode: parsed.mode === "writer" && parsed.userId ? "writer" : "reader",
      userId: parsed.userId ?? null,
    };
  } catch {
    // fall through to reader mode
  }
  cache = { raw, state };
  return state;
}

function write(next: WriterState) {
  localStorage.setItem(KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function useWriterState(): WriterState {
  return useSyncExternalStore(subscribe, read, () => SERVER);
}

export function setMode(mode: WriterState["mode"]) {
  write({ ...read(), mode });
}

export function setUser(userId: string | null) {
  write({ mode: userId ? "writer" : "reader", userId });
}

/** fetch() for the review API, sending the picked name. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { userId } = read();
  const res = await fetch(path, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(userId ? { [WRITER_HEADER]: userId } : {}),
      ...init.headers,
    },
  });
  const text = await res.text();
  const data = text && res.headers.get("content-type")?.includes("json") ? JSON.parse(text) : text;
  if (!res.ok) {
    const message = (data as { error?: string })?.error ?? `Request failed (${res.status})`;
    throw Object.assign(new Error(message), { status: res.status, data });
  }
  return data as T;
}
