"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { TEAM, getMember } from "@/lib/team";
import { setMode, setUser, useWriterState } from "./writerState";

/** Header: Reader | Writer toggle, the picked name, and the inbox link. */
export default function WriterControls() {
  const { mode, userId } = useWriterState();
  const dialog = useRef<HTMLDialogElement>(null);
  const user = userId ? getMember(userId) : undefined;

  useEffect(() => {
    document.body.dataset.mode = mode;
  }, [mode]);

  const chooseWriter = () => {
    if (user) setMode("writer");
    else dialog.current?.showModal();
  };

  return (
    <div className="writer-controls">
      <div role="group" aria-label="View mode" className="mode-toggle">
        <button type="button" aria-pressed={mode === "reader"} onClick={() => setMode("reader")}>
          Reader
        </button>
        <button type="button" aria-pressed={mode === "writer"} onClick={chooseWriter}>
          Writer
        </button>
      </div>
      {mode === "writer" && user && (
        <>
          <button type="button" className="link-button" onClick={() => dialog.current?.showModal()}>
            @{user.name}
          </button>
          <Link href="/writer/inbox">Inbox</Link>
        </>
      )}

      <dialog ref={dialog} className="name-picker" aria-labelledby="name-picker-title">
        <h2 id="name-picker-title">Who are you?</h2>
        <p>Your name is shown on comments and suggestions you leave. There&apos;s no password.</p>
        <ul>
          {TEAM.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                aria-pressed={m.id === userId}
                onClick={() => {
                  setUser(m.id);
                  dialog.current?.close();
                }}
              >
                {m.name}
              </button>
            </li>
          ))}
        </ul>
        <p className="name-picker-actions">
          {user && (
            <button type="button" onClick={() => { setUser(null); dialog.current?.close(); }}>
              Log out
            </button>
          )}
          <button type="button" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
        </p>
      </dialog>
    </div>
  );
}
