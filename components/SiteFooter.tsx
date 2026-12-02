import Link from "next/link";
import { COPY } from "@/lib/copy";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <p>{COPY.footer}</p>
        <p>
          <Link href="/about">{COPY.aboutLink}</Link>
        </p>
      </div>
    </footer>
  );
}
