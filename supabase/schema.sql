-- Review data for the Enterprise2 writer site.
-- Run once in the Supabase SQL editor (Project > SQL Editor > New query).
-- Content text is NOT stored here: it lives in content/*.md in git.

create table if not exists threads (
  id uuid primary key default gen_random_uuid(),
  page text not null,                 -- site route, e.g. /founder/finance-valuation
  file text not null,                 -- repo path of the markdown file
  content_sha text not null,          -- git blob SHA the thread was made against
  label text not null check (label in ('comment', 'suggestion', 'question', 'praise')),
  quote jsonb not null,               -- { exact, prefix, suffix } text anchor
  body text not null default '',
  author_id text not null,            -- id from lib/team.ts
  status text not null default 'open'
    check (status in ('open', 'resolved', 'accepted', 'rejected', 'conflict')),
  ops jsonb,                          -- suggestions only: [{ start, end, original, replacement, before, after }]
  decided_by text,
  pr_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists threads_page_idx on threads (page);

create table if not exists replies (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references threads (id) on delete cascade,
  author_id text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists replies_thread_idx on replies (thread_id);

-- Row level security on with no policies: the browser (anon key) can't read
-- or write anything. Only the site's server routes, using the service-role
-- key, can.
alter table threads enable row level security;
alter table replies enable row level security;
