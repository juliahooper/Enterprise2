import type { Metadata, Viewport } from "next";
import { Bruno_Ace, Lexend, Press_Start_2P } from "next/font/google";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteTextProvider } from "@/components/SiteText";
import { getSiteText } from "@/lib/siteText";
import "katex/dist/katex.min.css";
import "./globals.css";

const pixel = Press_Start_2P({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-pixel" });
const lexend = Lexend({ weight: ["400", "600"], subsets: ["latin"], display: "swap", variable: "--font-body" });
/** Page titles: the closest web font to the lettering in the landing title art. */
const display = Bruno_Ace({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-display" });

const { shared } = getSiteText();

export const metadata: Metadata = {
  title: { default: shared.site_name, template: `%s · ${shared.site_name}` },
  description: shared.description,
};

export const viewport: Viewport = {
  themeColor: "#0B0820",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // Browser extensions (e.g. SwiftRead, Grammarly) add attributes to <html>/<body> before
    // React hydrates. This only ignores attribute differences on these two elements.
    <html lang="en-IE" className={`${pixel.variable} ${lexend.variable} ${display.variable}`} suppressHydrationWarning>
      <body suppressHydrationWarning>
        <SiteTextProvider text={getSiteText()}>
          <a className="skip-link" href="#main">
            {shared.skip_link}
          </a>
          {children}
          <SiteFooter />
        </SiteTextProvider>
      </body>
    </html>
  );
}
