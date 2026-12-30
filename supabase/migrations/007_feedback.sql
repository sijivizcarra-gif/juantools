-- Reports at ideas ng mga naka-log in. Ligtas patakbuhin nang dalawang beses.
begin;
create table if not exists public.feedback (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('problem','idea')),
  message text not null check (char_length(message) between 10 and 1000),
  page text, device text,
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;

create or replace function public.submit_feedback(p_kind text, p_message text, p_page text, p_device text)
returns text language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  perform pg_advisory_xact_lock(hashtext('feedback'));
  delete from feedback where created_at < now() - interval '90 days';
  if (select count(*) from feedback where user_id = auth.uid() and created_at > now() - interval '1 day') >= 5 then return 'daily'; end if;
  if exists (select 1 from feedback where user_id = auth.uid() and message = p_message) then return 'duplicate'; end if;
  if (select count(*) from feedback) >= 5000 then return 'full'; end if;
  insert into feedback (user_id, kind, message, page, device)
  values (auth.uid(), p_kind, p_message, left(p_page, 100), left(p_device, 200));
  return 'ok';
end $$;
revoke all on function public.submit_feedback(text,text,text,text) from public, anon;
grant execute on function public.submit_feedback(text,text,text,text) to authenticated;
commit;
