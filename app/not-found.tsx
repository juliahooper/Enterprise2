import type { Metadata } from "next";
import { KartSprite } from "@/components/KartSprite";
import { SiteHeader } from "@/components/SiteHeader";
import { getSiteText } from "@/lib/siteText";

export const metadata: Metadata = { title: getSiteText().shared.not_found.page_title };

/** A road that runs out at a broken plank bridge, 80×24 grid. */
function BrokenBridge() {
  const planks: Array<[number, number]> = [[30, 15], [34, 15], [38, 16], [43, 18], [47, 21]];
  return (
    <svg className="broken-bridge pixelated" viewBox="0 0 80 24" shapeRendering="crispEdges" aria-hidden="true">
      <rect x="0" y="0" width="80" height="24" fill="#1E2A6E" />
      <rect x="0" y="8" width="80" height="6" fill="#4B3A92" />
      <rect x="0" y="12" width="80" height="2" fill="#7B4FB8" />
      <rect x="60" y="3" width="1" height="1" fill="#FFFDF7" />
      <rect x="9" y="5" width="1" height="1" fill="#FFFDF7" />
      <rect x="70" y="7" width="1" height="1" fill="#FFD23F" />
      {/* cliff and road */}
      <rect x="0" y="16" width="30" height="8" fill="#3E9E45" />
      <rect x="0" y="15" width="30" height="1" fill="#9BE866" />
      <rect x="0" y="17" width="30" height="7" fill="#6E3B22" />
      <rect x="0" y="15" width="30" height="2" fill="#E3A93A" />
      <rect x="0" y="15" width="30" height="1" fill="#F7D56A" />
      {/* bridge planks, falling away */}
      {planks.map(([x, y], i) => (
        <rect key={x} x={x} y={y} width="3" height="1" fill={i < 2 ? "#D2A15F" : "#8A5A2E"} />
      ))}
      <rect x="30" y="16" width="12" height="1" fill="#8A5A2E" />
      <rect x="41" y="17" width="1" height="2" fill="#8A5A2E" />
      {/* far cliff */}
      <rect x="64" y="16" width="16" height="8" fill="#6E3B22" />
      <rect x="64" y="15" width="16" height="2" fill="#3E9E45" />
      <rect x="64" y="15" width="16" height="1" fill="#9BE866" />
      {/* clouds below */}
      <rect x="44" y="21" width="14" height="3" fill="#FFFDF7" />
      <rect x="47" y="20" width="7" height="1" fill="#FFFDF7" />
    </svg>
  );
}

export default function NotFound() {
  const t = getSiteText().shared.not_found;
  return (
    <>
      <SiteHeader />
      <main id="main" className="wrap lost">
        <div className="lost-scene">
          <BrokenBridge />
          <div className="lost-kart">
            <KartSprite view="side" scale={3} decorative />
          </div>
        </div>
        <h1 className="page-title">{t.title}</h1>
        <p>
          <a href="/" className="pbtn pbtn-primary">
            {t.back}
          </a>
        </p>
      </main>
    </>
  );
}
