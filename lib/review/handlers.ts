import { getSectionIndex, readContentFile, type SectionInfo } from "../content";
import { canAccept, getMember } from "../team";
import { commitSuggestion, type CommitRequest, type CommitResult } from "./github";
import { error, json, newThreadSchema, patchSchema, replySchema, requireWriter } from "./http";
import { computeInbox } from "./inbox";
import { getStore, type ReviewStore } from "./store";

export interface Deps {
  store: () => ReviewStore;
  sections: () => SectionInfo[];
  commit: (req: CommitRequest) => Promise<CommitResult>;
  readFile: (file: string) => string | undefined;
}

let sectionCache: SectionInfo[] | undefined;

export const defaultDeps: Deps = {
  store: getStore,
  // Content only changes on redeploy, except locally, where accepted edits are written to disk.
  sections: () =>
    process.env.NODE_ENV === "production" ? (sectionCache ??= getSectionIndex()) : getSectionIndex(),
  commit: commitSuggestion,
  readFile: readContentFile,
};

async function body(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return undefined;
  }
}

export async function listThreads(req: Request, deps = defaultDeps): Promise<Response> {
  const auth = requireWriter(req);
  if ("response" in auth) return auth.response;
  const page = new URL(req.url).searchParams.get("page");
  if (!page) return error("page is required", 400);
  return json(await deps.store().listByPage(page));
}

export async function createThread(req: Request, deps = defaultDeps): Promise<Response> {
  const auth = requireWriter(req);
  if ("response" in auth) return auth.response;
  const parsed = newThreadSchema.safeParse(await body(req));
  if (!parsed.success) return error(parsed.error.issues[0]?.message ?? "Invalid thread", 400);
  const section = deps.sections().find((s) => s.page === parsed.data.page);
  if (!section || section.file !== parsed.data.file) return error("Unknown page or file", 400);
  const thread = await deps.store().create({ ...parsed.data, authorId: auth.user.id });
  return json(thread, 201);
}

export async function patchThread(req: Request, id: string, deps = defaultDeps): Promise<Response> {
  const auth = requireWriter(req);
  if ("response" in auth) return auth.response;
  const parsed = patchSchema.safeParse(await body(req));
  if (!parsed.success) return error("Invalid action", 400);
  const store = deps.store();
  const thread = await store.get(id);
  if (!thread) return error("Thread not found", 404);
  const { action } = parsed.data;
  const user = auth.user;

  if (action === "resolve" || action === "reopen") {
    if (thread.label === "suggestion" && thread.status !== "open" && thread.status !== "conflict" && action === "reopen") {
      return error("Accepted or rejected suggestions can't be reopened.", 409);
    }
    return json(await store.update(id, { status: action === "resolve" ? "resolved" : "open" }));
  }

  if (action === "edit") {
    if (thread.authorId !== user.id) return error("Only the person who wrote this can edit it.", 403);
    return json(await store.update(id, { body: parsed.data.body ?? "" }));
  }

  // accept / reject
  if (thread.label !== "suggestion" || !thread.ops) return error("Only suggestions can be accepted or rejected.", 400);
  if (thread.status !== "open" && thread.status !== "conflict") return error("This suggestion has already been decided.", 409);
  const section = deps.sections().find((s) => s.page === thread.page);
  if (!section || !canAccept(user.id, section)) {
    return error("Only the author, the path lead, the editors or the product owner can decide on this.", 403);
  }
  if (action === "reject") {
    return json(await store.update(id, { status: "rejected", decidedBy: user.id }));
  }

  const result = await deps.commit({
    threadId: thread.id,
    file: thread.file,
    ops: thread.ops,
    sectionTitle: section.title,
    suggestedBy: getMember(thread.authorId)?.name ?? thread.authorId,
    acceptedBy: user.name,
  });
  if (!result.ok) {
    if (result.conflict) {
      const updated = await store.update(id, { status: "conflict", decidedBy: user.id });
      return json({ ...updated, error: result.reason }, 409);
    }
    return error(result.reason, 502);
  }
  return json(await store.update(id, { status: "accepted", decidedBy: user.id, prUrl: result.prUrl }));
}

export async function deleteThread(req: Request, id: string, deps = defaultDeps): Promise<Response> {
  const auth = requireWriter(req);
  if ("response" in auth) return auth.response;
  const store = deps.store();
  const thread = await store.get(id);
  if (!thread) return error("Thread not found", 404);
  if (thread.authorId !== auth.user.id) return error("You can only delete your own comments.", 403);
  if (thread.status === "accepted") return error("Accepted suggestions are kept as a record.", 409);
  await store.remove(id);
  return new Response(null, { status: 204 });
}

export async function addReply(req: Request, id: string, deps = defaultDeps): Promise<Response> {
  const auth = requireWriter(req);
  if ("response" in auth) return auth.response;
  const parsed = replySchema.safeParse(await body(req));
  if (!parsed.success) return error("Reply can't be empty", 400);
  const store = deps.store();
  if (!(await store.get(id))) return error("Thread not found", 404);
  return json(await store.addReply(id, auth.user.id, parsed.data.body), 201);
}

export async function getInbox(req: Request, deps = defaultDeps): Promise<Response> {
  const auth = requireWriter(req);
  if ("response" in auth) return auth.response;
  const sections = deps.sections();
  const inbox = computeInbox(auth.user.id, await deps.store().listAll(), sections);
  const titles = Object.fromEntries(sections.map((s) => [s.page, s.title]));
  return json({ ...inbox, titles });
}

/** Raw markdown of a content file, for the "Edit source" box. */
export async function getSource(req: Request, deps = defaultDeps): Promise<Response> {
  const auth = requireWriter(req);
  if ("response" in auth) return auth.response;
  const file = new URL(req.url).searchParams.get("file");
  if (!file || !deps.sections().some((s) => s.file === file)) return error("Unknown file", 400);
  const text = deps.readFile(file);
  if (text === undefined) return error("File not found", 404);
  return new Response(text, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
