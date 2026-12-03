"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { SiteText } from "@/lib/siteText";

const Ctx = createContext<SiteText | null>(null);

/** Hands the site text (loaded on the server from content/_site) to client components. */
export function SiteTextProvider({ text, children }: { text: SiteText; children: ReactNode }) {
  return <Ctx.Provider value={text}>{children}</Ctx.Provider>;
}

export function useSiteText(): SiteText {
  const text = useContext(Ctx);
  if (!text) throw new Error("useSiteText() needs <SiteTextProvider> (it's in app/layout.tsx)");
  return text;
}
