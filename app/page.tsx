import Link from "next/link";
import type { CSSProperties } from "react";
import { MobileChips, WorldChips, type ChipWorld } from "@/components/WorldChips";
import { getNavTree } from "@/lib/content";
import { landingScene as scene, type Pt } from "@/lib/landingScene";
import { pixelUrl } from "@/lib/pixelAsset";
import { getSiteText } from "@/lib/siteText";
import { getCheckpoints, getWorldMeta, orderPaths } from "@/lib/world";

const ISLANDS = scene.islands;
const [SW, SH] = scene.size;

/** Samples a cubic Bézier into points (for the kart's drive along a bridge). */
function bezier(p0: Pt, p1: Pt, p2: Pt, p3: Pt, steps = 8): Pt[] {
  return Array.from({ length: steps }, (_, k) => {
    const t = (k + 1) / steps;
    const u = 1 - t;
    const f = (i: 0 | 1) => u ** 3 * p0[i] + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t ** 3 * p3[i];
    return [f(0), f(1)];
  });
}

/** An image's full size and the box its artwork fills, in the image's own pixels. */
interface CropBox {
  size: [number, number];
  box: [x: number, y: number, w: number, h: number];
}

/**
 * The title and tyre art were exported from a design tool on large empty canvases. This shows
 * only the box the artwork fills, so the files stay as exported. Measured by rendering each one.
 */
const TITLE_ART: CropBox = { size: [1920, 1080], box: [36, 352, 1838, 496] };
const TYRE_ART: CropBox = { size: [2000, 2000], box: [266, 448, 1408, 1157] };

function CroppedImg({
  src,
  art: { size, box },
  alt,
  className,
  priority,
}: {
  src: string;
  art: CropBox;
  alt: string;
  className?: string;
  priority?: boolean;
}) {
  const [x, y, w, h] = box;
  return (
    <span className={`crop ${className ?? ""}`} style={{ aspectRatio: `${w} / ${h}` }}>
      <img
        src={src}
        width={size[0]}
        height={size[1]}
        alt={alt}
        fetchPriority={priority ? "high" : undefined}
        style={{ width: `${(size[0] / w) * 100}%`, left: `${(-x / w) * 100}%`, top: `${(-y / h) * 100}%` }}
      />
    </span>
  );
}

/** From the fade row down, the scene's opacity eases out to nothing at the bottom edge. */
const FADE = (scene.fadeFrom / SH) * 100;
const fadeMask = `linear-gradient(to bottom, #000 ${FADE}%, rgba(0, 0, 0, 0.55) ${FADE + (100 - FADE) * 0.45}%, transparent 100%)`;

export default function LandingPage() {
  const nav = getNavTree();
  const slugs = orderPaths(nav.map((p) => p.slug));
  const worlds: ChipWorld[] = slugs.flatMap((slug) => {
    const meta = getWorldMeta(slug, nav.find((p) => p.slug === slug)?.label);
    const island = ISLANDS[slug];
    if (!island) return [];
    return [
      {
        slug,
        city: meta.city,
        label: meta.label,
        accent: meta.accent,
        left: (island.chip[0] / SW) * 100,
        top: (island.chip[1] / SH) * 100,
        route: [
          island.bridge[0],
          ...bezier(...island.bridge),
          // The path's end, unless it is the bridge's end (a repeated point would stall the drive).
          ...(island.path.join() === island.bridge[3].join() ? [] : [island.path]),
        ],
        icon: getCheckpoints(slug).checkpoints[0]?.icon ?? `/pixel/icons/${meta.citySlug}/tbc.svg`,
      },
    ];
  });
  const offMap = slugs.filter((s) => !ISLANDS[s]).map((s) => getWorldMeta(s, nav.find((p) => p.slug === s)?.label));

  const { home } = getSiteText();

  return (
    <main id="main" className="landing">
      <div className="landing-stage">
        <Link href="/garage" className="kart-corner" aria-label={home.buttons.build_kart} title={home.buttons.build_kart}>
          <CroppedImg src={pixelUrl("tyre_icon.svg")} art={TYRE_ART} alt="" />
        </Link>
        <h1 className="landing-h1">
          <CroppedImg src={pixelUrl("E2_LandingPageTitle.svg")} art={TITLE_ART} alt={home.title.join(" ")} priority />
        </h1>
        <div className="scene" id="map" style={{ "--scene-h": SH } as CSSProperties}>
          <div className="scene-screen" style={{ maskImage: fadeMask, WebkitMaskImage: fadeMask }}>
            <img className="scene-layer pixelated" src={pixelUrl("landing-sky.png")} width={SW} height={SH} alt="" />
            <div className="scene-clouds" aria-hidden="true">
              <div
                className="scene-clouds-strip pixelated"
                style={{ backgroundImage: `url("${pixelUrl("landing-clouds.png")}")` }}
              />
            </div>
            {/* The scene is one image; its text description covers all four islands. */}
            <img
              className="scene-layer pixelated"
              src={pixelUrl("landing-scene.png")}
              width={SW}
              height={SH}
              alt={home.map_alt}
              fetchPriority="high"
            />
            <div className="scanlines" aria-hidden="true" />
          </div>
          <WorldChips worlds={worlds} kart={scene.kart} size={scene.size} />
        </div>
        <MobileChips worlds={worlds} />
      </div>

      {/* Paths without a spot on the map (a new path folder) still get a link. */}
      {offMap.length > 0 && (
        <ul className="more-worlds wrap">
          {offMap.map((m) => (
            <li key={m.slug}>
              <Link href={`/${m.slug}`}>{m.label}</Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
