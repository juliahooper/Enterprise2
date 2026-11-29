"use client";

import { useState } from "react";
import { LABEL_NAMES, type Thread } from "@/lib/review/types";
import { getMember } from "@/lib/team";
import { api } from "./writerState";

export function nameOf(id: string | undefined): string {
  return (id && getMember(id)?.name) || id || "Someone";
}

export function timeAgo(iso: string): string {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d < 14 ? `${d} d ago` : new Date(iso).toLocaleDateString();
}

function truncate(text: string, n: number) {
  return text.length > n ? `${text.slice(0, n).trimEnd()}…` : text;
}

export function SuggestionDiff({ thread }: { thread: Thread }) {
  if (!thread.ops) return null;
  return (
    <div className="sugg-diff">
      {thread.ops.map((op, i) => (
        <p key={i}>
          {op.original && <del className="sugg-del">{op.original}</del>}
          {op.original && op.replacement && " "}
          {op.replacement && <ins className="sugg-ins">{op.replacement}</ins>}
        </p>
      ))}
    </div>
  );
}

interface Props {
  thread: Thread;
  userId: string;
  canDecide: boolean;
  detached: boolean;
  outdated: boolean;
  active: boolean;
  onActivate: () => void;
  onChanged: () => Promise<void>;
}

export function ThreadCard({ thread: t, userId, canDecide, detached, outdated, active, onActivate, onChanged }: Props) {
  const [reply, setReply] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setMessage(undefined);
    try {
      await fn();
      await onChanged();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : String(err));
      await onChanged();
    } finally {
      setBusy(false);
    }
  };

  const patch = (action: string) =>
    run(() => api(`/api/review/${t.id}`, { method: "PATCH", body: JSON.stringify({ action }) }));

  const sendReply = () =>
    run(async () => {
      await api(`/api/review/${t.id}/replies`, { method: "POST", body: JSON.stringify({ body: reply.trim() }) });
      setReply("");
    });

  const remove = () => {
    if (confirm("Delete this thread and its replies?")) {
      void run(() => api(`/api/review/${t.id}`, { method: "DELETE" }));
    }
  };

  const isSuggestion = t.label === "suggestion";
  const undecided = t.status === "open" || t.status === "conflict";

  return (
    <li
      id={`thread-${t.id}`}
      className={`thread label-border-${t.label}${active ? " is-active" : ""}${undecided ? "" : " is-closed"}`}
      onClick={onActivate}
    >
      <p className="thread-head">
        <span className={`label-chip label-${t.label}`}>{LABEL_NAMES[t.label]}</span>
        <strong>@{nameOf(t.authorId)}</strong>
        <span className="thread-time">{timeAgo(t.createdAt)}</span>
      </p>

      {!isSuggestion && <blockquote className="thread-quote">{truncate(t.quote.exact, 140)}</blockquote>}
      {isSuggestion && <SuggestionDiff thread={t} />}
      {t.body && <p className="thread-body">{t.body}</p>}

      {detached && <p className="thread-note">The text this was attached to has changed or been removed.</p>}
      {!detached && outdated && undecided && isSuggestion && (
        <p className="thread-note">Made on an earlier version of this page, so it isn&apos;t drawn in the text.</p>
      )}
      {t.status === "resolved" && <p className="thread-note">Resolved</p>}
      {t.status === "accepted" && (
        <p className="thread-note">
          Accepted by @{nameOf(t.decidedBy)}.{" "}
          {t.prUrl ? (
            <a href={t.prUrl} target="_blank" rel="noreferrer">
              View pull request
            </a>
          ) : (
            "Applied to the local file: reload to see it."
          )}
        </p>
      )}
      {t.status === "rejected" && <p className="thread-note">Rejected by @{nameOf(t.decidedBy)}</p>}
      {t.status === "conflict" && (
        <p className="thread-note">Couldn&apos;t apply: the text has changed since this was suggested.</p>
      )}

      {t.replies.length > 0 && (
        <ol className="replies">
          {t.replies.map((r) => (
            <li key={r.id}>
              <strong>@{nameOf(r.authorId)}</strong> <span className="thread-time">{timeAgo(r.createdAt)}</span>
              <p>{r.body}</p>
            </li>
          ))}
        </ol>
      )}

      {message && <p className="review-error">{message}</p>}

      <div className="thread-reply">
        <label className="sr-only" htmlFor={`reply-${t.id}`}>
          Reply
        </label>
        <textarea
          id={`reply-${t.id}`}
          rows={2}
          placeholder="Reply"
          value={reply}
          onChange={(e) => setReply(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && reply.trim()) void sendReply();
          }}
        />
      </div>
      <div className="review-actions">
        {reply.trim() && (
          <button type="button" disabled={busy} onClick={() => void sendReply()}>
            Reply
          </button>
        )}
        {isSuggestion && undecided && canDecide && (
          <>
            <button type="button" disabled={busy} onClick={() => void patch("accept")}>
              Accept
            </button>
            <button type="button" disabled={busy} onClick={() => void patch("reject")}>
              Reject
            </button>
          </>
        )}
        {!isSuggestion && t.status === "open" && (
          <button type="button" disabled={busy} onClick={() => void patch("resolve")}>
            Resolve
          </button>
        )}
        {(t.status === "resolved" || (isSuggestion && t.status === "conflict")) && (
          <button type="button" disabled={busy} onClick={() => void patch(t.status === "resolved" ? "reopen" : "resolve")}>
            {t.status === "resolved" ? "Reopen" : "Dismiss"}
          </button>
        )}
        {t.authorId === userId && t.status !== "accepted" && (
          <button type="button" disabled={busy} onClick={remove}>
            Delete
          </button>
        )}
      </div>
    </li>
  );
}
