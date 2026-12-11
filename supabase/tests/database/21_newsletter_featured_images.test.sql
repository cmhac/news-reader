begin;
select plan(24);
-- Spec 044: featured pictures of newsletters. The worker (service role) records picture sizes and
-- each letter's choice; readers see their own choice in feed_items only while the sender always
-- loads images. The local seed holds fake rows; start empty.
delete from public.items;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'one@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'two@example.test');
insert into public.newsletter_senders (id, owner_id, address, display_name, detected_as, status, always_load_remote_images) values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 'always@l.test', 'Always', 'other', 'approved', true),
  ('50000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000a1', 'never@l.test', 'Never', 'other', 'approved', false),
  ('50000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-0000000000a2', 'other@l.test', 'Other', 'other', 'approved', true);
insert into public.items (id, platform, external_id, url, title, owner_id, sender_id, published_at) values
  ('30000000-0000-4000-8000-000000000001', 'newsletter', 'm1', 'https://l.test/1', 'Always new', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '1 hour'),
  ('30000000-0000-4000-8000-000000000002', 'newsletter', 'm2', 'https://l.test/2', 'Never', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000002', now() - interval '2 hours'),
  ('30000000-0000-4000-8000-000000000003', 'newsletter', 'm3', 'https://l.test/3', 'Always old', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '40 days'),
  ('30000000-0000-4000-8000-000000000004', 'newsletter', 'm4', 'https://l.test/4', 'Always mid', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '3 hours'),
  ('30000000-0000-4000-8000-000000000005', 'newsletter', 'm5', 'https://l.test/5', 'Other reader', '00000000-0000-4000-8000-0000000000a2', '50000000-0000-4000-8000-000000000003', now() - interval '1 hour');
insert into public.newsletter_bodies (item_id, owner_id, html, size_bytes) values
  ('30000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', '<p>1</p>', 8),
  ('30000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000a1', '<p>2</p>', 8),
  ('30000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-0000000000a1', '<p>3</p>', 8),
  ('30000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-0000000000a1', '<p>4</p>', 8),
  ('30000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-0000000000a2', '<p>5</p>', 8);
insert into public.newsletter_images (id, item_id, owner_id, storage_path, content_type, size_bytes, width, height) values
  ('60000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 'a1/m1/1', 'image/png', 10, 800, 600);

-- columns and checks
select has_column('public', 'newsletter_images', 'width', 'newsletter_images.width exists');
select has_column('public', 'newsletter_images', 'height', 'newsletter_images.height exists');
select has_column('public', 'newsletter_bodies', 'featured_checked_at', 'newsletter_bodies.featured_checked_at exists');
select throws_ok($$update public.newsletter_images set width = 0 where id = '60000000-0000-4000-8000-000000000001'$$,
  '23514', null, 'a zero width is refused');

select lives_ok($$insert into public.newsletter_featured_images (item_id, owner_id, position, url, width, height) values
  ('30000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 1, 'https://cdn.l.test/hero.jpg', 1200, 800)$$,
  'a url row is accepted');
select lives_ok($$insert into public.newsletter_featured_images (item_id, owner_id, position, image_id, width, height) values
  ('30000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 2, '60000000-0000-4000-8000-000000000001', 1200, 800)$$,
  'a stored-picture row is accepted');
select throws_ok($$insert into public.newsletter_featured_images (item_id, owner_id, position, url, image_id, width, height) values
  ('30000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-0000000000a1', 1, 'https://cdn.l.test/a.jpg', '60000000-0000-4000-8000-000000000001', 1200, 800)$$,
  '23514', null, 'both url and image_id is refused');
select throws_ok($$insert into public.newsletter_featured_images (item_id, owner_id, position, width, height) values
  ('30000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-0000000000a1', 1, 1200, 800)$$,
  '23514', null, 'neither url nor image_id is refused');
select throws_ok($$insert into public.newsletter_featured_images (item_id, owner_id, position, url, width, height) values
  ('30000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-0000000000a1', 1, 'https://cdn.l.test/a.jpg', 1200, 300)$$,
  '23514', null, 'a banner shape wider than 3:1 is refused');
select throws_ok($$insert into public.newsletter_featured_images (item_id, owner_id, position, url, width, height) values
  ('30000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-0000000000a1', 4, 'https://cdn.l.test/a.jpg', 1200, 800)$$,
  '23514', null, 'a fourth position is refused');
select throws_ok($$insert into public.newsletter_featured_images (item_id, owner_id, position, url, width, height) values
  ('30000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 1, 'https://cdn.l.test/b.jpg', 1200, 800)$$,
  '23505', null, 'one row per position');
insert into public.newsletter_featured_images (item_id, owner_id, position, url, width, height) values
  ('30000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000a1', 1, 'https://cdn.l.test/never.jpg', 1200, 800),
  ('30000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-0000000000a2', 1, 'https://cdn.l.test/other.jpg', 1200, 800);

-- the worker's catch-up list
update public.newsletter_bodies set featured_checked_at = now() where item_id = '30000000-0000-4000-8000-000000000001';
select results_eq($$select item_id from public.featured_image_backlog('00000000-0000-4000-8000-0000000000a1', now() - interval '30 days', 10)$$,
  $$values ('30000000-0000-4000-8000-000000000004'::uuid)$$,
  'only unchecked letters from always-load senders within the window, newest first');
select is((select count(*) from public.featured_image_backlog('00000000-0000-4000-8000-0000000000a1', now() - interval '60 days', 1)),
  1::bigint, 'the limit holds');
select is((select prosecdef from pg_proc where proname = 'featured_image_backlog'), true, 'featured_image_backlog is security definer');

-- readers
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select throws_ok($$select * from public.featured_image_backlog('00000000-0000-4000-8000-0000000000a1', now(), 1)$$,
  '42501', null, 'readers cannot call the catch-up list');
select is((select count(*) from public.newsletter_featured_images), 3::bigint, 'a reader sees only their own rows');
select throws_ok($$insert into public.newsletter_featured_images (item_id, owner_id, position, url, width, height) values
  ('30000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-0000000000a1', 1, 'https://cdn.l.test/a.jpg', 1200, 800)$$,
  '42501', null, 'readers cannot write rows');
select has_column('public', 'feed_items', 'featured_images', 'feed_items.featured_images exists');
select is((select featured_images from public.feed_items where id = '30000000-0000-4000-8000-000000000001'),
  '[{"url": "https://cdn.l.test/hero.jpg", "storage_path": null, "width": 1200, "height": 800},
    {"url": null, "storage_path": "a1/m1/1", "width": 1200, "height": 800}]'::jsonb,
  'an always-load sender''s letter carries its pictures in order, stored ones by path');
select is((select featured_images from public.feed_items where id = '30000000-0000-4000-8000-000000000002'),
  null, 'a sender not set to always load images shows no pictures');
select is((select featured_images from public.feed_items where id = '30000000-0000-4000-8000-000000000004'),
  null, 'a letter without a choice has none');
reset role;

-- switching the setting off hides them at once
update public.newsletter_senders set always_load_remote_images = false where id = '50000000-0000-4000-8000-000000000001';
set local role authenticated;
select is((select featured_images from public.feed_items where id = '30000000-0000-4000-8000-000000000001'),
  null, 'switching always-load off hides the pictures');
reset role;

-- deletion cascades
delete from public.newsletter_images where id = '60000000-0000-4000-8000-000000000001';
select is((select count(*) from public.newsletter_featured_images where item_id = '30000000-0000-4000-8000-000000000001'),
  1::bigint, 'deleting a stored picture removes its row');
delete from public.items where id = '30000000-0000-4000-8000-000000000001';
select is((select count(*) from public.newsletter_featured_images where item_id = '30000000-0000-4000-8000-000000000001'),
  0::bigint, 'deleting the letter removes its rows');

select * from finish();
rollback;
