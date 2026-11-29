import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.NEXT_PUBLIC_WRITER_MODE = "on";
});

const { addReply, createThread, deleteThread, getInbox, getSource, listThreads, patchThread } = await import(
  "../lib/review/handlers"
);
const { FileStore } = await import("../lib/review/store");
type Deps = import("../lib/review/handlers").Deps;
type Thread = import("../lib/review/types").Thread;

const SHA = "a".repeat(40);
const sections = [
  { page: "/founder/finance", file: "content/founder/finance/content.md", path: "founder", title: "Finance", authorId: "nathan-dobbyn" },
];

let dir: string;
let deps: Deps;
let commit: ReturnType<typeof vi.fn>;

function req(method: string, url: string, user?: string, body?: unknown): Request {
  return new Request(`http://test${url}`, {
    method,
    headers: { "content-type": "application/json", ...(user ? { "x-writer-id": user } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

const comment = {
  page: "/founder/finance",
  file: "content/founder/finance/content.md",
  contentSha: SHA,
  label: "comment",
  quote: { exact: "burn rate", prefix: "", suffix: "" },
  body: "Needs a source",
};

const suggestion = {
  ...comment,
  label: "suggestion",
  body: "",
  ops: [{ start: 0, end: 5, original: "Hello", replacement: "Hi", before: "", after: "" }],
};

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "review-"));
  const store = new FileStore(path.join(dir, "review.json"));
  commit = vi.fn(async () => ({ ok: true as const, prUrl: "https://github.com/x/y/pull/1" }));
  deps = { store: () => store, sections: () => sections, commit, readFile: () => "Hello world" };
});

afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

async function create(body: unknown, user = "julia-hooper"): Promise<Thread> {
  const res = await createThread(req("POST", "/api/review", user, body), deps);
  expect(res.status).toBe(201);
  return (await res.json()) as Thread;
}

describe("review API", () => {
  it("requires a roster name", async () => {
    expect((await listThreads(req("GET", "/api/review?page=/founder/finance"), deps)).status).toBe(401);
    expect((await listThreads(req("GET", "/api/review?page=/x", "not-a-person"), deps)).status).toBe(401);
  });

  it("creates and lists comments for a page", async () => {
    const t = await create(comment);
    expect(t).toMatchObject({ authorId: "julia-hooper", status: "open", label: "comment" });
    const res = await listThreads(req("GET", "/api/review?page=/founder/finance", "andy-cao"), deps);
    expect(((await res.json()) as Thread[]).map((x) => x.id)).toEqual([t.id]);
    expect((await listThreads(req("GET", "/api/review", "andy-cao"), deps)).status).toBe(400);
  });

  it("rejects invalid threads", async () => {
    const bad = await createThread(req("POST", "/api/review", "julia-hooper", { ...comment, label: "nope" }), deps);
    expect(bad.status).toBe(400);
    const noOps = await createThread(req("POST", "/api/review", "julia-hooper", { ...comment, label: "suggestion" }), deps);
    expect(noOps.status).toBe(400);
    const wrongFile = await createThread(req("POST", "/api/review", "julia-hooper", { ...comment, file: "content/other.md" }), deps);
    expect(wrongFile.status).toBe(400);
    const notJson = await createThread(new Request("http://test/api/review", { method: "POST", headers: { "x-writer-id": "julia-hooper" }, body: "{" }), deps);
    expect(notJson.status).toBe(400);
  });

  it("supports replies, resolve and reopen", async () => {
    const t = await create(comment);
    const r = await addReply(req("POST", `/api/review/${t.id}/replies`, "nathan-dobbyn", { body: "Added one" }), t.id, deps);
    expect(r.status).toBe(201);
    expect((await addReply(req("POST", "/x", "nathan-dobbyn", { body: "" }), t.id, deps)).status).toBe(400);
    expect((await addReply(req("POST", "/x", "nathan-dobbyn", { body: "hi" }), "missing", deps)).status).toBe(404);

    const resolved = await patchThread(req("PATCH", "/x", "nathan-dobbyn", { action: "resolve" }), t.id, deps);
    expect(((await resolved.json()) as Thread).status).toBe("resolved");
    const reopened = await patchThread(req("PATCH", "/x", "julia-hooper", { action: "reopen" }), t.id, deps);
    const after = (await reopened.json()) as Thread;
    expect(after.status).toBe("open");
    expect(after.replies).toHaveLength(1);
  });

  it("only lets the author edit or delete a comment", async () => {
    const t = await create(comment);
    expect((await patchThread(req("PATCH", "/x", "andy-cao", { action: "edit", body: "x" }), t.id, deps)).status).toBe(403);
    const edited = await patchThread(req("PATCH", "/x", "julia-hooper", { action: "edit", body: "Better" }), t.id, deps);
    expect(((await edited.json()) as Thread).body).toBe("Better");
    expect((await deleteThread(req("DELETE", "/x", "andy-cao"), t.id, deps)).status).toBe(403);
    expect((await deleteThread(req("DELETE", "/x", "julia-hooper"), t.id, deps)).status).toBe(204);
    expect((await deleteThread(req("DELETE", "/x", "julia-hooper"), t.id, deps)).status).toBe(404);
    expect((await patchThread(req("PATCH", "/x", "julia-hooper", { action: "resolve" }), t.id, deps)).status).toBe(404);
    expect((await patchThread(req("PATCH", "/x", "julia-hooper", { action: "bogus" }), t.id, deps)).status).toBe(400);
  });

  it("accepts a suggestion through a commit, only for people allowed to", async () => {
    const t = await create(suggestion, "andy-cao");
    const denied = await patchThread(req("PATCH", "/x", "sarah-mcdonagh", { action: "accept" }), t.id, deps);
    expect(denied.status).toBe(403);

    const res = await patchThread(req("PATCH", "/x", "nathan-dobbyn", { action: "accept" }), t.id, deps);
    const accepted = (await res.json()) as Thread;
    expect(accepted).toMatchObject({ status: "accepted", decidedBy: "nathan-dobbyn", prUrl: "https://github.com/x/y/pull/1" });
    expect(commit).toHaveBeenCalledWith(
      expect.objectContaining({ file: suggestion.file, sectionTitle: "Finance", suggestedBy: "Andy Cao", acceptedBy: "Nathan Dobbyn" }),
    );

    const again = await patchThread(req("PATCH", "/x", "nathan-dobbyn", { action: "accept" }), t.id, deps);
    expect(again.status).toBe(409);
    expect((await deleteThread(req("DELETE", "/x", "andy-cao"), t.id, deps)).status).toBe(409);
  });

  it("marks a suggestion as a conflict when it no longer applies", async () => {
    commit.mockResolvedValueOnce({ ok: false, conflict: true, reason: "text changed" });
    const t = await create(suggestion, "andy-cao");
    const res = await patchThread(req("PATCH", "/x", "julia-hooper", { action: "accept" }), t.id, deps);
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ status: "conflict", error: "text changed" });
  });

  it("reports GitHub failures without changing the suggestion", async () => {
    commit.mockResolvedValueOnce({ ok: false, conflict: false, reason: "GitHub error: boom" });
    const t = await create(suggestion, "andy-cao");
    const res = await patchThread(req("PATCH", "/x", "julia-hooper", { action: "accept" }), t.id, deps);
    expect(res.status).toBe(502);
    const list = (await (await listThreads(req("GET", "/api/review?page=/founder/finance", "andy-cao"), deps)).json()) as Thread[];
    expect(list[0]?.status).toBe("open");
  });

  it("rejects suggestions, and refuses accept on plain comments", async () => {
    const s = await create(suggestion, "andy-cao");
    const rejected = await patchThread(req("PATCH", "/x", "ciaran-lynch", { action: "reject" }), s.id, deps);
    expect(((await rejected.json()) as Thread).status).toBe("rejected");
    const reopen = await patchThread(req("PATCH", "/x", "ciaran-lynch", { action: "reopen" }), s.id, deps);
    expect(reopen.status).toBe(409);
    const c = await create(comment);
    expect((await patchThread(req("PATCH", "/x", "julia-hooper", { action: "accept" }), c.id, deps)).status).toBe(400);
  });

  it("builds the inbox", async () => {
    await create(suggestion, "andy-cao");
    const res = await getInbox(req("GET", "/api/inbox", "nathan-dobbyn"), deps);
    const inbox = (await res.json()) as { awaitingDecision: Thread[]; titles: Record<string, string> };
    expect(inbox.awaitingDecision).toHaveLength(1);
    expect(inbox.titles["/founder/finance"]).toBe("Finance");
  });

  it("serves the source of known files only", async () => {
    const ok = await getSource(req("GET", `/api/source?file=${sections[0]?.file}`, "andy-cao"), deps);
    expect(await ok.text()).toBe("Hello world");
    expect((await getSource(req("GET", "/api/source?file=package.json", "andy-cao"), deps)).status).toBe(400);
    const missing = await getSource(req("GET", `/api/source?file=${sections[0]?.file}`, "andy-cao"), { ...deps, readFile: () => undefined });
    expect(missing.status).toBe(404);
  });
});
