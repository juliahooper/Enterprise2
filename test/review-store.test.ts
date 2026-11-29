import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Minimal stand-in for the supabase-js query builder: records calls, resolves to queued results. */
const calls: Array<[string, ...unknown[]]> = [];
const results: Array<{ data: unknown; error: { message: string } | null }> = [];

function builder(table: string): unknown {
  const b: Record<string, unknown> = {};
  for (const m of ["select", "eq", "order", "insert", "update", "delete", "single"]) {
    b[m] = (...args: unknown[]) => {
      calls.push([`${table}.${m}`, ...args]);
      return b;
    };
  }
  b.then = (resolve: (v: unknown) => unknown) => resolve(results.shift() ?? { data: [], error: null });
  return b;
}

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(() => ({ from: (table: string) => builder(table) })),
}));

const { SupabaseStore } = await import("../lib/review/store");

const row = {
  id: "t1",
  page: "/founder",
  file: "content/founder/home.md",
  content_sha: "a".repeat(40),
  label: "comment",
  quote: { exact: "x", prefix: "", suffix: "" },
  body: "hi",
  author_id: "julia-hooper",
  status: "open",
  ops: null,
  decided_by: null,
  pr_url: null,
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-11-01T00:00:00Z",
  replies: [
    { id: "r2", thread_id: "t1", author_id: "andy-cao", body: "second", created_at: "2026-11-03T00:00:00Z" },
    { id: "r1", thread_id: "t1", author_id: "andy-cao", body: "first", created_at: "2026-11-02T00:00:00Z" },
  ],
};

beforeEach(() => {
  calls.length = 0;
  results.length = 0;
});

describe("SupabaseStore", () => {
  const store = new SupabaseStore("https://x.supabase.co", "sb_secret_test");

  it("maps rows to threads with replies in order", async () => {
    results.push({ data: [row], error: null });
    const [t] = await store.listByPage("/founder");
    expect(t).toMatchObject({ id: "t1", contentSha: row.content_sha, authorId: "julia-hooper", ops: undefined });
    expect(t?.replies.map((r) => r.body)).toEqual(["first", "second"]);
    expect(calls).toContainEqual(["threads.eq", "page", "/founder"]);
  });

  it("lists, gets, creates, updates, removes and replies", async () => {
    results.push({ data: [row], error: null });
    expect(await store.listAll()).toHaveLength(1);

    results.push({ data: [], error: null });
    expect(await store.get("missing")).toBeUndefined();

    results.push({ data: { ...row, replies: [] }, error: null });
    const created = await store.create({
      page: row.page,
      file: row.file,
      contentSha: row.content_sha,
      label: "comment",
      quote: row.quote,
      body: "hi",
      authorId: "julia-hooper",
    });
    expect(created.id).toBe("t1");
    expect(calls.find((c) => c[0] === "threads.insert")?.[1]).toMatchObject({ author_id: "julia-hooper", ops: null });

    results.push({ data: [{ ...row, status: "accepted", decided_by: "nathan-dobbyn", pr_url: "u" }], error: null });
    const updated = await store.update("t1", { status: "accepted", decidedBy: "nathan-dobbyn", prUrl: "u", body: "b" });
    expect(updated).toMatchObject({ status: "accepted", decidedBy: "nathan-dobbyn", prUrl: "u" });
    expect(calls.find((c) => c[0] === "threads.update")?.[1]).toMatchObject({ status: "accepted", decided_by: "nathan-dobbyn", pr_url: "u", body: "b" });

    results.push({ data: [], error: null });
    expect(await store.update("missing", {})).toBeUndefined();

    results.push({ data: null, error: null });
    await store.remove("t1");
    expect(calls).toContainEqual(["threads.delete"]);

    results.push({ data: { id: "r", thread_id: "t1", author_id: "andy-cao", body: "ok", created_at: "2026-11-04T00:00:00Z" }, error: null });
    const reply = await store.addReply("t1", "andy-cao", "ok");
    expect(reply).toEqual({ id: "r", threadId: "t1", authorId: "andy-cao", body: "ok", createdAt: "2026-11-04T00:00:00Z" });
  });

  it("surfaces database errors", async () => {
    results.push({ data: null, error: { message: "relation threads does not exist" } });
    await expect(store.listAll()).rejects.toThrow("relation threads does not exist");
  });
});

describe("getStore", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("uses Supabase when configured (secret key or legacy service key)", async () => {
    vi.stubEnv("SUPABASE_URL", "https://x.supabase.co");
    vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_test");
    const fresh = await import("../lib/review/store");
    expect(fresh.getStore()).toBeInstanceOf(fresh.SupabaseStore);
    expect(fresh.getStore()).toBe(fresh.getStore());
  });

  it("falls back to the local file store in development", async () => {
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_SECRET_KEY", "");
    vi.stubEnv("SUPABASE_SERVICE_KEY", "");
    const fresh = await import("../lib/review/store");
    expect(fresh.getStore()).toBeInstanceOf(fresh.FileStore);
  });

  it("refuses to run in production without a database", async () => {
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_SECRET_KEY", "");
    vi.stubEnv("SUPABASE_SERVICE_KEY", "");
    vi.stubEnv("REVIEW_STORE", "");
    vi.stubEnv("NODE_ENV", "production");
    const fresh = await import("../lib/review/store");
    expect(() => fresh.getStore()).toThrow(/not configured/);
  });
});

describe("FileStore", () => {
  it("throws when replying to a missing thread", async () => {
    const { FileStore } = await import("../lib/review/store");
    const dir = fs.mkdtempSync(path.join(process.cwd(), ".data-test-"));
    try {
      const store = new FileStore(path.join(dir, "r.json"));
      expect(await store.update("nope", {})).toBeUndefined();
      await expect(store.addReply("nope", "andy-cao", "x")).rejects.toThrow();
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
