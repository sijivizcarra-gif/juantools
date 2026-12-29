-- Isang row kada item: setting, lesson, note o litrato. hash = 'gone' kapag binura.
create table if not exists public.user_items (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  key text not null check (length(key) <= 300),
  hash text not null check (length(hash) <= 64),
  data text not null check (length(data) <= 3000000),
  primary key (user_id, key)
);
alter table public.user_items enable row level security;
revoke all on public.user_items from anon, authenticated;
grant select, insert, update, delete on public.user_items to authenticated;
drop policy if exists "own items" on public.user_items;
create policy "own items" on public.user_items for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
notify pgrst, 'reload schema';
