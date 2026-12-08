begin;
select plan(17);
-- The local seed holds fake rows; these tests run on an empty database inside the transaction.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@example.test');
insert into public.newsletter_senders (id, owner_id, address, detected_as, status) values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 'ok@letter.test', 'substack', 'approved'),
  ('50000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000a1', 'new@letter.test', 'other', 'pending'),
  ('50000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-0000000000b2', 'b@letter.test', 'other', 'approved');

-- only approved senders of the same reader become items
select lives_ok($$insert into public.items (id, platform, external_id, url, title, owner_id, sender_id) values ('30000000-0000-4000-8000-000000000001','newsletter','m1','https://letter.test/1','Issue 1','00000000-0000-4000-8000-0000000000a1','50000000-0000-4000-8000-000000000001')$$, 'approved sender can produce an item');
select throws_ok($$insert into public.items (platform, external_id, url, title, owner_id, sender_id) values ('newsletter','m2','https://letter.test/2','Pending','00000000-0000-4000-8000-0000000000a1','50000000-0000-4000-8000-000000000002')$$, '23514', null, 'pending sender cannot produce an item');
select throws_ok($$insert into public.items (platform, external_id, url, title, owner_id, sender_id) values ('newsletter','m3','https://letter.test/3','Other reader','00000000-0000-4000-8000-0000000000a1','50000000-0000-4000-8000-000000000003')$$, '23514', null, 'sender of another reader is refused');
insert into public.newsletter_bodies (item_id, owner_id, html, size_bytes) values ('30000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-0000000000a1','<p>hi</p>',9);
insert into public.newsletter_images (id, item_id, owner_id, storage_path, content_type, size_bytes)
  values ('60000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000a1/1.png','image/png',10);

-- privacy
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b2"}', true);
select is((select count(*)::int from public.items where platform = 'newsletter'), 0, 'other reader cannot see the newsletter item');
select is((select count(*)::int from public.newsletter_bodies), 0, 'other reader cannot see the body');
select is((select count(*)::int from public.newsletter_images), 0, 'other reader cannot see images');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select is((select count(*)::int from public.newsletter_bodies), 1, 'owner reads the body');
select throws_ok($$delete from public.newsletter_bodies$$, '42501', null, 'owner cannot delete bodies directly');
reset role;

-- rejecting a sender deletes its mail and queues image cleanup
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
update public.newsletter_senders set status = 'rejected' where id = '50000000-0000-4000-8000-000000000001';
reset role;
select is((select count(*)::int from public.items where sender_id = '50000000-0000-4000-8000-000000000001'), 0, 'rejecting removes that sender''s items');
select is((select count(*)::int from public.newsletter_bodies), 0, 'and their bodies');
select is((select count(*)::int from public.storage_cleanup where path = '00000000-0000-4000-8000-0000000000a1/1.png'), 1, 'and queues the image for storage cleanup');
select isnt((select decided_at from public.newsletter_senders where id = '50000000-0000-4000-8000-000000000001'), null, 'decision time is recorded');

-- Vault token round trip
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select lives_ok($$select public.save_google_refresh_token('refresh-1', array['gmail.readonly'])$$, 'owner saves a refresh token');
select lives_ok($$select public.save_google_refresh_token('refresh-2', array['gmail.readonly'])$$, 'and replaces it');
select throws_ok($$select public.get_google_refresh_token('00000000-0000-4000-8000-0000000000a1')$$, '42501', null, 'readers cannot read the token back');
reset role;
select is(public.get_google_refresh_token('00000000-0000-4000-8000-0000000000a1'), 'refresh-2', 'the service reads the newest token');
select is((select count(*)::int from vault.secrets where name like 'google_refresh_token:00000000-0000-4000-8000-0000000000a1%'), 1, 'the old secret is gone');

select * from finish();
rollback;
