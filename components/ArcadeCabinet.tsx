import type { ReactNode } from "react";

/**
 * Every mini-game sits in an arcade cabinet: a neon marquee, a CRT screen and a
 * decorative control panel (joystick and two buttons, hidden from assistive tech).
 */
export function ArcadeCabinet({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="cabinet">
      <div className="cabinet-marquee" aria-hidden="true">
        {title}
      </div>
      <div className="cabinet-screen">{children}</div>
      <div className="cabinet-panel" aria-hidden="true">
        <svg width="70" height="70" viewBox="0 0 14 14" shapeRendering="crispEdges">
          <rect x="4" y="10" width="6" height="3" fill="#120C2E" />
          <rect x="5" y="9" width="4" height="1" fill="#120C2E" />
          <rect x="6" y="4" width="2" height="6" fill="#9A98A8" />
          <rect x="6" y="4" width="1" height="6" fill="#C9C7D6" />
          <rect x="5" y="1" width="4" height="1" fill="#E5322D" />
          <rect x="4" y="2" width="6" height="3" fill="#E5322D" />
          <rect x="5" y="5" width="4" height="1" fill="#A8201C" />
          <rect x="5" y="2" width="1" height="1" fill="#FF8A80" />
        </svg>
        <div className="cabinet-buttons">
          <span className="cabinet-button is-pink" />
          <span className="cabinet-button is-gold" />
        </div>
      </div>
    </div>
  );
}
