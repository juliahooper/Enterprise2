"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Interactive } from "@/lib/game/schema";
import { InteractiveView } from "./interactive/InteractiveView";
import type { ReviewTarget } from "./writer/ReviewLayer";
import { ReviewLayer } from "./writer/WriterShell";

/**
 * Renders a section's HTML and brings its interactive bits to life:
 * - GFM checklists become tickable, remembered per page in localStorage
 * - ```mermaid blocks are drawn as diagrams (black-and-white theme)
 * The HTML comes from our own markdown at build time.
 */
export function Article({
  html,
  pageKey,
  review,
  interactives = [],
}: {
  html: string;
  pageKey: string;
  review?: ReviewTarget;
  interactives?: Interactive[];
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
    return enableChecklists(root, pageKey);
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
      {slots.map(({ el, game }) => createPortal(<InteractiveView game={game} />, el, game.id))}
      {ReviewLayer && review && root && <ReviewLayer root={root} {...review} />}
    </>
  );
}

function enableChecklists(root: HTMLElement, pageKey: string): () => void {
  const boxes = Array.from(root.querySelectorAll<HTMLInputElement>("li.task-list-item > input[type=checkbox]"));
  const key = (i: number) => `checklist:${pageKey}:${i}`;
  const handlers = boxes.map((box, i) => {
    box.disabled = false;
    const label = box.parentElement?.textContent?.trim();
    if (label) box.setAttribute("aria-label", label);
    box.checked = localStorage.getItem(key(i)) === "1";
    const onChange = () => localStorage.setItem(key(i), box.checked ? "1" : "0");
    box.addEventListener("change", onChange);
    return () => box.removeEventListener("change", onChange);
  });
  return () => handlers.forEach((off) => off());
}

let mermaidReady: Promise<typeof import("mermaid").default> | undefined;

async function renderMermaid(root: HTMLElement) {
  const blocks = Array.from(root.querySelectorAll<HTMLElement>(".mermaid-diagram:not([data-rendered])"));
  if (blocks.length === 0) return;
  mermaidReady ??= import("mermaid").then(({ default: mermaid }) => {
    mermaid.initialize({ startOnLoad: false, theme: "neutral", securityLevel: "strict" });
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
