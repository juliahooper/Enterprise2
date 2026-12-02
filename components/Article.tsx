"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Interactive } from "@/lib/game/schema";
import { getProgress, setQuest, updateProgress } from "@/lib/progress";
import { InteractiveView } from "./interactive/InteractiveView";

/**
 * Renders a section's HTML and brings its interactive bits to life:
 * - GFM checklists become tickable, remembered per page in localStorage
 * - the first numbered list in the Exercise section becomes a tickable quest log
 * - ```mermaid blocks are drawn as diagrams (dark theme, to sit on the arcade palette)
 * The HTML comes from our own markdown at build time.
 */
export function Article({
  html,
  pageKey,
  interactives = [],
  checkpoint,
}: {
  html: string;
  pageKey: string;
  interactives?: Interactive[];
  /** Set on topic pages: finishing a game here clears this checkpoint. */
  checkpoint?: { path: string; topic: string };
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const setRef = useCallback((el: HTMLDivElement | null) => {
    ref.current = el;
    setRoot(el);
  }, []);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const offChecklists = enableChecklists(root, pageKey);
    const offQuests = enableQuestLog(root, pageKey);
    return () => {
      offChecklists();
      offQuests();
    };
  }, [html, pageKey]);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    void renderMermaid(root);
  }, [html]);

  // Games mount into the slots the markdown pipeline left in the HTML.
  const [slots, setSlots] = useState<Array<{ el: HTMLElement; game: Interactive }>>([]);
  useEffect(() => {
    if (!root) return;
    const found = Array.from(root.querySelectorAll<HTMLElement>(".interactive-slot[data-interactive]")).flatMap((el) => {
      const game = interactives.find((g) => g.id === el.dataset.interactive);
      return game ? [{ el, game }] : [];
    });
    setSlots(found);
  }, [root, html, interactives]);

  return (
    <>
      <div ref={setRef} className="prose" dangerouslySetInnerHTML={{ __html: html }} />
            {slots.map(({ el, game }) => createPortal(<InteractiveView game={game} checkpoint={checkpoint} />, el, game.id))}
    </>
  );
}

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage blocked: the tick lasts for this visit only.
  }
}

function enableChecklists(root: HTMLElement, pageKey: string): () => void {
  const boxes = Array.from(root.querySelectorAll<HTMLInputElement>("li.task-list-item > input[type=checkbox]"));
  const key = (i: number) => `checklist:${pageKey}:${i}`;
  const handlers = boxes.map((box, i) => {
    box.disabled = false;
    const label = box.parentElement?.textContent?.trim();
    if (label) box.setAttribute("aria-label", label);
    box.checked = safeGet(key(i)) === "1";
    const onChange = () => safeSet(key(i), box.checked ? "1" : "0");
    box.addEventListener("change", onChange);
    return () => box.removeEventListener("change", onChange);
  });
  return () => handlers.forEach((off) => off());
}

/**
 * Quest log: the items of the first numbered list in the Exercise section get a
 * checkbox each (kept inside the <ol>, so it's still a list). Ticks are saved with
 * the rest of the player's progress.
 */
function enableQuestLog(root: HTMLElement, pageKey: string): () => void {
  const exercise = Array.from(root.querySelectorAll("h2")).find((h) => /^exercise/i.test(h.textContent?.trim() ?? ""));
  if (!exercise) return () => {};
  let list: HTMLOListElement | null = null;
  for (let el = exercise.nextElementSibling; el && el.tagName !== "H2"; el = el.nextElementSibling) {
    if (el.classList.contains("interactive-slot")) continue;
    list = el.tagName === "OL" ? (el as HTMLOListElement) : el.querySelector("ol");
    if (list) break;
  }
  if (!list) return () => {};

  const items = Array.from(list.children).filter((li): li is HTMLLIElement => li.tagName === "LI");
  if (!list.dataset.quest) {
    list.dataset.quest = "true";
    list.classList.add("quest-log");
    items.forEach((li) => {
      const label = document.createElement("label");
      label.className = "quest-item";
      const box = document.createElement("input");
      box.type = "checkbox";
      box.className = "quest-box";
      const text = document.createElement("span");
      text.className = "quest-text";
      while (li.firstChild) text.appendChild(li.firstChild);
      label.append(box, text);
      li.appendChild(label);
    });
  }

  const saved = getProgress().quests[pageKey] ?? {};
  const offs = items.map((li, i) => {
    const box = li.querySelector<HTMLInputElement>("input.quest-box");
    if (!box) return () => {};
    box.checked = saved[String(i)] === true;
    li.classList.toggle("is-done", box.checked);
    const onChange = () => {
      li.classList.toggle("is-done", box.checked);
      updateProgress((p) => setQuest(p, pageKey, i, box.checked));
    };
    box.addEventListener("change", onChange);
    return () => box.removeEventListener("change", onChange);
  });
  return () => offs.forEach((off) => off());
}

let mermaidReady: Promise<typeof import("mermaid").default> | undefined;

async function renderMermaid(root: HTMLElement) {
  const blocks = Array.from(root.querySelectorAll<HTMLElement>(".mermaid-diagram:not([data-rendered])"));
  if (blocks.length === 0) return;
  mermaidReady ??= import("mermaid").then(({ default: mermaid }) => {
    mermaid.initialize({ startOnLoad: false, theme: "dark", securityLevel: "strict" });
    return mermaid;
  });
  const mermaid = await mermaidReady;
  for (const [i, block] of blocks.entries()) {
    const source = block.querySelector(".mermaid-src")?.textContent ?? "";
    try {
      const { svg } = await mermaid.render(`mermaid-${Date.now()}-${i}`, source);
      block.innerHTML = svg;
      block.setAttribute("role", "img");
      block.setAttribute("aria-label", "Diagram");
      block.dataset.rendered = "true";
    } catch {
      block.dataset.rendered = "error";
    }
  }
}
