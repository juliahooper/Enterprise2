import Link from "next/link";
import { COPY, SITE_NAME } from "@/lib/copy";
import { HudCoins } from "./HudCoins";

export function SiteHeader({ back }: { back?: { href: string; label: string } }) {
  const backLink = back ?? { href: "/", label: COPY.worldMap };
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" className="site-title">
          {SITE_NAME}
        </Link>
        <nav className="site-nav" aria-label="Site">
          <Link href={backLink.href}>
            <span aria-hidden="true">◀ </span>
            {backLink.label}
          </Link>
          <Link href="/garage">{COPY.buildYourKart}</Link>
          <HudCoins />
        </nav>
      </div>
    </header>
  );
}
