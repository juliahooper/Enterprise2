import { beforeEach, describe, expect, it, vi } from "vitest";

const gh = {
  pulls: { list: vi.fn(), create: vi.fn() },
  git: { getRef: vi.fn(), updateRef: vi.fn(), createRef: vi.fn() },
  repos: { getContent: vi.fn(), createOrUpdateFileContents: vi.fn() },
};

vi.mock("@octokit/rest", () => ({
  Octokit: vi.fn(() => ({ rest: gh })),
}));

const { branchFor, commitMessage, commitSuggestion } = await import("../lib/review/github");

const request = {
  threadId: "t1",
  file: "content/founder/finance/content.md",
  ops: [{ start: 0, end: 5, original: "Hello", replacement: "Hi", before: "", after: "" }],
  sectionTitle: "Finance",
  suggestedBy: "Andy Cao",
  acceptedBy: "Nathan Dobbyn",
};

const file = (text: string) => ({ data: { type: "file", sha: "blob1", content: Buffer.from(text).toString("base64") } });

beforeEach(() => {
  for (const group of Object.values(gh)) for (const fn of Object.values(group)) fn.mockReset();
  process.env.GITHUB_TOKEN = "token";
  process.env.GITHUB_REPO = "owner/repo";
  gh.git.getRef.mockResolvedValue({ data: { object: { sha: "base-sha" } } });
  gh.pulls.create.mockResolvedValue({ data: { html_url: "https://github.com/owner/repo/pull/7" } });
});

describe("github helpers", () => {
  it("names one branch per section", () => {
    expect(branchFor("content/founder/finance/content.md")).toBe("site-edits/founder--finance");
    expect(branchFor("content/mnc/home.md")).toBe("site-edits/mnc--home");
  });

  it("writes who suggested and who accepted into the commit message", () => {
    expect(commitMessage(request)).toBe("Suggestion by Andy Cao, accepted by Nathan Dobbyn: Finance\n\nReview thread: t1");
  });
});

describe("commitSuggestion", () => {
  it("starts a fresh branch from main, commits, and opens a PR", async () => {
    gh.pulls.list.mockResolvedValue({ data: [] });
    gh.git.getRef
      .mockResolvedValueOnce({ data: { object: { sha: "base-sha" } } })
      .mockRejectedValueOnce(Object.assign(new Error("Not Found"), { status: 404 }));
    gh.repos.getContent.mockResolvedValue(file("Hello world"));

    const result = await commitSuggestion(request);
    expect(result).toEqual({ ok: true, prUrl: "https://github.com/owner/repo/pull/7" });
    expect(gh.git.createRef).toHaveBeenCalledWith(expect.objectContaining({ ref: "refs/heads/site-edits/founder--finance", sha: "base-sha" }));
    const put = gh.repos.createOrUpdateFileContents.mock.calls[0]?.[0];
    expect(Buffer.from(put.content, "base64").toString()).toBe("Hi world");
    expect(put).toMatchObject({ branch: "site-edits/founder--finance", sha: "blob1" });
  });

  it("adds to the section's open PR", async () => {
    gh.pulls.list.mockResolvedValue({ data: [{ html_url: "https://github.com/owner/repo/pull/3" }] });
    gh.repos.getContent.mockResolvedValue(file("Hello world"));
    const result = await commitSuggestion(request);
    expect(result).toEqual({ ok: true, prUrl: "https://github.com/owner/repo/pull/3" });
    expect(gh.git.updateRef).not.toHaveBeenCalled();
    expect(gh.pulls.create).not.toHaveBeenCalled();
  });

  it("resets a stale branch whose PR is gone", async () => {
    gh.pulls.list.mockResolvedValue({ data: [] });
    gh.repos.getContent.mockResolvedValue(file("Hello world"));
    await commitSuggestion(request);
    expect(gh.git.updateRef).toHaveBeenCalledWith(expect.objectContaining({ sha: "base-sha", force: true }));
  });

  it("reports a conflict when the text has changed on GitHub", async () => {
    gh.pulls.list.mockResolvedValue({ data: [{ html_url: "x" }] });
    gh.repos.getContent.mockResolvedValue(file("Goodbye world"));
    const result = await commitSuggestion(request);
    expect(result).toMatchObject({ ok: false, conflict: true });
    expect(gh.repos.createOrUpdateFileContents).not.toHaveBeenCalled();
  });

  it("turns API errors into a readable failure", async () => {
    gh.pulls.list.mockRejectedValue(new Error("Bad credentials"));
    expect(await commitSuggestion(request)).toEqual({ ok: false, conflict: false, reason: "GitHub error: Bad credentials" });
  });

  it("leaves GitHub untouched when the file isn't on the base branch", async () => {
    gh.pulls.list.mockResolvedValue({ data: [] });
    gh.repos.getContent.mockRejectedValue(Object.assign(new Error("Not Found"), { status: 404 }));
    const result = await commitSuggestion(request);
    expect(result).toMatchObject({ ok: false, conflict: false });
    expect(gh.git.createRef).not.toHaveBeenCalled();
    expect(gh.git.updateRef).not.toHaveBeenCalled();
  });

  it("applies to the local file when GitHub isn't configured (development)", async () => {
    vi.stubEnv("GITHUB_TOKEN", "");
    vi.stubEnv("GITHUB_REPO", "");
    const content = await import("../lib/content");
    const read = vi.spyOn(content, "readContentFile").mockReturnValue("Hello world");
    const write = vi.spyOn(content, "writeContentFile").mockImplementation(() => {});
    try {
      expect(await commitSuggestion(request)).toEqual({ ok: true, local: true });
      expect(write).toHaveBeenCalledWith(request.file, "Hi world");

      read.mockReturnValue("Goodbye");
      expect(await commitSuggestion(request)).toMatchObject({ ok: false, conflict: true });
      read.mockReturnValue(undefined);
      expect(await commitSuggestion(request)).toMatchObject({ ok: false, conflict: true });

      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("REVIEW_STORE", "");
      expect(await commitSuggestion(request)).toMatchObject({ ok: false, conflict: false });
    } finally {
      vi.unstubAllEnvs();
      vi.restoreAllMocks();
    }
  });

  it("rejects a path that isn't a file", async () => {
    gh.pulls.list.mockResolvedValue({ data: [{ html_url: "x" }] });
    gh.repos.getContent.mockResolvedValue({ data: [] });
    expect(await commitSuggestion(request)).toMatchObject({ ok: false, conflict: true });
  });
});
