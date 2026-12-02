import type { TeamMember } from "@/lib/team";

/** The section author's name, from frontmatter (hidden while it is still the template's "Your name"). */
export function AuthorTag({ author, raw }: { author?: TeamMember; raw?: string }) {
  const name = author?.name ?? raw?.replace(/\(.*?\)/g, "").trim();
  if (!name || /^your name$/i.test(name)) return null;
  return (
    <span className="author-tag" title="Section author">
      {name}
    </span>
  );
}

export function EmptySection() {
  return <p className="empty-section">This section is still being written.</p>;
}
