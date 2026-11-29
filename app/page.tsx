import Link from "next/link";
import { PrevNext } from "@/components/PageParts";
import { getNavTree } from "@/lib/content";

export default function HomePage() {
  const nav = getNavTree();

  return (
    <div className="page">
      <article className="page-main">
        <h1>What comes after ISE?</h1>
        <p>
          Pick a path below to read what it&apos;s actually like, hear from people who&apos;ve
          done it, and work through what it would take to prepare.
        </p>
        {nav.map((p) => (
          <section key={p.slug} className="path-summary">
            <h2>
              <Link href={`/${p.slug}`}>{p.label}</Link>
            </h2>
            <ol>
              {p.topics.map((t) => (
                <li key={t.slug}>
                  <Link href={`/${p.slug}/${t.slug}`} className={t.isPlaceholder ? "placeholder" : undefined}>
                    {t.title}
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        ))}
        <PrevNext href="/" />
      </article>
    </div>
  );
}
