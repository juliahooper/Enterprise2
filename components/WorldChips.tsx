"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { KART_GRID, KartSprite } from "./KartSprite";

export interface ChipWorld {
  slug: string;
  city: string;
  label: string;
  accent: string;
  /** Chip anchor in the scene, as % of its width and height. */
  left: number;
  top: number;
  /** Bridge and island path from the road's end to this island, in scene pixels. */
  route: Array<[number, number]>;
  icon: string;
}

type Pt = [number, number];

const DRIVE_MS = 700;
/** The rear-view kart sprite's width, drawn 1:1 with the scene's pixels. */
const KART_PX = KART_GRID.rear.w;

/** The path's name, then its city. */
function ChipText({ w }: { w: ChipWorld }) {
  return (
    <>
      <span className="chip-label">{w.label}</span>
      <span className="chip-city">{w.city}</span>
    </>
  );
}

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

/**
 * The four island links over the landing scene, plus your kart on the starting grid.
 * Picking a world drives the kart along that bridge, then navigates. The links are
 * plain <a> elements, so they work instantly without JavaScript or with reduced motion.
 */
export function WorldChips({ worlds, kart: start, size: [W, H] }: { worlds: ChipWorld[]; kart: Pt; size: Pt }) {
  const router = useRouter();
  const kart = useRef<HTMLDivElement>(null);
  const [driving, setDriving] = useState<string | null>(null);

  const drive = (e: MouseEvent<HTMLAnchorElement>, w: ChipWorld) => {
    const href = `/${w.slug}`;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (prefersReducedMotion() || !kart.current?.animate || driving) return;
    e.preventDefault();
    setDriving(w.slug);
    router.prefetch(href);
    const frames = [start, ...w.route].map(([x, y], i, all) => ({
      left: `${(x / W) * 100}%`,
      top: `${(y / H) * 100}%`,
      // Further away = smaller.
      transform: `translate(-50%, -100%) scale(${1 - (i / (all.length - 1)) * 0.7})`,
    }));
    // A kart pulling away from the grid speeds up; ease-in is the physics here, not UI feedback.
    const anim = kart.current.animate(frames, { duration: DRIVE_MS, easing: "ease-in", fill: "forwards" });
    anim.onfinish = () => router.push(href);
  };

  return (
    <>
      <div
        ref={kart}
        className={`cliff-kart${driving ? " is-driving" : ""}`}
        style={{ left: `${(start[0] / W) * 100}%`, top: `${(start[1] / H) * 100}%`, width: `${(KART_PX / W) * 100}%` }}
      >
        <KartSprite view="rear" scale={5} />
      </div>
      <ul className="world-chips" role="list">
        {worlds.map((w) => (
          <li key={w.slug} style={{ left: `${w.left}%`, top: `${w.top}%` }}>
            <a
              href={`/${w.slug}`}
              className="chip"
              onClick={(e) => drive(e, w)}
              aria-label={`${w.label}, ${w.city}`}
              style={{ "--chip-accent": w.accent } as CSSProperties}
            >
              <ChipText w={w} />
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}

/** Under 768px the chips leave the scene and become a 2×2 grid of big buttons. */
export function MobileChips({ worlds }: { worlds: ChipWorld[] }) {
  return (
    <ul className="mobile-chips" role="list">
      {worlds.map((w) => (
        <li key={w.slug}>
          <a href={`/${w.slug}`} className="mchip" style={{ "--chip-accent": w.accent } as CSSProperties}>
            <img className="pixelated" src={w.icon} width={40} height={40} alt="" />
            <ChipText w={w} />
          </a>
        </li>
      ))}
    </ul>
  );
}
