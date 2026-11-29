import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Sidebar } from "@/components/Sidebar";
import { WriterControls } from "@/components/writer/WriterShell";
import { getNavTree } from "@/lib/content";
import { WRITER_MODE } from "@/lib/flags";
import "katex/dist/katex.min.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Enterprise2",
  description: "Choosing and preparing for a path after ISE",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const nav = getNavTree();

  return (
    // Browser extensions (e.g. SwiftRead, Grammarly) add attributes to <html>/<body> before
    // React hydrates. This only ignores attribute differences on these two elements.
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <header className="site-header">
          <Link href="/" className="site-title">
            Enterprise2: What comes after ISE?
          </Link>
          {/* Server side: client exports are never null here, so gate on the flag itself. */}
          {WRITER_MODE && WriterControls && <WriterControls />}
        </header>
        <div className="site-body">
          <Sidebar nav={nav} />
          <main id="main">{children}</main>
        </div>
      </body>
    </html>
  );
}
