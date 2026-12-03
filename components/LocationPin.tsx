/** A small pixel-art map pin, in the current text colour. Decorative: the city name sits next to it. */
export function LocationPin({ className }: { className?: string }) {
  return (
    <svg
      className={["pin", className ?? ""].filter(Boolean).join(" ")}
      viewBox="0 0 7 9"
      width="14"
      height="18"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <rect x="2" y="0" width="3" height="1" fill="currentColor" />
      <rect x="1" y="1" width="5" height="1" fill="currentColor" />
      <rect x="0" y="2" width="7" height="3" fill="currentColor" />
      <rect x="1" y="5" width="5" height="1" fill="currentColor" />
      <rect x="2" y="6" width="3" height="1" fill="currentColor" />
      <rect x="3" y="7" width="1" height="2" fill="currentColor" />
      <rect x="3" y="2" width="1" height="2" fill="#0B0820" />
    </svg>
  );
}
