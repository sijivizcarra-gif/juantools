-- Run once in the Supabase SQL editor. Replace PASTE_PUSH_CRON_SECRET with your own value.
-- Do not commit the file with the real value.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('juantools-push', '* * * * *', $$
  select net.http_post(
    url := 'https://juantools.vercel.app/api/push',
    headers := jsonb_build_object('x-cron-secret', 'PASTE_PUSH_CRON_SECRET'),
    body := '{}'::jsonb
  );
$$);
