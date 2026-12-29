-- Binubura ang mga litratong na-upload na sa server. Ang files sa phone ay hindi nagagalaw.
-- Bilang muna: select count(*) from public.user_items where key like 'asset:%';
delete from public.user_items where key like 'asset:%';
