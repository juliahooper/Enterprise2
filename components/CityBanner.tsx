import type { ReactNode } from "react";
import { BANNER_ALT } from "@/lib/copy";
import type { WorldMeta } from "@/lib/world";
import { KartSprite } from "./KartSprite";

/**
 * A world's pixel-art city banner with the page title over it.
 * - "home": full width at the banner's own 160:48 shape
 * - "topic": a fixed 288px strip, cropped from the bottom so the road and kart stay in view
 * Your kart drives along the road at the bottom.
 */
export function CityBanner({
  world,
  variant,
  eyebrow,
  title,
  children,
}: {
  world: WorldMeta;
  variant: "home" | "topic";
  eyebrow: ReactNode;
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={`banner banner-${variant}`}>
      <img
        className="banner-art pixelated"
        src={world.banner}
        width={160}
        height={48}
        alt={BANNER_ALT[world.citySlug] ?? `Pixel art of ${world.city}.`}
      />
      <div className="scanlines" aria-hidden="true" />
      <div className="banner-kart" aria-hidden="true">
        <KartSprite view="side" decorative scale={variant === "topic" ? 3 : 4} />
      </div>
      <div className="banner-text">
        <p className="eyebrow banner-eyebrow">{eyebrow}</p>
        <h1 className="banner-title">{title}</h1>
        {children}
      </div>
    </div>
  );
}
