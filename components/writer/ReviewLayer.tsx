"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { diffToOps, findQuote, makeQuote, type CharMap } from "@/lib/review/anchor";
import { LABEL_NAMES, type EditOp, type Label, type TextQuote, type Thread } from "@/lib/review/types";
import { canAccept } from "@/lib/team";
import {
  blockCharMap,
  blockText,
  clearDecorations,
  drawOp,
  pageText,
  selectionOffsets,
  wrapOffsets,
} from "./dom";
import { ThreadCard } from "./ThreadCard";
import { api, useWriterState } from "./writerState";

export interface ReviewTarget {
  page: string;
  file: string;
  sha: string;
  path: string;
  authorId?: string;
}

interface Props extends ReviewTarget {
  root: HTMLElement;
}

const EDITABLE = ["p", "li", "h2", "h3", "h4", "h5", "h6", "td", "th"].map((t) => `${t}[data-bs]`).join(", ");
const POLL_MS = 30_000;
const CONTEXT = 32;

interface Draft {
  quote: TextQuote;
  top: number;
  left: number;
  label?: Exclude<Label, "suggestion">;
  body: string;
}

interface Editing {
  block: HTMLElement;
  oldText: string;
  map: CharMap;
  saved: string;
  note: string;
  error?: string;
}

interface SourceEdit {
  block: HTMLElement;
  start: number;
  end: number;
  original: string;
  text: string;
  raw: string;
  quote: TextQuote;
  note: string;
}

function isVisible(t: Thread, showResolved: boolean) {
  return showResolved || t.status === "open" || t.status === "conflict";
}

const supportsPlaintextOnly = (() => {
  if (typeof document === "undefined") return false;
  const probe = document.createElement("div");
  probe.contentEditable = "plaintext-only";
  return probe.contentEditable === "plaintext-only";
})();

export default function ReviewLayer(props: Props) {
  const { mode, userId } = useWriterState();
  if (mode !== "writer" || !userId) return null;
  return <Review {...props} userId={userId} />;
}

