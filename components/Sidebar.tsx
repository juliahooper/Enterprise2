"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { NavPath } from "@/lib/content";

/** Left-hand tree of every path and topic. Collapses behind a "Menu" button on narrow screens. */
export function Sidebar({ nav }: { nav: NavPath[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const current = (href: string) => (pathname === href ? "page" : undefined);

  useEffect(() => setOpen(false), [pathname]);

  return (
    <nav className="sidebar" aria-label="All paths and topics">
      <button
        type="button"
        className="sidebar-toggle"
        aria-expanded={open}
        aria-controls="sidebar-list"
        onClick={() => setOpen((o) => !o)}
      >
        Menu
      </button>
      <div id="sidebar-list" className="sidebar-list" data-open={open}>
        <ul>
          <li>
            <Link href="/" aria-current={current("/")}>
              Home
            </Link>
          </li>
          {nav.map((p) => (
            <li key={p.slug}>
              <Link href={`/${p.slug}`} aria-current={current(`/${p.slug}`)} className="sidebar-path">
                {p.label}
              </Link>
              <ol>
                {p.topics.map((t) => {
                  const href = `/${p.slug}/${t.slug}`;
                  return (
                    <li key={t.slug}>
                      <Link
                        href={href}
                        aria-current={current(href)}
                        className={t.isPlaceholder ? "placeholder" : undefined}
                      >
                        {t.title}
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
