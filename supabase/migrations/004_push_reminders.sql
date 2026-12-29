create table if not exists public.push_reminders (
  endpoint text not null,
  due_at timestamptz not null,
  primary key (endpoint, due_at)
);
create index if not exists push_reminders_due on public.push_reminders (due_at);
-- No policies: only the server (service role) can read or write.
alter table public.push_reminders enable row level security;
revoke all on public.push_reminders from anon, authenticated;
