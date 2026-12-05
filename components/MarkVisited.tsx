"use client";

import { useEffect } from "react";
import { clearTopic, updateProgress } from "@/lib/progress";

/** Marks a topic completed as soon as its page is opened. Renders nothing. */
export function MarkVisited({ path, topic }: { path: string; topic: string }) {
  useEffect(() => {
    updateProgress((p) => clearTopic(p, path, topic));
  }, [path, topic]);
  return null;
}
