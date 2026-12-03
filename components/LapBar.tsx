"use client";

import { useEffect, useState } from "react";
import type { LapItem } from "@/lib/lapLabels";
import { useSiteText } from "./SiteText";

/** Pixels from the top of the viewport at which a heading counts as "reached". */
const LINE = 140;

/**
 * Sticky progress bar for a topic page: one segment per section. Segments you've
 * scrolled past fill with the world's colour. On small screens it folds into
 * a "Section 3/6" button that opens the list.
 */
export function LapBar({ items }: { items: LapItem[] }) {
  const t = useSiteText().topicPage;
  const [current, setCurrent] = useState(-1);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const headings = items
      .map((it) => document.getElementById(it.id))
      .filter((el): el is HTMLElement => el !== null);
    if (headings.length === 0) return;

    const update = () => {
      let idx = -1;
      headings.forEach((h, i) => {
        if (h.getBoundingClientRect().top <= LINE) idx = i;
      });
      setCurrent(idx);
    };

    const io = new IntersectionObserver(update, {
      rootMargin: `-${LINE}px 0px 0px 0px`,
      threshold: [0, 1],
    });
    headings.forEach((h) => io.observe(h));
    update();
    return () => io.disconnect();
  }, [items]);

  if (items.length < 2) return null;
  const shown = Math.max(1, current + 1);

  return (
    <nav className="lapbar pbx" aria-label={t.sections_label}>
      <span className="lapbar-label" aria-hidden="true">
        {t.sections}
      </span>
      <button
        type="button"
        className="lapbar-toggle"
        aria-expanded={open}
        aria-controls="lapbar-list"
        onClick={() => setOpen((o) => !o)}
      >
        {t.sections} {shown}/{items.length} <span aria-hidden="true">▾</span>
      </button>
      <ol id="lapbar-list" className={`lapbar-list${open ? " is-open" : ""}`}>
        {items.map((it, i) => (
          <li key={it.id}>
            <a
              href={`#${it.id}`}
              className={`lapbar-seg${i <= current ? " is-passed" : ""}${i === current ? " is-current" : ""}`}
              aria-current={i === current ? "location" : undefined}
              title={it.full !== it.label ? it.full : undefined}
              onClick={() => setOpen(false)}
            >
              <span className="lapbar-fill" aria-hidden="true" />
              <span className="lapbar-text">
                <span aria-hidden="true">{i + 1}. </span>
                {it.label}
              </span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
