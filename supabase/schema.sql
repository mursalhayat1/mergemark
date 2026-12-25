-- Mergemark database schema for Supabase (Postgres).
-- Applied to the Supabase project connected through the Vercel Marketplace.
-- All access goes through the server-side service role key, which bypasses RLS;
-- RLS stays enabled with no public policies so the anon key can never read or write.

create table if not exists public.score_snapshots (
  login_lower text primary key,
  login text not null,
  github_id bigint,
  avatar_url text,
  total_found integer not null default 0,
  counted integer not null default 0,
  score numeric,
  tier text,
  prs jsonb not null,
  fetched_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists public.certificates (
  id text primary key,
  login text not null,
  login_lower text not null,
  github_id bigint,
  avatar_url text,
  score numeric,
  tier text,
  counted integer,
  repos integer,
  payload text not null,
  signature text not null,
  key_id text,
  public_key text,
  prs jsonb,
  issue_key text,
  issue_url text,
  specimen boolean not null default false,
  issued_at timestamptz not null default now()
);

create index if not exists certificates_login_lower_issued_at_idx
  on public.certificates (login_lower, issued_at desc);

create index if not exists certificates_specimen_issued_at_idx
  on public.certificates (specimen, issued_at desc);

create index if not exists certificates_issued_at_idx
  on public.certificates (issued_at desc);

alter table public.score_snapshots enable row level security;
alter table public.certificates enable row level security;
