create table public."FHQ_reports" (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  device_id text not null,
  reply text not null default '',
  note text not null default ''
);
alter table public."FHQ_reports" enable row level security;
revoke all on public."FHQ_reports" from anon, authenticated;
