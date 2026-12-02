import Link from "next/link";
import { HudCoins } from "@/components/HudCoins";
import { KartSprite } from "@/components/KartSprite";
import { PickRoadButton } from "@/components/PickRoadButton";
import { WhichWorld } from "@/components/WhichWorld";
import { MobileChips, WorldChips, type ChipWorld } from "@/components/WorldChips";
import { getNavTree } from "@/lib/content";
import { COPY, SITE_NAME } from "@/lib/copy";
import { getCheckpoints, getWorldMeta, orderPaths } from "@/lib/world";

type Pt = [number, number];

/** Samples a cubic Bézier into points (for the kart's drive along a bridge). */
function bezier(p0: Pt, p1: Pt, p2: Pt, p3: Pt, steps = 6): Pt[] {
  return Array.from({ length: steps }, (_, k) => {
    const t = (k + 1) / steps;
    const u = 1 - t;
    const f = (i: 0 | 1) => u ** 3 * p0[i] + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t ** 3 * p3[i];
    return [Math.round(f(0)), Math.round(f(1))];
  });
}

/** Chip anchors and bridges, in the landing scene's 1280×940 units. */
const SCENE: Record<string, { left: number; top: number; bridge: [Pt, Pt, Pt, Pt] }> = {
  founder: { left: 16.4, top: 33, bridge: [[620, 780], [560, 680], [380, 640], [250, 502]] },
  startup: { left: 36.7, top: 30.5, bridge: [[640, 770], [630, 640], [520, 520], [490, 420]] },
  mnc: { left: 63.3, top: 29, bridge: [[660, 770], [680, 640], [780, 520], [800, 430]] },
  "not-for-profit": { left: 84, top: 27.5, bridge: [[680, 780], [760, 680], [940, 640], [1060, 496]] },
};

export default function LandingPage() {
  const nav = getNavTree();
  const slugs = orderPaths(nav.map((p) => p.slug));
  const worlds: ChipWorld[] = slugs.flatMap((slug) => {
    const meta = getWorldMeta(slug, nav.find((p) => p.slug === slug)?.label);
    const scene = SCENE[slug];
    if (!scene) return [];
    const fork: Pt = [650, 790];
    return [
      {
        slug,
        city: meta.city,
        label: meta.label,
        accent: meta.accent,
        left: scene.left,
        top: scene.top,
        route: [fork, ...bezier(...scene.bridge)],
        icon: getCheckpoints(slug).checkpoints[0]?.icon ?? `/pixel/icons/${meta.citySlug}/tbc.svg`,
      },
    ];
  });
  // Worlds without a spot on the map (a new path folder) still get a link below.
  const offMap = slugs.filter((s) => !SCENE[s]).map((s) => getWorldMeta(s, nav.find((p) => p.slug === s)?.label));

  return (
    <main id="main" className="landing">
      <div className="landing-stage">
        <nav className="landing-nav" aria-label="Site">
          <Link href="/" className="landing-title" aria-current="page">
            {SITE_NAME}
          </Link>
          <div className="landing-links">
            <Link href="/garage" className="is-gold">
              {COPY.buildYourKart}
            </Link>
            <a href="#which">{COPY.whichWorld}</a>
            <Link href="/about">{COPY.sources}</Link>
            <HudCoins />
          </div>
        </nav>
        <h1 className="landing-h1">{COPY.landingH1}</h1>
        <div className="crt" id="map">
          {/* The scene is one image; its text description covers all four islands. */}
          <img
            className="crt-scene pixelated"
            src="/pixel/landing-scene.svg"
            width={1280}
            height={940}
            alt={COPY.landingSceneAlt}
            fetchPriority="high"
          />
          <div className="scanlines" aria-hidden="true" />
          <div className="crt-vignette" aria-hidden="true" />
          <WorldChips worlds={worlds} />
        </div>
        <MobileChips worlds={worlds} />
      </div>

      <section className="landing-strip" aria-label="How it works">
        <p>{COPY.landingStrip}</p>
        <div className="landing-buttons">
          <PickRoadButton />
          <Link href="/garage" className="pbtn pbtn-secondary">
            <KartSprite view="side" scale={1} decorative className="pbtn-kart-icon" />
            {COPY.buildYourKart}
          </Link>
          <a href="#which" className="pbtn pbtn-gold">
            {COPY.whichWorld}
          </a>
        </div>
      </section>

      <section id="which" className="wrap world-section which" aria-labelledby="which-h">
        <h2 id="which-h" className="section-title">
          {COPY.whichWorld}
        </h2>
        <p className="measure">{COPY.whichWorldBody}</p>
        <WhichWorld worlds={worlds.map(({ slug, city, label, accent }) => ({ slug, city, label, accent }))} />
        {offMap.length > 0 && (
          <ul className="more-worlds">
            {offMap.map((m) => (
              <li key={m.slug}>
                <Link href={`/${m.slug}`}>{m.label}</Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
