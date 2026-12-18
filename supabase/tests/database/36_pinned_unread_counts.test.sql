begin;
select plan(8);
-- Spec 103 (#192): a newsletter counts as unread only when it is among its sender's 2 newest
-- (not hidden), the same letters the feed's pinned "Unread newsletters" group can hold.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'one@example.test');
insert into public.sources (id, slug, name, homepage_url, domain, paywalled, active) values
  ('10000000-0000-4000-8000-000000000001', 'one', 'Outlet One', 'https://one.test', 'one.test', false, true);
insert into public.reader_sources (owner_id, source_id) values
  ('00000000-0000-4000-8000-0000000000a1', '10000000-0000-4000-8000-000000000001');
insert into public.newsletter_senders (id, owner_id, address, display_name, detected_as, status) values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 'four@l.test', 'Four Letters', 'other', 'approved'),
  ('50000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000a1', 'one@l.test', 'One Letter', 'other', 'approved');
-- Sender 1 has four unread letters (1 is the newest); sender 2 has one. Plus an unread news story.
insert into public.items (id, platform, external_id, url, title, owner_id, sender_id, published_at) values
  ('30000000-0000-4000-8000-000000000001', 'newsletter', 'a1', 'https://l.test/a1', 'A1', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '1 hour'),
  ('30000000-0000-4000-8000-000000000002', 'newsletter', 'a2', 'https://l.test/a2', 'A2', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '2 hours'),
  ('30000000-0000-4000-8000-000000000003', 'newsletter', 'a3', 'https://l.test/a3', 'A3', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '3 hours'),
  ('30000000-0000-4000-8000-000000000004', 'newsletter', 'a4', 'https://l.test/a4', 'A4', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '4 hours'),
  ('30000000-0000-4000-8000-000000000005', 'newsletter', 'b1', 'https://l.test/b1', 'B1', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000002', now() - interval '5 hours');
insert into public.items (id, platform, external_id, url, title, source_id, published_at) values
  ('30000000-0000-4000-8000-000000000006', 'news', 'n1', 'https://one.test/1', 'Story', '10000000-0000-4000-8000-000000000001', now() - interval '1 hour');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);

select is((select unread from public.feed_unread_counts() where sender_id = '50000000-0000-4000-8000-000000000001'), 2::bigint,
  'four unread letters count as the 2 newest');
select is((select unread from public.feed_unread_counts() where sender_id = '50000000-0000-4000-8000-000000000002'), 1::bigint,
  'a sender with one unread letter counts 1');
select is((select total from public.feed_unread_counts() where sender_id = '50000000-0000-4000-8000-000000000001'), 4::bigint,
  'the total still counts every letter');
select is((select sum(unread)::bigint from public.feed_unread_counts() where source_kind = 'newsletter'), 3::bigint,
  'newsletter counts add up to the pinned group size');
select is((select unread from public.feed_unread_counts() where source_kind = 'outlet'), 1::bigint,
  'outlet counts are unchanged');

-- reading the newest does not promote an older letter
insert into public.reader_item_state (owner_id, item_id) values
  ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000001');
select is((select unread from public.feed_unread_counts() where sender_id = '50000000-0000-4000-8000-000000000001'), 1::bigint,
  'reading the newest leaves 1: the second newest; older letters stay uncounted');

-- hiding the second newest lets the third into the 2 newest (hidden letters are not ranked)
insert into public.reader_hidden_items (owner_id, item_id) values
  ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000002');
select is((select unread from public.feed_unread_counts() where sender_id = '50000000-0000-4000-8000-000000000001'), 1::bigint,
  'a hidden letter is not counted and its place goes to the next one');
insert into public.reader_hidden_items (owner_id, item_id) values
  ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000003');
select is((select unread from public.feed_unread_counts() where sender_id = '50000000-0000-4000-8000-000000000001'), 1::bigint,
  'with two hidden, the fourth letter is now one of the 2 newest and counts');

select * from finish();
rollback;
