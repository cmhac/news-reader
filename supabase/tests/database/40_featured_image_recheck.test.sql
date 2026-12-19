begin;
select plan(8);
-- Spec 111: featured_image_recheck marks recent letters unchecked so the worker's catch-up
-- chooses their featured pictures again. The local seed holds fake rows; start empty.
delete from public.items;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'one@example.test');
insert into public.newsletter_senders (id, owner_id, address, display_name, detected_as, status) values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 'a@l.test', 'A', 'other', 'approved');
insert into public.items (id, platform, external_id, url, title, owner_id, sender_id, published_at) values
  ('30000000-0000-4000-8000-000000000001', 'newsletter', 'm1', 'https://l.test/1', 'Recent checked', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '1 hour'),
  ('30000000-0000-4000-8000-000000000002', 'newsletter', 'm2', 'https://l.test/2', 'Old checked', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '40 days'),
  ('30000000-0000-4000-8000-000000000003', 'newsletter', 'm3', 'https://l.test/3', 'Recent never checked', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '2 hours');
insert into public.newsletter_bodies (item_id, owner_id, html, size_bytes, featured_checked_at) values
  ('30000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', '<p>1</p>', 8, now()),
  ('30000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000a1', '<p>2</p>', 8, now()),
  ('30000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-0000000000a1', '<p>3</p>', 8, null);
insert into public.newsletter_featured_images (item_id, owner_id, position, url, width, height) values
  ('30000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 1, 'https://cdn.l.test/old.jpg', 1200, 800);

select has_function('public', 'featured_image_recheck', array['timestamp with time zone'], 'the function exists');

-- only the service role may call it
select is(has_function_privilege('service_role', 'public.featured_image_recheck(timestamptz)', 'execute'), true, 'service role may run it');
select is(has_function_privilege('authenticated', 'public.featured_image_recheck(timestamptz)', 'execute'), false, 'readers may not');
select is(has_function_privilege('anon', 'public.featured_image_recheck(timestamptz)', 'execute'), false, 'anon may not');

-- recent checked letters are reset, old and never-checked ones are not counted
select is(public.featured_image_recheck(now() - interval '30 days'), 1, 'one recent checked letter was reset');
select results_eq(
  $$select item_id::text from public.newsletter_bodies where featured_checked_at is null order by item_id$$,
  $$values ('30000000-0000-4000-8000-000000000001'), ('30000000-0000-4000-8000-000000000003')$$,
  'recent letters are unchecked, the old one stays checked');

-- running it again changes nothing, and the current picture row stays until the worker replaces it
select is(public.featured_image_recheck(now() - interval '30 days'), 0, 'a second call resets nothing');
select is((select count(*)::integer from public.newsletter_featured_images), 1, 'the current picture row is kept');

select * from finish();
rollback;
