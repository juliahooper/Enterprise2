import type { Metadata } from "next";
import { KartBuilder } from "@/components/KartBuilder";
import { SiteHeader } from "@/components/SiteHeader";
import { getSiteText } from "@/lib/siteText";

export const metadata: Metadata = { title: getSiteText().shared.garage.title };

export default function GaragePage() {
  const { garage } = getSiteText().shared;
  return (
    <>
      <SiteHeader backOnly />
      <main id="main" className="garage-page">
        <KartBuilder head={<h1 className="garage-title">{garage.title}</h1>} />
      </main>
    </>
  );
}