function Review({ root, page, file, sha, path, authorId, userId }: Props & { userId: string }) {
  const [threads, setThreads] = useState<Thread[]>([]);
  const [loadError, setLoadError] = useState<string>();
  const [active, setActive] = useState<string | null>(null);
  const [showResolved, setShowResolved] = useState(false);
  const [positions, setPositions] = useState<Record<string, number | null>>({});
  const [draft, setDraft] = useState<Draft | null>(null);
  const [hover, setHover] = useState<HTMLElement | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [source, setSource] = useState<SourceEdit | null>(null);
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState<HTMLElement | null>(null);
  const sourceDialog = useRef<HTMLDialogElement>(null);

  const canDecide = canAccept(userId, { path, authorId });

  useEffect(() => setPanel(document.getElementById("review-panel")), []);

  const refresh = useCallback(async () => {
    try {
      setThreads(await api<Thread[]>(`/api/review?page=${encodeURIComponent(page)}`));
      setLoadError(undefined);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : String(err));
    }
  }, [page]);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  // Remove all marks when writer mode turns off or the page changes.
  useEffect(() => () => clearDecorations(root), [root]);

  /* ---------- Draw suggestions and highlights over the article ---------- */

  useLayoutEffect(() => {
    if (editing) return;
    clearDecorations(root);
    const visible = threads.filter((t) => isVisible(t, showResolved));

    for (const t of visible) {
      if (t.label !== "suggestion" || !t.ops || t.contentSha !== sha) continue;
      if (t.status !== "open" && t.status !== "conflict") continue;
      for (const op of t.ops) drawOp(root, op, t.id);
    }

    const { text } = pageText(root);
    const found: Record<string, number | null> = {};
    const marks: Array<{ t: Thread; at: [number, number] }> = [];
    for (const t of visible) {
      const at = findQuote(text, t.quote);
      found[t.id] = at ? at[0] : null;
      if (at && t.label !== "suggestion") marks.push({ t, at });
    }
    // Wrap later ranges first so earlier offsets stay valid.
    marks.sort((a, b) => b.at[0] - a.at[0]);
    for (const { t, at } of marks) {
      wrapOffsets(root, at[0], at[1], () => {
        const mark = document.createElement("mark");
        mark.className = `hl hl-${t.label}${t.status === "resolved" ? " hl-resolved" : ""}`;
        mark.dataset.thread = t.id;
        mark.title = `${LABEL_NAMES[t.label]}: click to open`;
        return mark;
      });
    }
    root.querySelectorAll<HTMLElement>("[data-thread]").forEach((el) => {
      el.classList.toggle("is-active", el.dataset.thread === active);
    });
    setPositions(found);
  }, [root, threads, showResolved, active, sha, editing]);

  /* ---------- Clicking a mark opens its thread ---------- */

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element).closest<HTMLElement>("[data-thread]");
      if (!el || !root.contains(el) || editing) return;
      setActive(el.dataset.thread ?? null);
      document.getElementById(`thread-${el.dataset.thread}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    };
    root.addEventListener("click", onClick);
    return () => root.removeEventListener("click", onClick);
  }, [root, editing]);

  /* ---------- Selecting text offers Comment / Question / Praise ---------- */

  useEffect(() => {
    const onSelect = (e: Event) => {
      if (editing || (e.target as Element | null)?.closest?.(".review-ui")) return;
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
        setDraft((d) => (d?.label ? d : null));
        return;
      }
      const range = sel.getRangeAt(0);
      const offsets = selectionOffsets(root, range);
      if (!offsets) return;
      const rect = range.getBoundingClientRect();
      const { text } = pageText(root);
      setDraft({
        quote: makeQuote(text, offsets[0], offsets[1]),
        top: rect.bottom + window.scrollY + 6,
        left: Math.max(8, rect.left + window.scrollX),
        body: "",
      });
    };
    document.addEventListener("mouseup", onSelect);
    document.addEventListener("keyup", onSelect);
    return () => {
      document.removeEventListener("mouseup", onSelect);
      document.removeEventListener("keyup", onSelect);
    };
  }, [root, editing]);

  /* ---------- Hovering a paragraph offers Suggest edit ---------- */

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (editing) return;
      const block = (e.target as Element).closest<HTMLElement>(EDITABLE);
      if (block && root.contains(block) && !block.closest(".interactive-slot")) setHover(block);
    };
    root.addEventListener("mousemove", onMove);
    return () => root.removeEventListener("mousemove", onMove);
  }, [root, editing]);

  const post = async (body: object) => {
    setBusy(true);
    try {
      const created = await api<Thread>("/api/review", { method: "POST", body: JSON.stringify({ page, file, contentSha: sha, ...body }) });
      await refresh();
      setActive(created.id);
      return true;
    } catch (err) {
      alert(err instanceof Error ? err.message : String(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const saveComment = async () => {
    if (!draft?.label) return;
    if (await post({ label: draft.label, quote: draft.quote, body: draft.body.trim() })) {
      window.getSelection()?.removeAllRanges();
      setDraft(null);
    }
  };

  /* ---------- Inline editing ---------- */

  const startEdit = (block: HTMLElement) => {
    setDraft(null);
    clearDecorations(root);
    const { text, map } = blockCharMap(block);
    const saved = block.innerHTML;
    block.contentEditable = supportsPlaintextOnly ? "plaintext-only" : "true";
    block.classList.add("is-editing");
    block.focus();
    setEditing({ block, oldText: text, map, saved, note: "" });
  };

  const stopEdit = useCallback(() => {
    setEditing((e) => {
      if (e) {
        e.block.removeAttribute("contenteditable");
        e.block.classList.remove("is-editing");
        e.block.innerHTML = e.saved;
      }
      return null;
    });
  }, []);

  useEffect(() => {
    if (!editing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && !e.shiftKey) e.preventDefault(); // one block at a time
      if (e.key === "Escape") stopEdit();
    };
    const block = editing.block;
    block.addEventListener("keydown", onKey);
    return () => block.removeEventListener("keydown", onKey);
  }, [editing, stopEdit]);

  const saveEdit = async () => {
    if (!editing) return;
    const result = diffToOps(editing.oldText, blockText(editing.block), editing.map);
    if (!result.ok) {
      setEditing({ ...editing, error: result.reason });
      return;
    }
    const quote: TextQuote = { exact: editing.oldText.slice(0, 2000), prefix: "", suffix: "" };
    if (await post({ label: "suggestion", quote, body: editing.note.trim(), ops: result.ops })) stopEdit();
  };

  /* ---------- Edit source (markdown) for a whole block ---------- */

  const openSource = async (block: HTMLElement) => {
    const quoteText = editing ? editing.oldText : blockText(block);
    if (editing) stopEdit();
    const start = Number(block.dataset.bs);
    const end = Number(block.dataset.be);
    try {
      const raw = await api<string>(`/api/source?file=${encodeURIComponent(file)}`);
      const original = raw.slice(start, end);
      setSource({ block, start, end, original, text: original, raw, quote: { exact: quoteText.slice(0, 2000), prefix: "", suffix: "" }, note: "" });
      requestAnimationFrame(() => sourceDialog.current?.showModal());
    } catch (err) {
      alert(err instanceof Error ? err.message : String(err));
    }
  };

  const saveSource = async () => {
    if (!source || source.text === source.original) return;
    const op: EditOp = {
      start: source.start,
      end: source.end,
      original: source.original,
      replacement: source.text,
      before: source.raw.slice(Math.max(0, source.start - CONTEXT), source.start),
      after: source.raw.slice(source.end, source.end + CONTEXT),
    };
    if (await post({ label: "suggestion", quote: source.quote, body: source.note.trim(), ops: [op] })) {
      sourceDialog.current?.close();
      setSource(null);
    }
  };

  /* ---------- Panel ---------- */

  const ordered = useMemo(() => {
    const list = threads.filter((t) => isVisible(t, showResolved));
    return list.sort((a, b) => {
      const pa = positions[a.id] ?? Number.MAX_SAFE_INTEGER;
      const pb = positions[b.id] ?? Number.MAX_SAFE_INTEGER;
      return pa !== pb ? pa - pb : a.createdAt.localeCompare(b.createdAt);
    });
  }, [threads, showResolved, positions]);

  const openCount = threads.filter((t) => t.status === "open" || t.status === "conflict").length;
  const resolvedCount = threads.length - openCount;

  const hoverRect = hover?.getBoundingClientRect();
  const editRect = editing?.block.getBoundingClientRect();

  return (
    <>
      {hover && hoverRect && !editing && hover.isConnected &&
        createPortal(
          <div
            className="review-ui block-tools"
            style={
              window.innerWidth > 760
                ? { top: hoverRect.top + window.scrollY, left: hoverRect.left + window.scrollX - 96 }
                : { top: hoverRect.top + window.scrollY - 30, left: hoverRect.left + window.scrollX, flexDirection: "row", width: "auto" }
            }
          >
            <button type="button" onClick={() => startEdit(hover)} title="Edit this text and save it as a suggestion">
              Suggest edit
            </button>
            <button type="button" onClick={() => void openSource(hover)} title="Edit the markdown for this block">
              Source
            </button>
          </div>,
          document.body,
        )}

      {editing && editRect &&
        createPortal(
          <div
            className="review-ui edit-bar"
            style={{ top: editRect.bottom + window.scrollY + 6, left: editRect.left + window.scrollX }}
          >
            <p className="edit-bar-hint">Editing: type straight into the text. Enter is disabled; Esc cancels.</p>
            <label>
              Why? (optional)
              <input value={editing.note} onChange={(e) => setEditing({ ...editing, note: e.target.value })} />
            </label>
            {editing.error && <p className="review-error">{editing.error}</p>}
            <div className="review-actions">
              <button type="button" onClick={() => void saveEdit()} disabled={busy}>
                Save suggestion
              </button>
              <button type="button" onClick={() => void openSource(editing.block)}>
                Edit source instead
              </button>
              <button type="button" onClick={stopEdit}>
                Cancel
              </button>
            </div>
          </div>,
          document.body,
        )}

      {draft &&
        createPortal(
          <div className="review-ui comment-bar" style={{ top: draft.top, left: draft.left }}>
            {!draft.label ? (
              <div className="review-actions">
                {(["comment", "question", "praise"] as const).map((label) => (
                  <button key={label} type="button" className={`label-chip label-${label}`} onClick={() => setDraft({ ...draft, label })}>
                    {LABEL_NAMES[label]}
                  </button>
                ))}
              </div>
            ) : (
              <>
                <span className={`label-chip label-${draft.label}`}>{LABEL_NAMES[draft.label]}</span>
                <textarea
                  autoFocus
                  rows={3}
                  placeholder="Add a note (optional: leave empty for a plain highlight)"
                  value={draft.body}
                  onChange={(e) => setDraft({ ...draft, body: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void saveComment();
                    if (e.key === "Escape") setDraft(null);
                  }}
                />
                <div className="review-actions">
                  <button type="button" onClick={() => void saveComment()} disabled={busy}>
                    Save
                  </button>
                  <button type="button" onClick={() => setDraft(null)}>
                    Cancel
                  </button>
                </div>
              </>
            )}
          </div>,
          document.body,
        )}

      <dialog ref={sourceDialog} className="review-ui source-dialog" onClose={() => setSource(null)}>
        {source && (
          <>
            <h2>Edit source</h2>
            <p>This is the markdown for the block. Your change is saved as a suggestion for the author.</p>
            <textarea rows={12} value={source.text} onChange={(e) => setSource({ ...source, text: e.target.value })} />
            <label>
              Why? (optional)
              <input value={source.note} onChange={(e) => setSource({ ...source, note: e.target.value })} />
            </label>
            <div className="review-actions">
              <button type="button" onClick={() => void saveSource()} disabled={busy || source.text === source.original}>
                Save suggestion
              </button>
              <button type="button" onClick={() => sourceDialog.current?.close()}>
                Cancel
              </button>
            </div>
          </>
        )}
      </dialog>

      {panel &&
        createPortal(
          <section className="review-ui review-panel" aria-label="Review threads">
            <h2>Review</h2>
            <p className="review-summary">
              {openCount} open{resolvedCount > 0 && `, ${resolvedCount} closed`}
            </p>
            <label className="review-toggle">
              <input type="checkbox" checked={showResolved} onChange={(e) => setShowResolved(e.target.checked)} /> Show
              resolved and decided
            </label>
            <p className="review-help">Select text to comment. Hover a paragraph to suggest an edit.</p>
            {loadError && <p className="review-error">Couldn&apos;t load comments: {loadError}</p>}
            {ordered.length === 0 && !loadError && <p className="review-empty">No comments on this page yet.</p>}
            <ol className="thread-list">
              {ordered.map((t) => (
                <ThreadCard
                  key={t.id}
                  thread={t}
                  userId={userId}
                  canDecide={canDecide}
                  detached={positions[t.id] === null}
                  outdated={t.contentSha !== sha}
                  active={active === t.id}
                  onActivate={() => setActive(t.id)}
                  onChanged={refresh}
                />
              ))}
            </ol>
          </section>,
          panel,
        )}
    </>
  );
}
