begin;
select plan(5);
-- Spec 081: images load by default. There is no per-sender images setting any more; a letter of
-- any approved sender carries its featured pictures in feed_items, and the catch-up list covers
-- every approved sender. The local seed holds fake rows; start empty.
delete from public.items;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'c@example.test');
insert into public.newsletter_senders (id, owner_id, address, display_name, detected_as, status) values
  ('50000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000c1', 'one@l.test', 'One', 'other', 'approved'),
  ('50000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000c1', 'two@l.test', 'Two', 'other', 'approved');
insert into public.items (id, platform, external_id, url, title, owner_id, sender_id, published_at) values
  ('30000000-0000-4000-8000-0000000000c1', 'newsletter', 'c1', 'https://l.test/c1', 'One', '00000000-0000-4000-8000-0000000000c1', '50000000-0000-4000-8000-0000000000c1', now() - interval '1 hour'),
  ('30000000-0000-4000-8000-0000000000c2', 'newsletter', 'c2', 'https://l.test/c2', 'Two', '00000000-0000-4000-8000-0000000000c1', '50000000-0000-4000-8000-0000000000c2', now() - interval '2 hours');
insert into public.newsletter_bodies (item_id, owner_id, html, size_bytes) values
  ('30000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000c1', '<p>1</p>', 8),
  ('30000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000c1', '<p>2</p>', 8);
insert into public.newsletter_featured_images (item_id, owner_id, position, url, width, height) values
  ('30000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000c1', 1, 'https://cdn.l.test/c1.jpg', 1200, 800),
  ('30000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000c1', 1, 'https://cdn.l.test/c2.jpg', 1200, 800);

select hasnt_column('public', 'newsletter_senders', 'always_load_remote_images', 'the per-sender images setting is gone');
select results_eq($$select item_id from public.featured_image_backlog('00000000-0000-4000-8000-0000000000c1', now() - interval '30 days', 10)$$,
  $$values ('30000000-0000-4000-8000-0000000000c1'::uuid), ('30000000-0000-4000-8000-0000000000c2'::uuid)$$,
  'the catch-up list covers every approved sender');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000c1"}', true);
select is((select count(*) from public.feed_items where featured_images is not null), 2::bigint,
  'both approved senders'' letters carry featured pictures');
select is((select featured_images->0->>'url' from public.feed_items where id = '30000000-0000-4000-8000-0000000000c2'),
  'https://cdn.l.test/c2.jpg', 'the second sender''s picture is the one stored for it');
reset role;

-- rejecting a sender removes its letters and so its pictures
update public.newsletter_senders set status = 'rejected' where id = '50000000-0000-4000-8000-0000000000c2';
select is((select count(*) from public.newsletter_featured_images), 1::bigint, 'rejecting a sender removes its pictures');

select * from finish();
rollback;
