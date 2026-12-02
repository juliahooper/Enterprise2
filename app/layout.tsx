import type { Metadata, Viewport } from "next";
import { Lexend, Press_Start_2P } from "next/font/google";
import type { ReactNode } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { SITE_NAME } from "@/lib/copy";
import "katex/dist/katex.min.css";
import "./globals.css";

const pixel = Press_Start_2P({ weight: "400", subsets: ["latin"], display: "swap", variable: "--font-pixel" });
const lexend = Lexend({ weight: ["400", "600"], subsets: ["latin"], display: "swap", variable: "--font-body" });

export const metadata: Metadata = {
  title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
  description:
    "Four careers after ISE, four worlds to race: founder, startup, multinational, and not-for-profit and research.",
};

export const viewport: Viewport = {
  themeColor: "#0B0820",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // Browser extensions (e.g. SwiftRead, Grammarly) add attributes to <html>/<body> before
    // React hydrates. This only ignores attribute differences on these two elements.
    <html lang="en-IE" className={`${pixel.variable} ${lexend.variable}`} suppressHydrationWarning>
      <body suppressHydrationWarning>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}
