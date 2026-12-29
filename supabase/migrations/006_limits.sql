-- Limits sa sync storage at push reminders. Ligtas patakbuhin nang dalawang beses.
begin;
create or replace function public.check_user_items() returns trigger language plpgsql set search_path = public as $$
begin
  if new.key like 'asset:%' then raise exception 'files are not synced'; end if;
  if coalesce((select sum(octet_length(data)) from public.user_items where user_id = new.user_id and key <> new.key and key not like 'asset:%'), 0)
     + octet_length(new.data) > 5242880 then raise exception 'storage full'; end if;
  return new;
end $$;
drop trigger if exists user_items_limits on public.user_items;
create trigger user_items_limits before insert or update on public.user_items for each row execute function public.check_user_items();

create or replace function public.check_push_total() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.push_reminders) > 20000 then raise exception 'reminder table is full'; end if;
  return null;
end $$;
drop trigger if exists push_reminders_limit on public.push_reminders;
create trigger push_reminders_limit after insert on public.push_reminders for each statement execute function public.check_push_total();
grant execute on function public.auth_throttle(text, int, int) to service_role;
commit;
