import type { Metadata } from "next";
import { KartBuilder } from "@/components/KartBuilder";
import { SiteHeader } from "@/components/SiteHeader";
import { COPY } from "@/lib/copy";

export const metadata: Metadata = { title: COPY.buildYourKart };

export default function GaragePage() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="wrap garage-page">
        <header className="page-head">
          <h1 className="page-title">{COPY.buildYourKart}</h1>
          <p className="measure">{COPY.garageLead}</p>
        </header>
        <KartBuilder />
      </main>
    </>
  );
}
