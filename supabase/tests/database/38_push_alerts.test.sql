begin;
select plan(47);
-- Spec 102 (#187): alert choices, devices, the unread count and who is due.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'one@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'two@example.test');
insert into public.sources (id, slug, name, homepage_url, domain, paywalled, active) values
  ('10000000-0000-4000-8000-000000000001', 'one', 'Outlet One', 'https://one.test', 'one.test', false, true);
insert into public.reader_sources (owner_id, source_id) values
  ('00000000-0000-4000-8000-0000000000a1', '10000000-0000-4000-8000-000000000001');
insert into public.newsletter_senders (id, owner_id, address, display_name, detected_as, status) values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 'three@l.test', 'Three', 'other', 'approved'),
  ('50000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000a1', 'one@l.test', 'One', 'other', 'approved');
-- Reader 1: sender 1 has three unread letters (2 count), sender 2 has one; plus an unread story.
insert into public.items (id, platform, external_id, url, title, owner_id, sender_id, published_at) values
  ('30000000-0000-4000-8000-000000000001', 'newsletter', 'a1', 'https://l.test/a1', 'A1', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '1 hour'),
  ('30000000-0000-4000-8000-000000000002', 'newsletter', 'a2', 'https://l.test/a2', 'A2', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '2 hours'),
  ('30000000-0000-4000-8000-000000000003', 'newsletter', 'a3', 'https://l.test/a3', 'A3', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', now() - interval '3 hours'),
  ('30000000-0000-4000-8000-000000000004', 'newsletter', 'b1', 'https://l.test/b1', 'B1', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000002', now() - interval '4 hours');
insert into public.items (id, platform, external_id, url, title, source_id, published_at) values
  ('30000000-0000-4000-8000-000000000005', 'news', 'n1', 'https://one.test/1', 'Story', '10000000-0000-4000-8000-000000000001', now() - interval '1 hour');

-- Structure ----------------------------------------------------------------------------------
select has_table('public', 'reader_alerts', 'reader_alerts exists');
select has_table('public', 'alert_devices', 'alert_devices exists');
select ok((select relrowsecurity from pg_class where oid = 'public.reader_alerts'::regclass), 'reader_alerts has RLS');
select ok((select relrowsecurity from pg_class where oid = 'public.alert_devices'::regclass), 'alert_devices has RLS');

-- Reader 1, signed in -----------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);

select is((select count(*) from public.reader_alerts), 0::bigint, 'no row before any choice: defaults');
select throws_ok($$insert into public.reader_alerts (owner_id) values ('00000000-0000-4000-8000-0000000000a1')$$,
  '42501', null, 'no direct insert into reader_alerts');
select throws_ok($$select public.set_alerts(true, 'hourly', '08:00', false, 'UTC')$$, '22023', null, 'unknown frequency refused');
select throws_ok($$select public.set_alerts(true, 'daily', '08:00', false, 'Mars/Olympus')$$, '22023', null, 'unknown time zone refused');
select throws_ok($$select public.set_alerts(true, 'daily', null, false, 'UTC')$$, '22023', null, 'missing daily time refused');

select lives_ok($$select public.set_alerts(true, 'arrival', '08:00', false, 'America/New_York')$$, 'set_alerts saves');
select is((select answered_at from public.reader_alerts), null, 'set_alerts does not answer the ask');
select lives_ok($$select public.answer_alerts(false, 'arrival', '08:00', false, 'America/New_York')$$, 'Not now is an answer');
select isnt((select answered_at from public.reader_alerts), null, 'answered_at is set');
create temporary table first_answer on commit drop as select answered_at from public.reader_alerts;
grant select on first_answer to authenticated;
select lives_ok($$select public.answer_alerts(true, 'daily', '07:30', true, 'America/New_York')$$, 'answering again saves the choice');
select is((select answered_at from public.reader_alerts), (select answered_at from first_answer), 'answered_at is kept once');
select is((select (alerts_on, frequency, daily_time, badge_on) from public.reader_alerts)::text,
  '(t,daily,07:30:00,t)', 'the latest choice is saved');

-- Devices
select throws_ok($$select public.register_alert_device('short', 'web', 'https://p.test/1', 'k', 'a')$$, '22023', null, 'short device key refused');
select throws_ok($$select public.register_alert_device('device-key-web-0001', 'ios', 'https://p.test/1', 'k', 'a')$$, '22023', null, 'unknown platform refused');
select throws_ok($$select public.register_alert_device('device-key-web-0001', 'web', 'https://p.test/1', null, null)$$, '22023', null, 'web needs its keys');
select throws_ok($$select public.register_alert_device('device-key-desk-001', 'desktop', 'https://p.test/1', null, null)$$, '22023', null, 'desktop has no address');
select lives_ok($$select public.register_alert_device('device-key-web-0001', 'web', 'https://p.test/1', 'k', 'a')$$, 'web device registered');
select lives_ok($$select public.register_alert_device('device-key-and-0001', 'android', 'fcm-token-1', null, null)$$, 'android device registered');
select is((select count(*) from public.alert_devices), 2::bigint, 'reader sees their two devices');
select throws_ok($$delete from public.alert_devices$$, '42501', null, 'no direct delete');

reset role;
update public.alert_devices set failed_at = now() where device_key = 'device-key-web-0001';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select lives_ok($$select public.register_alert_device('device-key-web-0001', 'web', 'https://p.test/1', 'k2', 'a2')$$, 'registering again');
select is((select failed_at from public.alert_devices where device_key = 'device-key-web-0001'), null, 'registering again clears failed_at');

-- Reader 2 cannot see reader 1, and takes over a shared endpoint
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b2"}', true);
select is((select count(*) from public.reader_alerts), 0::bigint, 'another reader sees no choices');
select is((select count(*) from public.alert_devices), 0::bigint, 'another reader sees no devices');
select lives_ok($$select public.register_alert_device('device-key-two-0001', 'web', 'https://p.test/1', 'k', 'a')$$, 'same endpoint, other account');
select is((select count(*) from public.alert_devices), 1::bigint, 'the endpoint moved to the new account');
select lives_ok($$select public.remove_alert_device('device-key-two-0001')$$, 'remove_alert_device');
select is((select count(*) from public.alert_devices), 0::bigint, 'device removed');
select throws_ok($$select public.alerts_due()$$, '42501', null, 'worker functions refused to readers');
select throws_ok($$select public.alert_unread_count('00000000-0000-4000-8000-0000000000a1')$$, '42501', null, 'unread count refused to readers');

-- The unread count matches the feed ---------------------------------------------------------
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
create temporary table feed_count on commit drop as
  select sum(unread)::integer as n from public.feed_unread_counts() where source_kind = 'newsletter';
reset role;
select is(public.alert_unread_count('00000000-0000-4000-8000-0000000000a1'), (select n from feed_count),
  'alert count equals the feed newsletter count (2 newest per sender, news never counted)');
select is(public.alert_unread_count('00000000-0000-4000-8000-0000000000a1'), 3, 'three unread newsletters');

-- Who is due ---------------------------------------------------------------------------------
-- Reader 1 now: daily at 07:30 New York; android device only (web moved away). Use arrival.
update public.reader_alerts set frequency = 'arrival', last_alert_at = null;
select is((select unread from public.alerts_due()), 3, 'as they arrive: due with the count');
update public.reader_alerts set last_alert_at = now() - interval '30 minutes';
select is((select count(*) from public.alerts_due()), 0::bigint, 'not twice within the hour');
update public.reader_alerts set last_alert_at = now() + interval '1 minute';
select is((select count(*) from public.alerts_due(now() + interval '2 hours')), 0::bigint, 'nothing new since the last alert: no alert');
update public.reader_alerts set last_alert_at = null;
update public.alert_devices set failed_at = now();
select is((select count(*) from public.alerts_due()), 0::bigint, 'only failed devices: not due');
update public.alert_devices set failed_at = null;

-- Fixed times: a few times a day in UTC, checked at 13:05 and 15:00.
update public.reader_alerts set frequency = 'few', time_zone = 'UTC', last_alert_at = '2000-01-01';
select is((select count(*) from public.alerts_due(date_trunc('day', now()) + interval '13 hours 5 minutes')), 1::bigint,
  'few: due just after the 13:00 slot');
select is((select count(*) from public.alerts_due(date_trunc('day', now()) + interval '15 hours')), 0::bigint,
  'few: not due between slots');

-- Zero unread, alerts off
insert into public.reader_item_state (owner_id, item_id)
  select '00000000-0000-4000-8000-0000000000a1', id from public.items where platform = 'newsletter';
update public.reader_alerts set frequency = 'arrival', last_alert_at = null;
select is((select count(*) from public.alerts_due()), 0::bigint, 'zero unread: not due');

-- record_alert, failed device, delete cascade, setup step 5
select lives_ok($$select public.record_alert('00000000-0000-4000-8000-0000000000a1', 2, now())$$, 'record_alert');
select is((select last_alert_count from public.reader_alerts), 2, 'last alert count saved');
delete from auth.users where id = '00000000-0000-4000-8000-0000000000a1';
select is((select count(*) from public.reader_alerts) + (select count(*) from public.alert_devices), 0::bigint,
  'deleting the account deletes choices and devices');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000b2"}', true);
select lives_ok($$select public.set_onboarding('in_progress', 5::smallint)$$, 'setup step 5 accepted');

select * from finish();
rollback;
