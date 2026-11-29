"use client";

import dynamic from "next/dynamic";

/**
 * Entry points for writer-mode UI. The env check is written inline (not via
 * lib/flags) so the bundler can constant-fold it: in the public build these
 * are `null` and the writer code isn't emitted at all.
 */
export const WriterControls = process.env.NEXT_PUBLIC_WRITER_MODE === "on" ? dynamic(() => import("./WriterControls"), { ssr: false }) : null;

export const ReviewLayer = process.env.NEXT_PUBLIC_WRITER_MODE === "on" ? dynamic(() => import("./ReviewLayer"), { ssr: false }) : null;

export const InboxView = process.env.NEXT_PUBLIC_WRITER_MODE === "on" ? dynamic(() => import("./InboxView"), { ssr: false }) : null;
