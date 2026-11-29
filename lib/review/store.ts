import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { NewThread, Reply, Thread, ThreadStatus } from "./types";

export type ThreadPatch = Partial<Pick<Thread, "status" | "body" | "decidedBy" | "prUrl">>;

export interface ReviewStore {
  listByPage(page: string): Promise<Thread[]>;
  listAll(): Promise<Thread[]>;
  get(id: string): Promise<Thread | undefined>;
  create(input: NewThread & { authorId: string }): Promise<Thread>;
  update(id: string, patch: ThreadPatch): Promise<Thread | undefined>;
  remove(id: string): Promise<void>;
  addReply(threadId: string, authorId: string, body: string): Promise<Reply>;
}

/* ---------------- Local JSON file (development only) ---------------- */

/**
 * Stand-in for Supabase while developing locally: everything in one JSON
 * file under .data/ (git-ignored). Not for deployment: serverless file
 * systems don't persist.
 */
export class FileStore implements ReviewStore {
  constructor(private readonly file: string) {}

  private read(): Thread[] {
    if (!fs.existsSync(this.file)) return [];
    return (JSON.parse(fs.readFileSync(this.file, "utf8")) as { threads: Thread[] }).threads;
  }

  private write(threads: Thread[]): void {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify({ threads }, null, 2));
  }

  async listByPage(page: string) {
    return this.read().filter((t) => t.page === page);
  }

  async listAll() {
    return this.read();
  }

  async get(id: string) {
    return this.read().find((t) => t.id === id);
  }

  async create(input: NewThread & { authorId: string }) {
    const now = new Date().toISOString();
    const thread: Thread = {
      ...input,
      id: randomUUID(),
      status: "open",
      createdAt: now,
      updatedAt: now,
      replies: [],
    };
    this.write([...this.read(), thread]);
    return thread;
  }

  async update(id: string, patch: ThreadPatch) {
    const threads = this.read();
    const t = threads.find((x) => x.id === id);
    if (!t) return undefined;
    Object.assign(t, patch, { updatedAt: new Date().toISOString() });
    this.write(threads);
    return t;
  }

  async remove(id: string) {
    this.write(this.read().filter((t) => t.id !== id));
  }

  async addReply(threadId: string, authorId: string, body: string) {
    const threads = this.read();
    const t = threads.find((x) => x.id === threadId);
    if (!t) throw new Error("Thread not found");
    const reply: Reply = { id: randomUUID(), threadId, authorId, body, createdAt: new Date().toISOString() };
    t.replies.push(reply);
    t.updatedAt = reply.createdAt;
    this.write(threads);
    return reply;
  }
}

/* ---------------- Supabase (deployed writer site) ---------------- */

interface ThreadRow {
  id: string;
  page: string;
  file: string;
  content_sha: string;
  label: Thread["label"];
  quote: Thread["quote"];
  body: string;
  author_id: string;
  status: ThreadStatus;
  ops: Thread["ops"] | null;
  decided_by: string | null;
  pr_url: string | null;
  created_at: string;
  updated_at: string;
  replies?: ReplyRow[];
}

interface ReplyRow {
  id: string;
  thread_id: string;
  author_id: string;
  body: string;
  created_at: string;
}

function fromReply(r: ReplyRow): Reply {
  return { id: r.id, threadId: r.thread_id, authorId: r.author_id, body: r.body, createdAt: r.created_at };
}

function fromRow(r: ThreadRow): Thread {
  return {
    id: r.id,
    page: r.page,
    file: r.file,
    contentSha: r.content_sha,
    label: r.label,
    quote: r.quote,
    body: r.body,
    authorId: r.author_id,
    status: r.status,
    ops: r.ops ?? undefined,
    decidedBy: r.decided_by ?? undefined,
    prUrl: r.pr_url ?? undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    replies: (r.replies ?? []).map(fromReply).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  };
}

/** Uses the secret (service-role) key on the server only; RLS blocks all browser access. */
export class SupabaseStore implements ReviewStore {
  private readonly db: SupabaseClient;

  constructor(url: string, serviceKey: string) {
    this.db = createClient(url, serviceKey, { auth: { persistSession: false } });
  }

  private async one(query: PromiseLike<{ data: unknown; error: { message: string } | null }>) {
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return data;
  }

  async listByPage(page: string) {
    const rows = (await this.one(
      this.db.from("threads").select("*, replies(*)").eq("page", page).order("created_at"),
    )) as ThreadRow[];
    return rows.map(fromRow);
  }

  async listAll() {
    const rows = (await this.one(this.db.from("threads").select("*, replies(*)").order("created_at"))) as ThreadRow[];
    return rows.map(fromRow);
  }

  async get(id: string) {
    const rows = (await this.one(this.db.from("threads").select("*, replies(*)").eq("id", id))) as ThreadRow[];
    return rows[0] ? fromRow(rows[0]) : undefined;
  }

  async create(input: NewThread & { authorId: string }) {
    const row = (await this.one(
      this.db
        .from("threads")
        .insert({
          page: input.page,
          file: input.file,
          content_sha: input.contentSha,
          label: input.label,
          quote: input.quote,
          body: input.body,
          author_id: input.authorId,
          ops: input.ops ?? null,
        })
        .select("*, replies(*)")
        .single(),
    )) as ThreadRow;
    return fromRow(row);
  }

  async update(id: string, patch: ThreadPatch) {
    const update: Partial<ThreadRow> = { updated_at: new Date().toISOString() };
    if (patch.status !== undefined) update.status = patch.status;
    if (patch.body !== undefined) update.body = patch.body;
    if (patch.decidedBy !== undefined) update.decided_by = patch.decidedBy;
    if (patch.prUrl !== undefined) update.pr_url = patch.prUrl;
    const rows = (await this.one(
      this.db.from("threads").update(update).eq("id", id).select("*, replies(*)"),
    )) as ThreadRow[];
    return rows[0] ? fromRow(rows[0]) : undefined;
  }

  async remove(id: string) {
    await this.one(this.db.from("threads").delete().eq("id", id));
  }

  async addReply(threadId: string, authorId: string, body: string) {
    const row = (await this.one(
      this.db.from("replies").insert({ thread_id: threadId, author_id: authorId, body }).select().single(),
    )) as ReplyRow;
    await this.db.from("threads").update({ updated_at: row.created_at }).eq("id", threadId);
    return fromReply(row);
  }
}

let store: ReviewStore | undefined;

export function getStore(): ReviewStore {
  if (store) return store;
  const url = process.env.SUPABASE_URL;
  // Supabase calls this the "secret" key (sb_secret_...); older projects call it the service-role key.
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_KEY;
  if (url && key) {
    store = new SupabaseStore(url, key);
  } else if (process.env.NODE_ENV !== "production" || process.env.REVIEW_STORE === "file") {
    store = new FileStore(path.join(process.cwd(), ".data", "review.json"));
  } else {
    throw new Error("Review store not configured: set SUPABASE_URL and SUPABASE_SECRET_KEY.");
  }
  return store;
}
