begin;
select plan(21);
-- Spec 128: started newsletters stay pinned and counted beyond their sender's 2 newest, by one rule
-- shared by the pinned group, the feed's counts and the alerts count.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'one@example.test'),
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'two@example.test');
insert into public.sources (id, slug, name, homepage_url, domain, paywalled, active) values
  ('10000000-0000-4000-8000-000000000001', 'one', 'Outlet One', 'https://one.test', 'one.test', false, true);
insert into public.newsletter_senders (id, owner_id, address, display_name, detected_as, status) values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 'four@l.test', 'Four Letters', 'other', 'approved'),
  ('50000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000a1', 'one@l.test', 'One Letter', 'other', 'approved'),
  ('50000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-0000000000a2', 'other@l.test', 'Other Reader', 'other', 'approved');
-- Sender 1 has four unread letters (1 is the newest), sender 2 has one, and another reader has one.
insert into public.items (id, platform, external_id, url, title, owner_id, sender_id, published_at) values
  ('30000000-0000-4000-8000-000000000001', 'newsletter', 'a1', 'https://l.test/a1', 'A1', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '1 hour'),
  ('30000000-0000-4000-8000-000000000002', 'newsletter', 'a2', 'https://l.test/a2', 'A2', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '2 hours'),
  ('30000000-0000-4000-8000-000000000003', 'newsletter', 'a3', 'https://l.test/a3', 'A3', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '3 hours'),
  ('30000000-0000-4000-8000-000000000004', 'newsletter', 'a4', 'https://l.test/a4', 'A4', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '4 hours'),
  ('30000000-0000-4000-8000-000000000005', 'newsletter', 'b1', 'https://l.test/b1', 'B1', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000002', now() - interval '5 hours'),
  ('30000000-0000-4000-8000-000000000007', 'newsletter', 'c1', 'https://l.test/c1', 'C1', '00000000-0000-4000-8000-0000000000a2', '50000000-0000-4000-8000-000000000003', now() - interval '1 hour');
insert into public.items (id, platform, external_id, url, title, source_id, published_at) values
  ('30000000-0000-4000-8000-000000000006', 'news', 'n1', 'https://one.test/1', 'Story', '10000000-0000-4000-8000-000000000001', now() - interval '1 hour');

create function pg_temp.pins() returns text language sql as $$
  select coalesce(string_agg(right(p.id::text, 1), ',' order by p.n), '')
  from public.pinned_newsletter_ids() with ordinality as p(id, n);
$$;
create function pg_temp.counted() returns bigint language sql as $$
  select coalesce(sum(unread), 0)::bigint from public.feed_unread_counts() where source_kind = 'newsletter';
$$;

-- Access ----------------------------------------------------------------------------------------
select ok((select relrowsecurity from pg_class where oid = 'public.reader_started_items'::regclass),
  'row-level security is on');
set local role anon;
select throws_ok($$select 1 from public.reader_started_items$$, '42501', null, 'anon cannot read started marks');
select throws_ok($$select public.pinned_newsletter_ids()$$, '42501', null, 'anon cannot ask for pinned newsletters');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select throws_ok($$select public.pinned_newsletters_for('00000000-0000-4000-8000-0000000000a2')$$, '42501', null,
  'a reader cannot ask for someone else''s pinned newsletters');

-- The rule --------------------------------------------------------------------------------------
select is(pg_temp.pins(), '1,2,5', 'before anything is started: each sender''s 2 newest, newest first');
select lives_ok($$insert into public.reader_started_items (owner_id, item_id) values
  ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000004')$$, 'a reader marks their own newsletter started');
select lives_ok($$insert into public.reader_started_items (owner_id, item_id) values
  ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000004') on conflict do nothing$$,
  'marking it again is harmless');
select is(pg_temp.pins(), '1,2,4,5', 'a started newsletter is pinned beyond the 2 newest, in its place');
select is(pg_temp.counted(), 4::bigint, 'and counted');
select throws_ok($$insert into public.reader_started_items (owner_id, item_id) values
  ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000006')$$, '42501', null, 'news cannot be started');
select throws_ok($$insert into public.reader_started_items (owner_id, item_id) values
  ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000007')$$, '42501', null, 'nor another reader''s newsletter');
select throws_ok($$insert into public.reader_started_items (owner_id, item_id) values
  ('00000000-0000-4000-8000-0000000000a2', '30000000-0000-4000-8000-000000000007')$$, '42501', null, 'nor on another reader''s behalf');
select throws_ok($$delete from public.reader_started_items$$, '42501', null, 'a started mark is never removed');

insert into public.reader_item_state (owner_id, item_id) values
  ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000004');
select is(pg_temp.pins(), '1,2,5', 'reading it takes it out of the group');
delete from public.reader_item_state where item_id = '30000000-0000-4000-8000-000000000004';
select is(pg_temp.pins(), '1,2,4,5', 'marking it unread brings it back');
insert into public.reader_hidden_items (owner_id, item_id) values
  ('00000000-0000-4000-8000-0000000000a1', '30000000-0000-4000-8000-000000000004');
select is(pg_temp.pins() || ' ' || pg_temp.counted(), '1,2,5 3', 'hiding it takes it out of the group and the count');
delete from public.reader_hidden_items where item_id = '30000000-0000-4000-8000-000000000004';

-- Another reader sees none of it, and the alerts count agrees with the feed.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a2"}', true);
select is((select count(*) from public.reader_started_items) || ' ' || pg_temp.pins(), '0 7', 'started marks are private');
set local role service_role;
select is(public.alert_unread_count('00000000-0000-4000-8000-0000000000a1'), 4, 'the alerts count uses the same rule');

-- Letters kept from a sender the reader stopped following are neither pinned nor counted.
reset role;
update public.newsletter_senders set status = 'rejected' where id = '50000000-0000-4000-8000-000000000002';
select is(public.alert_unread_count('00000000-0000-4000-8000-0000000000a1'), 3, 'no alert for a sender no longer followed');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select is(pg_temp.pins() || ' ' || pg_temp.counted(), '1,2,4 3', 'the group and the feed count agree');

reset role;
delete from public.items where id = '30000000-0000-4000-8000-000000000004';
select is((select count(*) from public.reader_started_items), 0::bigint, 'deleting a newsletter deletes its mark');

select * from finish();
rollback;
