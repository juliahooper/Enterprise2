"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { COPY } from "@/lib/copy";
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
import { KartSprite } from "./KartSprite";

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
      <div className="swatches">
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

/** The garage: build your kart, see it from behind and from the side, save it in this browser. */
export function KartBuilder() {
  const router = useRouter();
  const [kart, setKart] = useState<Kart | null>(null);
  const nameId = useId();

  // Load the saved kart after hydration (storage isn't available on the server).
  useEffect(() => setKart(getKart()), []);

  if (!kart) return <p className="muted">Opening the garage…</p>;

  const set = (patch: Partial<Kart>) => setKart((k) => (k ? { ...k, ...patch } : k));
  const shownName = kart.name.trim() || "Racer";

  return (
    <div className="garage">
      <div className="garage-preview pbx pbx-deep">
        <div className="garage-preview-head">
          <p className="garage-label">Rear view</p>
          <p className="garage-plate">
            {shownName} #{kart.num}
          </p>
        </div>
        <div className="garage-rear">
          <KartSprite view="rear" kart={kart} scale={14} className="garage-sprite" />
          <div className="garage-road" aria-hidden="true" />
        </div>
        <p className="garage-label garage-side-label">Side view</p>
        <div className="garage-side">
          <KartSprite view="side" kart={kart} scale={9} className="garage-sprite" />
          <div className="garage-road is-thin" aria-hidden="true" />
        </div>
      </div>

      <div className="garage-controls">
        <div className="garage-row">
          <div className="garage-control garage-name">
            <label htmlFor={nameId} className="garage-label">
              Racer name
            </label>
            <input
              id={nameId}
              type="text"
              maxLength={MAX_NAME}
              autoComplete="off"
              spellCheck={false}
              value={kart.name}
              onChange={(e) => set({ name: e.target.value.slice(0, MAX_NAME) })}
            />
          </div>
          <div className="garage-control" role="group" aria-label="Number">
            <p className="garage-label" aria-hidden="true">
              Number
            </p>
            <div className="number-picker">
              <button type="button" className="pill" aria-label="Lower number" onClick={() => set({ num: wrapNumber(kart.num - 1) })}>
                −
              </button>
              <output className="number-value" aria-live="polite" aria-label={`Number ${kart.num}`}>
                {kart.num}
              </output>
              <button type="button" className="pill" aria-label="Raise number" onClick={() => set({ num: wrapNumber(kart.num + 1) })}>
                +
              </button>
            </div>
          </div>
        </div>

        <Swatches label="Body colour" list={BODY_COLOURS} value={kart.body} onPick={(body) => set({ body })} />
        <Swatches label="Trim and spoiler" list={TRIM_COLOURS} value={kart.trim} onPick={(trim) => set({ trim })} />
        <Swatches label="Helmet" list={HELMET_COLOURS} value={kart.helmet} onPick={(helmet) => set({ helmet })} />
        <Pills label="Body style" list={SHAPES} value={kart.shape} onPick={(shape) => set({ shape })} />
        <Pills label="Wheels" list={WHEELS} value={kart.wheel} onPick={(wheel) => set({ wheel })} />

        <div className="garage-actions">
          <button type="button" className="pbtn pbtn-secondary" onClick={() => setKart(randomKart(kart))}>
            {COPY.randomise}
          </button>
          <button
            type="button"
            className="pbtn pbtn-primary"
            onClick={() => {
              saveKart(kart);
              router.push("/");
            }}
          >
            {COPY.saveKart}
          </button>
        </div>
        <p className="note">{COPY.garageNote}</p>
      </div>
    </div>
  );
}
