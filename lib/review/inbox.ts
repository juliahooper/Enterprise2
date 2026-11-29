import { canAccept } from "../team";
import type { SectionInfo } from "../content";
import type { Thread } from "./types";

export interface Inbox {
  /** Open threads other people left on sections I wrote. */
  onMySections: Thread[];
  /** Open suggestions I'm allowed to accept or reject (not my own). */
  awaitingDecision: Thread[];
  /** Threads I'm part of where the latest message is someone else's. */
  repliesToMe: Thread[];
  /** Suggestions I made, and what happened to them. */
  mySuggestions: Thread[];
}

const newestFirst = (a: Thread, b: Thread) => b.updatedAt.localeCompare(a.updatedAt);

export function computeInbox(userId: string, threads: Thread[], sections: SectionInfo[]): Inbox {
  const byPage = new Map(sections.map((s) => [s.page, s]));

  const onMySections = threads.filter(
    (t) => t.status === "open" && t.authorId !== userId && byPage.get(t.page)?.authorId === userId,
  );

  const awaitingDecision = threads.filter((t) => {
    const section = byPage.get(t.page);
    return (
      t.label === "suggestion" &&
      t.status === "open" &&
      t.authorId !== userId &&
      section !== undefined &&
      canAccept(userId, section)
    );
  });

  const repliesToMe = threads.filter((t) => {
    const involved = t.authorId === userId || t.replies.some((r) => r.authorId === userId);
    const last = t.replies[t.replies.length - 1];
    return involved && last !== undefined && last.authorId !== userId;
  });

  const mySuggestions = threads.filter((t) => t.label === "suggestion" && t.authorId === userId);

  return {
    onMySections: onMySections.sort(newestFirst),
    awaitingDecision: awaitingDecision.sort(newestFirst),
    repliesToMe: repliesToMe.sort(newestFirst),
    mySuggestions: mySuggestions.sort(newestFirst),
  };
}
