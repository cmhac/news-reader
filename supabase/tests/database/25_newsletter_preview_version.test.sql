begin;
select plan(9);
-- Spec 060: newsletter_bodies.preview_version records which version of the Gmail worker's preview
-- rules produced the letter's feed preview; null = made before spec 060. The local seed holds fake
-- rows; start empty.
delete from public.items;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'one@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'two@example.test');
insert into public.newsletter_senders (id, owner_id, address, display_name, detected_as, status) values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 'one@l.test', 'One', 'other', 'approved'),
  ('50000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000a2', 'two@l.test', 'Two', 'other', 'approved');
insert into public.items (id, platform, external_id, url, title, owner_id, sender_id, published_at) values
  ('30000000-0000-4000-8000-000000000001', 'newsletter', 'm1', 'https://l.test/1', 'One', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now()),
  ('30000000-0000-4000-8000-000000000002', 'newsletter', 'm2', 'https://l.test/2', 'Two', '00000000-0000-4000-8000-0000000000a2', '50000000-0000-4000-8000-000000000002', now());
insert into public.newsletter_bodies (item_id, owner_id, html, size_bytes) values
  ('30000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', '<p>1</p>', 8);
insert into public.newsletter_bodies (item_id, owner_id, html, size_bytes, preview_version) values
  ('30000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000a2', '<p>2</p>', 8, 1);

select has_column('public', 'newsletter_bodies', 'preview_version', 'newsletter_bodies.preview_version exists');
select col_type_is('public', 'newsletter_bodies', 'preview_version', 'smallint', 'preview_version is a smallint');
select col_is_null('public', 'newsletter_bodies', 'preview_version', 'preview_version may be null');
select is((select preview_version from public.newsletter_bodies where item_id = '30000000-0000-4000-8000-000000000001'),
  null::smallint, 'a body stored without a version stays null');
select throws_ok($$update public.newsletter_bodies set preview_version = 0 where item_id = '30000000-0000-4000-8000-000000000001'$$,
  '23514', null, 'version 0 is refused');
select lives_ok($$update public.newsletter_bodies set preview_version = 2 where item_id = '30000000-0000-4000-8000-000000000001'$$,
  'a newer version is accepted');
select has_index('public', 'newsletter_bodies', 'newsletter_bodies_preview_idx', 'the backlog index exists');

-- readers still see only their own bodies
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select is((select count(*)::int from public.newsletter_bodies), 1, 'a reader sees only their own body');
select is((select preview_version from public.newsletter_bodies), 2::smallint, 'and its version');
reset role;

select * from finish();
rollback;
