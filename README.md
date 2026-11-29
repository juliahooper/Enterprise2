# Enterprise2

Interactive website helping future software engineers choose and prepare for one of four
paths after ISE: **Founder**, **Startup**, **MNC**, or **Not-for-Profit/Charity/Research**.

Built for the Enterprise II module project. Deadline: **Dec 13, 2026**.

## Repo structure

```
content/      <- All written sections live here. Writers: start with content/README.md.
app/          <- Next.js App Router pages (web team).
lib/          <- Content-loading logic: reads frontmatter + markdown from content/.
test/         <- Tests (web team).
```

Content and app code are kept separate on purpose: writers edit Markdown in `content/`
and never need to touch the app. The app reads straight from `content/` at build time
(via `lib/content.ts`) and turns each path's `home.md` and each topic's `content.md` into
a page automatically — no manual wiring needed when someone adds or edits a section.

- **Writing a section?** See [`content/README.md`](content/README.md).
- **Working on the site itself?** See below.
- **Checking accessibility?** Use the [website accessibility checklist](docs/accessibility-checklist.md).

## Development

```
npm install
npm run dev          # run the site locally at http://localhost:3000
npm run build         # production build (also run in CI)
npm run lint          # eslint
npm run typecheck     # tsc --noEmit
npm test              # vitest
npm run test:coverage
```

Routes: `/` (all paths), `/<path>` (a path's home page + topic list), `/<path>/<topic>`
(one topic). Path and topic slugs come directly from the `content/` folder names.

CI runs the same checks (plus a production build and PR diff-coverage) on every push to
`main` and every PR — see `.github/workflows/ci.yml`.

## Writer mode (review tools)

The site has two builds from the same code:

| Build | `NEXT_PUBLIC_WRITER_MODE` | What it has |
| --- | --- | --- |
| **Public / submission** | unset or `off` | Reader view only. Writer notes, review UI and `/api/*` are compiled out (API returns 404). |
| **Team writer site** | `on` | A **Reader / Writer** toggle in the header. Writer mode needs you to pick your name (no password). |

In writer mode you can:

- **Highlight and comment**: select any text, pick *Comment*, *Question* or *Praise*, and
  optionally add a note. Threads appear in the right-hand panel, with replies, Resolve and Reopen.
- **Suggest edits**: hover a paragraph, list item, heading or table cell and choose *Suggest edit*.
  Then type straight into the page and save. Or choose *Source* to edit that block's markdown.
  Suggestions show inline as struck-out and inserted text.
- **Accept or reject**: the section's author, the path lead, the editors (Patrick, Waleed, Cian) and
  the product owner (Julia) can decide. **Accept commits the change to a `site-edits/<path>--<topic>`
  branch and opens (or adds to) one PR per section.** Merge it like any other PR.
- **Inbox** (`/writer/inbox`): suggestions waiting for your decision, open threads on your sections,
  replies to you, and what happened to your suggestions.
- See writer notes (HTML comments, `> **Final edit:**`) and writer-only docs such as
  `slotbook-simulator-design.md`.

**Source of truth:** the text always lives in `content/*.md` in git. Supabase only stores review
data (comments, replies, suggestions). An accepted suggestion becomes a normal commit and PR, so
CI, review and history all work as before. Each comment remembers the git blob SHA it was made
against. If the text later changes, it re-finds its quote. If it can't, the thread is marked
"text changed" instead of being lost.

### Setting up the writer site

1. **Supabase**: create a project and run [`supabase/schema.sql`](supabase/schema.sql) in the SQL
   editor. Row-level security is on with no policies, so only the server can read or write.
2. **GitHub token**: a fine-grained token on the team repo with *Contents: read & write* and
   *Pull requests: read & write*.
3. **Environment variables** (Vercel project settings, or `.env.local` locally; it's git-ignored):

   ```
   NEXT_PUBLIC_WRITER_MODE=on
   SUPABASE_URL=https://<project>.supabase.co
   SUPABASE_SECRET_KEY=sb_secret_...      # server only, never exposed to the browser
   GITHUB_TOKEN=github_pat_...
   GITHUB_REPO=lucak0909/Enterprise2      # owner/name; must have the same content as main
   GITHUB_BASE_BRANCH=main                # optional, defaults to main
   ```

4. **Deploy twice from the same repo**: one Vercel project with writer mode on (team only) and
   one with it off (the public site we submit).

**Local development without accounts:** leave the Supabase and GitHub variables unset. Comments are
stored in `.data/review.json`, and *Accept* edits your local markdown file directly instead of
opening a PR. Set `REVIEW_STORE=file` to use the same local mode with `next start`.

## Team

See the project planning doc for the full team structure and rubric ownership. Web Lead:
Luca (repo setup, stack choice, code review/merge, hosting).
