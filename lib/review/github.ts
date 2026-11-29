import { Octokit } from "@octokit/rest";
import { readContentFile, writeContentFile } from "../content";
import { applyOps } from "./apply";
import type { EditOp } from "./types";

export interface CommitRequest {
  threadId: string;
  file: string;
  ops: EditOp[];
  sectionTitle: string;
  suggestedBy: string;
  acceptedBy: string;
}

export type CommitResult =
  | { ok: true; prUrl?: string; local?: boolean }
  | { ok: false; conflict: boolean; reason: string };

/** One branch (and one open PR) per section collects all its accepted suggestions. */
export function branchFor(file: string): string {
  const parts = file.split("/");
  const pathSlug = parts[1] ?? "misc";
  const topic = parts.length > 3 ? parts[2] : "home";
  return `site-edits/${pathSlug}--${topic}`;
}

export function commitMessage(req: CommitRequest): string {
  return `Suggestion by ${req.suggestedBy}, accepted by ${req.acceptedBy}: ${req.sectionTitle}\n\nReview thread: ${req.threadId}`;
}

function status(err: unknown): number | undefined {
  return typeof err === "object" && err !== null && "status" in err ? Number(err.status) : undefined;
}

async function commitToGitHub(req: CommitRequest, token: string, repoSlug: string): Promise<CommitResult> {
  const [owner, repo] = repoSlug.split("/") as [string, string];
  const base = process.env.GITHUB_BASE_BRANCH || "main";
  const branch = branchFor(req.file);
  const gh = new Octokit({ auth: token });

  // Edits go onto the section's open PR branch if there is one; otherwise
  // onto a fresh branch from base (never onto a branch whose PR was already
  // merged or closed).
  const openPrs = await gh.rest.pulls.list({ owner, repo, head: `${owner}:${branch}`, state: "open" });
  const hasOpenPr = openPrs.data.length > 0;
  const readFrom = hasOpenPr ? branch : base;

  // Read and patch the file *before* touching any branch, so a failed
  // accept leaves nothing behind on GitHub.
  let data;
  try {
    ({ data } = await gh.rest.repos.getContent({ owner, repo, path: req.file, ref: readFrom }));
  } catch (err) {
    if (status(err) !== 404) throw err;
    return {
      ok: false,
      conflict: false,
      reason: `${req.file} isn't on ${repoSlug}@${readFrom}. Is that branch up to date with the team's main?`,
    };
  }
  if (Array.isArray(data) || data.type !== "file") {
    return { ok: false, conflict: true, reason: `${req.file} is not a file on ${readFrom}.` };
  }
  const current = Buffer.from(data.content, "base64").toString("utf8");
  const applied = applyOps(current, req.ops);
  if (!applied.ok) return { ok: false, conflict: true, reason: applied.reason };

  if (!hasOpenPr) {
    const baseRef = await gh.rest.git.getRef({ owner, repo, ref: `heads/${base}` });
    try {
      await gh.rest.git.getRef({ owner, repo, ref: `heads/${branch}` });
      await gh.rest.git.updateRef({ owner, repo, ref: `heads/${branch}`, sha: baseRef.data.object.sha, force: true });
    } catch (err) {
      if (status(err) !== 404) throw err;
      await gh.rest.git.createRef({ owner, repo, ref: `refs/heads/${branch}`, sha: baseRef.data.object.sha });
    }
  }

  await gh.rest.repos.createOrUpdateFileContents({
    owner,
    repo,
    path: req.file,
    branch,
    sha: data.sha,
    message: commitMessage(req),
    content: Buffer.from(applied.text, "utf8").toString("base64"),
  });

  const pr =
    openPrs.data[0] ??
    (
      await gh.rest.pulls.create({
        owner,
        repo,
        head: branch,
        base,
        title: `Site edits: ${req.sectionTitle}`,
        body:
          "Edits accepted through the writer site. Each commit is one accepted suggestion; " +
          "the commit message says who suggested and who accepted it.\n\n" +
          "Merge once CI passes. More accepted suggestions for this section will be added to this PR until it is merged.",
      })
    ).data;
  return { ok: true, prUrl: pr.html_url };
}

/** Local development without a token: apply straight to the working copy. */
function commitLocally(req: CommitRequest): CommitResult {
  const current = readContentFile(req.file);
  if (current === undefined) return { ok: false, conflict: true, reason: `${req.file} not found.` };
  const applied = applyOps(current, req.ops);
  if (!applied.ok) return { ok: false, conflict: true, reason: applied.reason };
  writeContentFile(req.file, applied.text);
  return { ok: true, local: true };
}

export async function commitSuggestion(req: CommitRequest): Promise<CommitResult> {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPO;
  if (token && repo) {
    try {
      return await commitToGitHub(req, token, repo);
    } catch (err) {
      return { ok: false, conflict: false, reason: `GitHub error: ${err instanceof Error ? err.message : String(err)}` };
    }
  }
  if (process.env.NODE_ENV !== "production" || process.env.REVIEW_STORE === "file") return commitLocally(req);
  return { ok: false, conflict: false, reason: "GitHub is not configured: set GITHUB_TOKEN and GITHUB_REPO." };
}
