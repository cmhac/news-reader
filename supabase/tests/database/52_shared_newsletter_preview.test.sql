begin;
select plan(17);
-- Spec 145 (#267): shared_newsletter_preview gives the preview page the cleaned sender name, subject and
-- an allowed remote featured picture, and nothing for a link that is off, unknown or malformed.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'Reader.One@Example.test');
insert into public.newsletter_senders (id, owner_id, address, display_name, detected_as, status) values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 'brief@l.test', 'The Brief', 'other', 'approved');
insert into public.items (id, platform, external_id, url, title, owner_id, sender_id, published_at) values
  ('30000000-0000-4000-8000-000000000002', 'newsletter', 'm1', 'https://mail.test/1', 'Hi reader.one@example.test', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now()),
  ('30000000-0000-4000-8000-000000000003', 'newsletter', 'm2', 'https://mail.test/2', 'Plain subject', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now()),
  ('30000000-0000-4000-8000-000000000004', 'newsletter', 'm3', 'https://mail.test/3', 'Private picture', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now()),
  ('30000000-0000-4000-8000-000000000005', 'newsletter', 'm4', 'https://mail.test/4', 'Personal picture', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now());
insert into public.newsletter_bodies (item_id, owner_id, html, size_bytes)
select id, '00000000-0000-4000-8000-0000000000a1', '<p>body</p>', 11 from public.items;
insert into public.newsletter_images (id, item_id, owner_id, storage_path, content_type, size_bytes, width, height) values
  ('60000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-0000000000a1', 'a/b.png', 'image/png', 10, 900, 500);
insert into public.newsletter_featured_images (item_id, owner_id, position, url, image_id, width, height) values
  ('30000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000a1', 1, 'https://img.test/lead.png', null, 900, 500),
  ('30000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-0000000000a1', 1, null, '60000000-0000-4000-8000-000000000001', 900, 500),
  ('30000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-0000000000a1', 1, 'https://img.test/p.png?e=reader.one%40example.test', null, 900, 500);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
create temporary table t_tok on commit drop as
  select i.id, public.share_newsletter(i.id) as token from public.items i;
grant select on t_tok to anon;

select has_function('public', 'shared_newsletter_preview', array['text'], 'shared_newsletter_preview exists');

set local role anon;
select is((select count(*) from public.shared_newsletter_preview((select token from t_tok where id = '30000000-0000-4000-8000-000000000002'))), 1::bigint, 'a live link returns one row');
select is((select sender_name from public.shared_newsletter_preview((select token from t_tok where id = '30000000-0000-4000-8000-000000000002'))), 'The Brief', 'the sender name is returned');
select is((select subject from public.shared_newsletter_preview((select token from t_tok where id = '30000000-0000-4000-8000-000000000002'))), 'Hi a reader', 'the subject loses the reader''s address');
select is((select image_url from public.shared_newsletter_preview((select token from t_tok where id = '30000000-0000-4000-8000-000000000002'))), 'https://img.test/lead.png', 'a remote featured picture is returned');
select is((select image_url from public.shared_newsletter_preview((select token from t_tok where id = '30000000-0000-4000-8000-000000000003'))), null, 'no featured picture gives none');
select is((select subject from public.shared_newsletter_preview((select token from t_tok where id = '30000000-0000-4000-8000-000000000003'))), 'Plain subject', 'a plain subject is unchanged');
select is((select image_url from public.shared_newsletter_preview((select token from t_tok where id = '30000000-0000-4000-8000-000000000004'))), null, 'a privately stored picture is never offered');
select is((select count(*) from public.shared_newsletter_preview((select token from t_tok where id = '30000000-0000-4000-8000-000000000004'))), 1::bigint, 'the letter still previews as text');
select is((select image_url from public.shared_newsletter_preview((select token from t_tok where id = '30000000-0000-4000-8000-000000000005'))), null, 'a picture address carrying the reader''s address is not offered');
select is((select count(*) from public.shared_newsletter_preview(repeat('0', 64))), 0::bigint, 'an unknown token returns nothing');
select is((select count(*) from public.shared_newsletter_preview('not-a-token')), 0::bigint, 'a malformed token returns nothing');
select is((select count(*) from public.shared_newsletter_preview(null)), 0::bigint, 'a missing token returns nothing');
select throws_ok($$select public.clean_shared_newsletter('x', array['a@b.test'])$$, '42501', null, 'the cleaner is still not callable by visitors');

-- a link turned off previews nothing, and so does a deleted body
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
delete from public.newsletter_shares where item_id = '30000000-0000-4000-8000-000000000002';
set local role anon;
select is((select count(*) from public.shared_newsletter_preview((select token from t_tok where id = '30000000-0000-4000-8000-000000000002'))), 0::bigint, 'a turned-off link returns nothing');
reset role;
delete from public.newsletter_bodies where item_id = '30000000-0000-4000-8000-000000000003';
set local role anon;
select is((select count(*) from public.shared_newsletter_preview((select token from t_tok where id = '30000000-0000-4000-8000-000000000003'))), 0::bigint, 'a deleted body returns nothing');
select is((select count(*) from public.shared_newsletter_preview((select token from t_tok where id = '30000000-0000-4000-8000-000000000005'))), 1::bigint, 'other links still work');
reset role;
select * from finish();
rollback;
