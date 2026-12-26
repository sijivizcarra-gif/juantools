create table if not exists public.auth_throttle (
  key text primary key,
  hits int not null,
  expires_at timestamptz not null
);
alter table public.auth_throttle enable row level security;
revoke all on public.auth_throttle from anon, authenticated;

create or replace function public.auth_throttle(p_key text, p_max int, p_seconds int)
returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  delete from auth_throttle where expires_at < now(); -- para hindi mapuno
  insert into auth_throttle as t values (p_key, 1, now() + make_interval(secs => p_seconds))
  on conflict (key) do update set hits = t.hits + 1
  returning hits into n;
  return n <= p_max;
end $$;
revoke all on function public.auth_throttle(text, int, int) from public;
grant execute on function public.auth_throttle(text, int, int) to anon;
