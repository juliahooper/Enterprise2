import Link from "next/link";
import { getReadingOrder } from "@/lib/content";
import type { TocItem } from "@/lib/markdown";
import type { TeamMember } from "@/lib/team";
import { WRITER_MODE } from "@/lib/flags";

export function Breadcrumb({ items }: { items: Array<{ href?: string; label: string }> }) {
  return (
    <nav aria-label="Breadcrumb" className="breadcrumb">
      <ol>
        {items.map((item, i) => (
          <li key={i}>
            {item.href ? <Link href={item.href}>{item.label}</Link> : <span aria-current="page">{item.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Claude-style @name tag showing who wrote the section. */
export function AuthorTag({ author, raw }: { author?: TeamMember; raw?: string }) {
  const name = author?.name ?? raw?.replace(/\(.*?\)/g, "").trim();
  if (!name || /^your name$/i.test(name)) return null;
  return (
    <span className="author-tag" title="Section author">
      @{name}
    </span>
  );
}

/** Section status, only shown to the team in the writer build. */
export function StatusLabel({ status }: { status?: string }) {
  if (!WRITER_MODE) return null;
  return <span className="status-label writer-only">{status ?? "draft"}</span>;
}

export function PageToc({ toc }: { toc: TocItem[] }) {
  if (toc.length < 2) return null;
  return (
    <nav className="page-toc" aria-label="On this page">
      <p className="page-toc-title">On this page</p>
      <ul>
        {toc.map((item) => (
          <li key={item.id} className={item.depth === 3 ? "toc-sub" : undefined}>
            <a href={`#${item.id}`}>{item.text}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function PrevNext({ href }: { href: string }) {
  const order = getReadingOrder();
  const i = order.findIndex((p) => p.href === href);
  const prev = i > 0 ? order[i - 1] : undefined;
  const next = i >= 0 && i < order.length - 1 ? order[i + 1] : undefined;
  return (
    <nav className="prev-next" aria-label="Previous and next page">
      {prev ? (
        <Link href={prev.href} rel="prev">
          <span className="prev-next-label">Previous</span>
          {prev.title}
        </Link>
      ) : (
        <span />
      )}
      {next ? (
        <Link href={next.href} rel="next" className="next">
          <span className="prev-next-label">Next</span>
          {next.title}
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

/** Writer build only: where the review threads panel mounts (replaces the TOC in writer mode). */
export function ReviewPanelSlot() {
  if (!WRITER_MODE) return null;
  return <div id="review-panel" />;
}

/** Writer build only: flag an author name that isn't on the roster. */
export function UnknownAuthorNote({ author, raw }: { author?: TeamMember; raw?: string }) {
  if (!WRITER_MODE || author || !raw || /^your name/i.test(raw.trim())) return null;
  return (
    <span className="writer-only status-label" title="Fix the author field in the frontmatter">
      author &quot;{raw}&quot; isn&apos;t on the roster
    </span>
  );
}

/** Writer build only: links to writer docs that sit beside this section. */
export function WriterDocLinks({ base, docs }: { base: string; docs: string[] }) {
  if (!WRITER_MODE || docs.length === 0) return null;
  return (
    <aside className="writer-note writer-docs">
      Writer docs for this section:{" "}
      {docs.map((d, i) => (
        <span key={d}>
          {i > 0 && ", "}
          <Link href={`${base}/docs/${d}`}>{d}</Link>
        </span>
      ))}
    </aside>
  );
}

export function EmptySection() {
  return <p className="empty-section">This section is still being written.</p>;
}
