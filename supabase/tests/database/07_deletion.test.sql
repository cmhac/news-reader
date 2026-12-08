begin;
select plan(10);
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@example.test');
insert into public.newsletter_senders (id, owner_id, address, detected_as, status) values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 'a@l.test', 'other', 'approved'),
  ('50000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000b2', 'b@l.test', 'other', 'approved');
insert into public.items (id, platform, external_id, url, title, owner_id, sender_id) values
  ('30000000-0000-4000-8000-000000000001', 'newsletter', 'm1', 'https://l.test/1', 'A', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001'),
  ('30000000-0000-4000-8000-000000000002', 'newsletter', 'm2', 'https://l.test/2', 'B', '00000000-0000-4000-8000-0000000000b2', '50000000-0000-4000-8000-000000000002');
insert into public.newsletter_bodies (item_id, owner_id, html, size_bytes) values
  ('30000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', '<p>a</p>', 8),
  ('30000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000b2', '<p>b</p>', 8);
insert into public.newsletter_images (item_id, owner_id, storage_path, content_type, size_bytes) values
  ('30000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000a1/x.png', 'image/png', 1);
insert into public.gmail_accounts (owner_id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'a@example.test'), ('00000000-0000-4000-8000-0000000000b2', 'b@example.test');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select public.save_google_refresh_token('tok', array['gmail.readonly']);
select lives_ok($$select public.disconnect_gmail()$$, 'reader disconnects Gmail');
reset role;
select is((select count(*)::int from public.items where owner_id = '00000000-0000-4000-8000-0000000000a1'), 0, 'newsletter items are gone');
select is((select count(*)::int from public.newsletter_bodies where owner_id = '00000000-0000-4000-8000-0000000000a1'), 0, 'bodies are gone');
select is((select count(*)::int from public.storage_cleanup where path like '00000000-0000-4000-8000-0000000000a1/%'), 1, 'images are queued for storage cleanup');
select is((select count(*)::int from public.newsletter_senders where owner_id = '00000000-0000-4000-8000-0000000000a1'), 0, 'senders are gone');
select is((select count(*)::int from public.gmail_accounts where owner_id = '00000000-0000-4000-8000-0000000000a1'), 0, 'account row is gone');
select is((select count(*)::int from public.google_tokens), 0, 'token row is gone');
select is((select count(*)::int from vault.secrets where name like 'google_refresh_token:00000000-0000-4000-8000-0000000000a1%'), 0, 'Vault secret is gone');
select is((select count(*)::int from public.items where owner_id = '00000000-0000-4000-8000-0000000000b2'), 1, 'another reader keeps their mail');

delete from auth.users where id = '00000000-0000-4000-8000-0000000000b2';
select is((select count(*)::int from public.items) + (select count(*)::int from public.newsletter_bodies) + (select count(*)::int from public.newsletter_senders) + (select count(*)::int from public.gmail_accounts), 0, 'deleting a reader deletes everything they own');

select * from finish();
rollback;
