import type { ReactNode } from "react";
import type { WorldMeta } from "@/lib/world";
import { KartSprite } from "./KartSprite";

/**
 * A world's pixel-art city banner, with your kart driving along the road at the bottom.
 * - "home" (path pages): as on the landing page, the title sits on a band of page colour above
 *   the art, never over it; the banner below is art alone, at its own 160:48 shape.
 * - "topic": a fixed 288px strip, cropped from the bottom so the road and kart stay in view,
 *   with the title over a dark gradient.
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
  const art = (
    <>
      <img className="banner-art pixelated" src={world.banner} width={160} height={48} alt={world.bannerAlt} />
      <div className="scanlines" aria-hidden="true" />
      <div className="banner-kart" aria-hidden="true">
        <KartSprite view="side" decorative scale={variant === "topic" ? 3 : 4} />
      </div>
    </>
  );

  if (variant === "home") {
    return (
      <>
        <header className="world-head wrap">
          <p className="eyebrow world-eyebrow">{eyebrow}</p>
          <h1 className="world-title">{title}</h1>
          {children}
        </header>
        <div className="banner banner-home">{art}</div>
      </>
    );
  }

  return (
    <div className="banner banner-topic">
      {art}
      <div className="banner-text">
        <p className="eyebrow banner-eyebrow">{eyebrow}</p>
        <h1 className="banner-title">{title}</h1>
        {children}
      </div>
    </div>
  );
}
