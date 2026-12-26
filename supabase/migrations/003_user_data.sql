create table if not exists public.user_data (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data text not null check (length(data) <= 100000),
  version int not null default 1,
  updated_at timestamptz not null default now()
);
alter table public.user_data enable row level security;
revoke all on public.user_data from anon, authenticated;
grant select, insert, update on public.user_data to authenticated;
drop policy if exists "own data" on public.user_data;
create policy "own data" on public.user_data for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Bagong version ang ibabalik; -1 kapag luma na ang hawak ng device.
create or replace function public.save_data(p_data text, p_version int)
returns int language plpgsql security invoker set search_path = public as $$
declare v int;
begin
  if p_version = 0 then
    insert into user_data (user_id, data) values (auth.uid(), p_data)
    on conflict (user_id) do nothing returning version into v;
  else
    update user_data set data = p_data, version = version + 1, updated_at = now()
    where user_id = auth.uid() and version = p_version returning version into v;
  end if;
  return coalesce(v, -1);
end $$;
revoke all on function public.save_data(text, int) from public;
grant execute on function public.save_data(text, int) to authenticated;
