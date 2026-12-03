"use client";

import { useProgress } from "@/lib/progress";
import { useSiteText } from "./SiteText";

/** "Coins 045" in the header, read from this browser's progress. */
export function HudCoins({ className }: { className?: string }) {
  const { coins } = useProgress();
  const label = useSiteText().shared.coins;
  return (
    <span className={["hud-coins", className ?? ""].filter(Boolean).join(" ")}>
      <svg className="hud-coin" viewBox="0 0 8 8" width="16" height="16" shapeRendering="crispEdges" aria-hidden="true">
        <rect x="2" y="0" width="4" height="8" fill="#C98F1E" />
        <rect x="1" y="1" width="6" height="6" fill="#C98F1E" />
        <rect x="0" y="2" width="8" height="4" fill="#C98F1E" />
        <rect x="2" y="1" width="4" height="6" fill="#FFD23F" />
        <rect x="1" y="2" width="6" height="4" fill="#FFD23F" />
        <rect x="3" y="2" width="1" height="4" fill="#FFF2B0" />
      </svg>
      <span>
        {label} <span className="hud-coins-n">{String(Math.min(coins, 999)).padStart(3, "0")}</span>
      </span>
    </span>
  );
}
