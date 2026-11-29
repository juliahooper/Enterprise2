import { z } from "zod";
import { WRITER_MODE } from "../flags";
import { getMember, type TeamMember } from "../team";
import { LABELS, WRITER_HEADER } from "./types";

export { WRITER_HEADER };

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

export function error(message: string, status: number): Response {
  return Response.json({ error: message }, { status });
}

/**
 * Every review route starts here. Off in the public build (404), and
 * requires a roster name. There are no passwords by design: the name only
 * labels who wrote what.
 */
export function requireWriter(req: Request): { user: TeamMember } | { response: Response } {
  if (!WRITER_MODE) return { response: error("Not found", 404) };
  const id = req.headers.get(WRITER_HEADER);
  const user = id ? getMember(id) : undefined;
  if (!user) return { response: error("Pick your name in writer mode first.", 401) };
  return { user };
}

const quote = z.object({
  exact: z.string().min(1).max(2000),
  prefix: z.string().max(200),
  suffix: z.string().max(200),
});

const op = z.object({
  start: z.number().int().nonnegative(),
  end: z.number().int().nonnegative(),
  original: z.string().max(20000),
  replacement: z.string().max(20000),
  before: z.string().max(200),
  after: z.string().max(200),
});

export const newThreadSchema = z
  .object({
    page: z.string().startsWith("/").max(300),
    file: z.string().startsWith("content/").max(300),
    contentSha: z.string().regex(/^[0-9a-f]{40}$/),
    label: z.enum(LABELS),
    quote,
    body: z.string().max(5000),
    ops: z.array(op).min(1).max(50).optional(),
  })
  .refine((t) => (t.label === "suggestion") === (t.ops !== undefined), {
    message: "Suggestions need edit ops; other labels must not have them.",
  });

export const patchSchema = z.object({
  action: z.enum(["resolve", "reopen", "accept", "reject", "edit"]),
  body: z.string().max(5000).optional(),
});

export const replySchema = z.object({ body: z.string().min(1).max(5000) });
