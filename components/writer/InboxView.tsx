"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { LABEL_NAMES, type Thread } from "@/lib/review/types";
import { SuggestionDiff, nameOf, timeAgo } from "./ThreadCard";
import { api, useWriterState } from "./writerState";

interface InboxData {
  onMySections: Thread[];
  awaitingDecision: Thread[];
  repliesToMe: Thread[];
  mySuggestions: Thread[];
  titles: Record<string, string>;
}

const STATUS: Record<Thread["status"], string> = {
  open: "Waiting for a decision",
  resolved: "Resolved",
  accepted: "Accepted",
  rejected: "Rejected",
  conflict: "Couldn't apply (text changed)",
};

function Item({ t, titles, showStatus }: { t: Thread; titles: Record<string, string>; showStatus?: boolean }) {
  const last = t.replies[t.replies.length - 1];
  return (
    <li className={`inbox-item label-border-${t.label}`}>
      <p className="thread-head">
        <span className={`label-chip label-${t.label}`}>{LABEL_NAMES[t.label]}</span>
        <Link href={`${t.page}#thread-${t.id}`}>{titles[t.page] ?? t.page}</Link>
        <span className="thread-time">{timeAgo(t.updatedAt)}</span>
      </p>
      <p>
        <strong>@{nameOf(t.authorId)}</strong>
        {t.body ? `: ${t.body}` : ""}
      </p>
      {t.label === "suggestion" ? (
        <SuggestionDiff thread={t} />
      ) : (
        <blockquote className="thread-quote">{t.quote.exact.slice(0, 160)}</blockquote>
      )}
      {last && (
        <p className="inbox-last">
          Latest reply from <strong>@{nameOf(last.authorId)}</strong>: {last.body}
        </p>
      )}
      {showStatus && (
        <p className="thread-note">
          {STATUS[t.status]}
          {t.prUrl && (
            <>
              {" "}
              ·{" "}
              <a href={t.prUrl} target="_blank" rel="noreferrer">
                pull request
              </a>
            </>
          )}
        </p>
      )}
    </li>
  );
}

function Section({ title, empty, items, titles, showStatus }: { title: string; empty: string; items: Thread[]; titles: Record<string, string>; showStatus?: boolean }) {
  return (
    <section className="inbox-section">
      <h2>
        {title} ({items.length})
      </h2>
      {items.length === 0 ? (
        <p className="review-empty">{empty}</p>
      ) : (
        <ol className="inbox-list">
          {items.map((t) => (
            <Item key={t.id} t={t} titles={titles} showStatus={showStatus} />
          ))}
        </ol>
      )}
    </section>
  );
}

export default function InboxView() {
  const { mode, userId } = useWriterState();
  const [data, setData] = useState<InboxData>();
  const [error, setError] = useState<string>();

  const load = useCallback(async () => {
    try {
      setData(await api<InboxData>("/api/inbox"));
      setError(undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    if (!userId) return;
    void load();
    const timer = setInterval(() => void load(), 30_000);
    return () => clearInterval(timer);
  }, [userId, load]);

  if (mode !== "writer" || !userId) {
    return <p>Switch to Writer mode and pick your name (top right) to see your inbox.</p>;
  }
  if (error) return <p className="review-error">Couldn&apos;t load your inbox: {error}</p>;
  if (!data) return <p>Loading…</p>;

  return (
    <>
      <Section
        title="Waiting for your decision"
        empty="No suggestions need your decision."
        items={data.awaitingDecision}
        titles={data.titles}
      />
      <Section title="On your sections" empty="Nothing open on your sections." items={data.onMySections} titles={data.titles} />
      <Section title="Replies to you" empty="No new replies." items={data.repliesToMe} titles={data.titles} />
      <Section title="Your suggestions" empty="You haven't suggested any edits yet." items={data.mySuggestions} titles={data.titles} showStatus />
    </>
  );
}
