import type { Metadata } from "next";
import { KartBuilder } from "@/components/KartBuilder";
import { SiteHeader } from "@/components/SiteHeader";
import { getSiteText } from "@/lib/siteText";

export const metadata: Metadata = { title: getSiteText().shared.garage.title };

export default function GaragePage() {
  const { garage } = getSiteText().shared;
  return (
    <>
      <SiteHeader />
      <main id="main" className="wrap garage-page">
        <header className="page-head">
          <h1 className="page-title">{garage.title}</h1>
          <p className="measure">{garage.lead}</p>
        </header>
        <KartBuilder />
      </main>
    </>
  );
}
