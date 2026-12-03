import Link from "next/link";
import { getSiteText } from "@/lib/siteText";

export function SiteFooter() {
  const { footer } = getSiteText().shared;
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <p>{footer.text}</p>
        <p>
          <Link href="/about">{footer.about_link}</Link>
        </p>
      </div>
    </footer>
  );
}
