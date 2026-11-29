/**
 * Review data (comments, highlights, suggestions) lives in the review store,
 * never in git. Content text stays in content/*.md; an accepted suggestion
 * becomes a commit on a PR branch.
 */

/** Header the writer UI sends with the name picked at login. */
export const WRITER_HEADER = "x-writer-id";

export const LABELS = ["comment", "suggestion", "question", "praise"] as const;
export type Label = (typeof LABELS)[number];

export const LABEL_NAMES: Record<Label, string> = {
  comment: "Comment",
  suggestion: "Suggestion",
  question: "Question",
  praise: "Praise",
};

/**
 * Where a highlight sits, as a W3C-style text quote over the rendered page
 * text. Robust to content changes: if the exact text with its surrounding
 * context can't be found any more, the thread is shown as "detached".
 */
export interface TextQuote {
  exact: string;
  prefix: string;
  suffix: string;
}

/** One replacement in a markdown file, in raw-file character offsets. */
export interface EditOp {
  start: number;
  end: number;
  original: string;
  replacement: string;
  /** Source text just before/after the edit, used to relocate it if the file moved on. */
  before: string;
  after: string;
}

export type ThreadStatus = "open" | "resolved" | "accepted" | "rejected" | "conflict";

export interface Reply {
  id: string;
  threadId: string;
  authorId: string;
  body: string;
  createdAt: string;
}

export interface Thread {
  id: string;
  /** Site route, e.g. /founder/finance-valuation */
  page: string;
  /** Repo-relative markdown file */
  file: string;
  /** Git blob SHA of the file the thread was made on */
  contentSha: string;
  label: Label;
  quote: TextQuote;
  body: string;
  authorId: string;
  status: ThreadStatus;
  /** Present for suggestions only. */
  ops?: EditOp[];
  decidedBy?: string;
  prUrl?: string;
  createdAt: string;
  updatedAt: string;
  replies: Reply[];
}

export type NewThread = Pick<Thread, "page" | "file" | "contentSha" | "label" | "quote" | "body" | "ops">;
