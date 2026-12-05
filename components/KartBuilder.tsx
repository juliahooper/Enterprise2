"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import {
  BODY_COLOURS,
  HELMET_COLOURS,
  MAX_NAME,
  SHAPES,
  TRIM_COLOURS,
  WHEELS,
  getKart,
  randomKart,
  saveKart,
  wrapNumber,
  type Kart,
  type Swatch,
} from "@/lib/kart";
import { KART_GRID, KartSprite } from "./KartSprite";
import { useSiteText } from "./SiteText";

function Swatches({
  label,
  list,
  value,
  onPick,
}: {
  label: string;
  list: readonly Swatch[];
  value: string;
  onPick: (hex: string) => void;
}) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="garage-control">
      <p id={id} className="garage-label">
        {label}
      </p>
      <div className="swatches" style={{ "--n": list.length } as CSSProperties}>
        {list.map(([name, hex]) => (
          <button
            key={name}
            type="button"
            className="swatch"
            aria-label={name}
            aria-pressed={hex.toLowerCase() === value.toLowerCase()}
            style={{ background: hex }}
            onClick={() => onPick(hex)}
          />
        ))}
      </div>
    </div>
  );
}

function Pills<T extends string>({
  label,
  list,
  value,
  onPick,
}: {
  label: string;
  list: ReadonlyArray<readonly [T, string]>;
  value: T;
  onPick: (v: T) => void;
}) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="garage-control">
      <p id={id} className="garage-label">
        {label}
      </p>
      <div className="pills">
        {list.map(([v, name]) => (
          <button key={v} type="button" className="pill" aria-pressed={v === value} onClick={() => onPick(v)}>
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

/** One sprite pixel, as a share of the rear kart's height. */
const SPRITE_PX = 100 / KART_GRID.rear.h;

/**
 * A two-pixel hop when a part changes, so the eye goes to the kart. Held frames, like the
 * landing clouds' one-pixel drift: the kart moves in whole sprite pixels, never between them.
 */
const HOP: Keyframe[] = [0, -1, -2, -1, 0].map((px) => ({
  transform: `translateY(${px * SPRITE_PX}%)`,
  easing: "steps(1, end)",
}));

const TABS = ["racer", "paint", "parts"] as const;
type Tab = (typeof TABS)[number];

/**
 * The garage: your kart on a plain stage with an underglow in its body colour, under a
 * number-plate chip, beside the controls. The controls are three tabs (racer, paint, parts) you
 * can move between in any order; Randomise and Save stay under them. Save keeps it in this browser.
 */
export function KartBuilder({ head }: { head: ReactNode }) {
  const router = useRouter();
  const { garage } = useSiteText().shared;
  const [kart, setKart] = useState<Kart | null>(null);
  const [tab, setTab] = useState<Tab>("racer");
  const base = useId();
  const nameId = `${base}-name`;
  const body = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({});

  // Load the saved kart after hydration (storage isn't available on the server).
  useEffect(() => setKart(getKart()), []);

  // Hop when the look changes (not on load, and not while typing the name).
  const look = kart && [kart.body, kart.trim, kart.helmet, kart.shape, kart.wheel].join();
  const lastLook = useRef(look);
  useEffect(() => {
    const was = lastLook.current;
    lastLook.current = look;
    if (!was || was === look || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    body.current?.animate(HOP, { duration: 200 });
  }, [look]);

  const set = (patch: Partial<Kart>) => setKart((k) => (k ? { ...k, ...patch } : k));
  const shownName = kart?.name.trim() || garage.default_name;

  const tabName: Record<Tab, string> = { racer: garage.tab_racer, paint: garage.tab_paint, parts: garage.tab_parts };
  const tabId = (t: Tab) => `${base}-tab-${t}`;
  const panelId = (t: Tab) => `${base}-panel-${t}`;

  /** Selects a tab and puts focus on it, so keyboard and screen-reader users land on the change. */
  const goTo = (t: Tab) => {
    setTab(t);
    tabRefs.current[t]?.focus();
  };

  // Arrow keys move between tabs (the WAI-ARIA tabs pattern); Tab moves into the panel.
  const onTabKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = TABS.indexOf(tab);
    const next =
      e.key === "ArrowRight" ? TABS[(i + 1) % TABS.length]
      : e.key === "ArrowLeft" ? TABS[(i + TABS.length - 1) % TABS.length]
      : e.key === "Home" ? TABS[0]
      : e.key === "End" ? TABS[TABS.length - 1]
      : undefined;
    if (!next) return;
    e.preventDefault();
    goTo(next);
  };

  /** One tab's controls, then a link on to the next tab (none after the last). */
  const panel = (t: Tab, children: ReactNode) => {
    const after = TABS[TABS.indexOf(t) + 1];
    return (
      <div
        key={t}
        id={panelId(t)}
        role="tabpanel"
        aria-labelledby={tabId(t)}
        className="garage-tabpanel"
        hidden={t !== tab}
      >
        {children}
        {after && (
          <button type="button" className="link-button garage-next" onClick={() => goTo(after)}>
            {garage.next_tab.replace("{tab}", tabName[after])}
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="garage">
      {head}
      <div className="garage-stage">
        {kart && (
          <div className="garage-kart" style={{ "--glow": kart.body } as CSSProperties}>
            <p className="garage-plate">
              {shownName} #{kart.num}
            </p>
            <div ref={body} className="garage-kart-body">
              <KartSprite view="rear" kart={kart} scale={8} />
            </div>
          </div>
        )}
      </div>

      {/* The controls panel, then Randomise as its own button under it. */}
      <div className="garage-controls">
        <div className="garage-panel">
          {!kart ? (
            <p className="muted">{garage.loading}</p>
          ) : (
            <>
              <div role="tablist" aria-label={garage.tabs_label} className="garage-tabs" onKeyDown={onTabKey}>
                {TABS.map((t) => (
                  <button
                    key={t}
                    ref={(el) => {
                      tabRefs.current[t] = el;
                    }}
                    id={tabId(t)}
                    type="button"
                    role="tab"
                    aria-selected={t === tab}
                    aria-controls={panelId(t)}
                    tabIndex={t === tab ? 0 : -1}
                    className="garage-tab"
                    onClick={() => setTab(t)}
                  >
                    {tabName[t]}
                  </button>
                ))}
              </div>

              {/* Only the open tab is shown, so the panel is as tall as that tab's controls. */}
              <div className="garage-tabpanels">
                {panel(
                  "racer",
                  <div className="garage-row">
                    <div className="garage-control garage-name">
                      <label htmlFor={nameId} className="garage-label">
                        {garage.name}
                      </label>
                      <input
                        id={nameId}
                        type="text"
                        maxLength={MAX_NAME}
                        autoComplete="off"
                        autoCapitalize="words"
                        spellCheck={false}
                        enterKeyHint="done"
                        value={kart.name}
                        onChange={(e) => set({ name: e.target.value.slice(0, MAX_NAME) })}
                      />
                    </div>
                    <div className="garage-control" role="group" aria-label={garage.number}>
                      <p className="garage-label" aria-hidden="true">
                        {garage.number}
                      </p>
                      <div className="number-picker">
                        <button
                          type="button"
                          className="pill"
                          aria-label={garage.lower}
                          onClick={() => set({ num: wrapNumber(kart.num - 1) })}
                        >
                          −
                        </button>
                        <output
                          className="number-value"
                          aria-live="polite"
                          aria-label={garage.number_value.replace("{n}", String(kart.num))}
                        >
                          {kart.num}
                        </output>
                        <button
                          type="button"
                          className="pill"
                          aria-label={garage.raise}
                          onClick={() => set({ num: wrapNumber(kart.num + 1) })}
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>,
                )}
                {panel(
                  "paint",
                  <>
                    <Swatches label={garage.body_colour} list={BODY_COLOURS} value={kart.body} onPick={(b) => set({ body: b })} />
                    <Swatches label={garage.trim} list={TRIM_COLOURS} value={kart.trim} onPick={(trim) => set({ trim })} />
                    <Swatches label={garage.helmet} list={HELMET_COLOURS} value={kart.helmet} onPick={(helmet) => set({ helmet })} />
                  </>,
                )}
                {panel(
                  "parts",
                  <>
                    <Pills label={garage.body_style} list={SHAPES} value={kart.shape} onPick={(shape) => set({ shape })} />
                    <Pills label={garage.wheels} list={WHEELS} value={kart.wheel} onPick={(wheel) => set({ wheel })} />
                    <div className="garage-control">
                      <p className="garage-label">{garage.side_view}</p>
                      <div className="garage-side">
                        <KartSprite view="side" kart={kart} scale={4} className="garage-side-sprite" />
                      </div>
                    </div>
                  </>,
                )}
              </div>

              <div className="garage-actions">
                <button
                  type="button"
                  className="pbtn pbtn-primary"
                  onClick={() => {
                    saveKart(kart);
                    router.push("/");
                  }}
                >
                  {garage.save}
                </button>
              </div>
              <p className="note">{garage.note}</p>
            </>
          )}
        </div>
        {kart && (
          <button type="button" className="pbtn pbtn-secondary garage-randomise" onClick={() => setKart(randomKart(kart))}>
            {garage.randomise}
          </button>
        )}
      </div>
    </div>
  );
}
