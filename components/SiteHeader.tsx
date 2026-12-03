import Link from "next/link";
import { getSiteText } from "@/lib/siteText";
import { HudCoins } from "./HudCoins";

export function SiteHeader({ back }: { back?: { href: string; label: string } }) {
  const { shared } = getSiteText();
  const backLink = back ?? { href: "/", label: shared.header.home };
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" className="site-title">
          {shared.site_name}
        </Link>
        <nav className="site-nav" aria-label="Site">
          <Link href={backLink.href}>
            <span aria-hidden="true">◀ </span>
            {backLink.label}
          </Link>
          <Link href="/garage">{shared.header.build_kart}</Link>
          <HudCoins />
        </nav>
      </div>
    </header>
  );
}
