"use client";

import { useEffect } from "react";
import { updateProgress, visitTopic } from "@/lib/progress";

/** Pays the one-off coins for opening a checkpoint. Renders nothing. */
export function VisitAward({ path, topic }: { path: string; topic: string }) {
  useEffect(() => {
    updateProgress((p) => visitTopic(p, path, topic));
  }, [path, topic]);
  return null;
}
