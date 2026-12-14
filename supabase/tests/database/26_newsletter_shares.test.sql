begin;
select plan(41);
-- Spec 057 (#107): public links to single newsletters. newsletter_shares is owner-only; share_newsletter
-- makes one live link per newsletter; shared_newsletter is the only public read path and serves a copy
-- cleaned on the server (addresses, personal links, footer and tracking pixels removed); links go with
-- their newsletter by cascade.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'Reader.One@Example.test'),
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'two@example.test');
insert into public.gmail_accounts (owner_id, email) values
  ('00000000-0000-4000-8000-0000000000a1', 'reader.gmail@gmail.test');
insert into public.sources (id, slug, name, homepage_url, domain, paywalled, active) values
  ('10000000-0000-4000-8000-000000000001', 'one', 'Outlet One', 'https://one.test', 'one.test', false, true);
insert into public.newsletter_senders (id, owner_id, address, display_name, detected_as, status) values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 'brief@l.test', 'The Brief', 'other', 'approved'),
  ('50000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000a1', 'other@l.test', null, 'other', 'approved'),
  ('50000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-0000000000a2', 'brief@l.test', 'The Brief', 'other', 'approved');
insert into public.items (id, platform, external_id, url, title, source_id, published_at) values
  ('30000000-0000-4000-8000-000000000001', 'news', 'n1', 'https://one.test/1', 'News', '10000000-0000-4000-8000-000000000001', now());
insert into public.items (id, platform, external_id, url, title, owner_id, sender_id, published_at) values
  ('30000000-0000-4000-8000-000000000002', 'newsletter', 'm1', 'https://mail.test/1', 'Hi reader.one@example.test', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000001', '2026-12-12T12:00:00Z'),
  ('30000000-0000-4000-8000-000000000003', 'newsletter', 'm2', 'https://mail.test/2', 'Second', '00000000-0000-4000-8000-0000000000a1', '50000000-0000-4000-8000-000000000002', now()),
  ('30000000-0000-4000-8000-000000000004', 'newsletter', 'm3', 'https://mail.test/3', 'Theirs', '00000000-0000-4000-8000-0000000000a2', '50000000-0000-4000-8000-000000000003', now());
insert into public.newsletter_bodies (item_id, owner_id, html, size_bytes) values
  ('30000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000a1',
   '<p>Story for reader.one@example.test and READER.GMAIL@gmail.test, see <a href="https://news.test/story">the story</a>.</p>'
   || '<p><a href="https://l.test/r?e=reader.one%40example.test">your link</a> <a href="https://l.test/web">View in browser</a> <a href="https://l.test/fwd">Forward to a friend</a></p>'
   || '<p>More reporting here so the footer starts late in the letter, well past the forty percent mark of the whole body.</p>'
   || '<img src="https://t.test/open.gif" width="1" height="1"><img src="https://img.test/a.png" width="600">'
   || '<p>Even more reporting here to make the body long enough, with another <a href="https://news.test/two">story link</a>.</p>'
   || '<table><tr><td>Last story</td></tr><tr><td>You get this because you signed up. <a href="https://l.test/unsub?u=1">Unsubscribe</a> 123 Main St</td></tr></table>'
   , 100),
  ('30000000-0000-4000-8000-000000000004', '00000000-0000-4000-8000-0000000000a2', '<p>theirs</p>', 12);

-- the table
select has_table('public', 'newsletter_shares', 'newsletter_shares exists');
select col_is_pk('public', 'newsletter_shares', 'token', 'the token is the key');
select is((select relrowsecurity from pg_class where oid = 'public.newsletter_shares'::regclass), true, 'row-level security is on');
select has_function('public', 'share_newsletter', array['uuid'], 'share_newsletter exists');
select has_function('public', 'shared_newsletter', array['text'], 'shared_newsletter exists');

set local role anon;
select throws_ok($$select count(*) from public.newsletter_shares$$, '42501', null, 'anon cannot read the links table');
select throws_ok($$select public.share_newsletter('30000000-0000-4000-8000-000000000002')$$, '42501', null, 'anon cannot make a link');
select throws_ok($$select public.clean_shared_newsletter('<p>x</p>', array['a@b.test'])$$, '42501', null, 'anon cannot call the cleaner');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select throws_ok($$insert into public.newsletter_shares (item_id, owner_id) values
  ('30000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000a1')$$, '42501', null, 'readers cannot insert links directly');
select throws_ok($$select public.share_newsletter('30000000-0000-4000-8000-000000000001')$$, '42501', null, 'a news item cannot be shared this way');
select throws_ok($$select public.share_newsletter('30000000-0000-4000-8000-000000000004')$$, '42501', null, 'another reader''s newsletter cannot be shared');
select throws_ok($$select public.share_newsletter('30000000-0000-4000-8000-0000000000ff')$$, '42501', null, 'a missing item gives the same answer');

create temporary table t_tok on commit drop as select public.share_newsletter('30000000-0000-4000-8000-000000000002') as token;
grant select on t_tok to anon;
select matches((select token from t_tok), '^[0-9a-f]{64}$', 'a link token is 64 hex characters');
select is(public.share_newsletter('30000000-0000-4000-8000-000000000002'), (select token from t_tok), 'sharing again returns the same live link');
select isnt(public.share_newsletter('30000000-0000-4000-8000-000000000003'), (select token from t_tok), 'another newsletter gets its own link');
select is((select count(*) from public.newsletter_shares), 2::bigint, 'the owner sees their two links');
select throws_ok($$update public.newsletter_shares set created_at = now()$$, '42501', null, 'links cannot be updated');

-- the public page reads one cleaned newsletter
set local role anon;
select is((select count(*) from public.shared_newsletter((select token from t_tok))), 1::bigint, 'a valid token returns one newsletter');
select is((select sender_name from public.shared_newsletter((select token from t_tok))), 'The Brief', 'the sender name is shown');
select is((select sent_at from public.shared_newsletter((select token from t_tok))), '2026-12-12T12:00:00Z'::timestamptz, 'the date is shown');
select is((select subject from public.shared_newsletter((select token from t_tok))), 'Hi a reader', 'the subject loses the reader''s address');
create temporary table t_page on commit drop as select html from public.shared_newsletter((select token from t_tok));
select ok((select html from t_page) not ilike '%reader.one%', 'the sign-in address is gone');
select ok((select html from t_page) not ilike '%reader.gmail%', 'the Gmail address is gone');
select ok((select html from t_page) like '%Story for a reader and a reader%', 'addresses in the text become "a reader"');
select ok((select html from t_page) like '%<a href="https://news.test/story">the story</a>%', 'ordinary links stay');
select ok((select html from t_page) like '%story link%', 'ordinary links late in the letter stay');
select ok((select html from t_page) not like '%your link%', 'a link carrying the address goes, with its text');
select ok((select html from t_page) not ilike '%view in browser%', 'view in browser goes');
select ok((select html from t_page) not ilike '%forward to a friend%', 'forward to a friend goes');
select ok((select html from t_page) not ilike '%unsubscribe%', 'unsubscribe goes');
select ok((select html from t_page) not like '%123 Main St%', 'the footer goes');
select ok((select html from t_page) like '%Last story%', 'the table row before the footer stays');
select ok((select html from t_page) not like '%open.gif%', 'a tracking pixel goes');
select ok((select html from t_page) like '%img.test/a.png%', 'a real picture stays');
select is((select count(*) from public.shared_newsletter(repeat('0', 64))), 0::bigint, 'an unknown token returns nothing');
select is((select count(*) from public.shared_newsletter('not-a-token')), 0::bigint, 'a malformed token returns nothing');

-- turning off and cascades
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a2"}', true);
select is((select count(*) from public.newsletter_shares), 0::bigint, 'another reader sees none of the links');
delete from public.newsletter_shares;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-0000000000a1"}', true);
select is((select count(*) from public.newsletter_shares), 2::bigint, 'another reader cannot delete the links');
delete from public.newsletter_shares where item_id = '30000000-0000-4000-8000-000000000003';
select is((select count(*) from public.newsletter_shares), 1::bigint, 'the owner turns a link off');

reset role;
update public.newsletter_senders set status = 'rejected' where id = '50000000-0000-4000-8000-000000000001';
select is((select count(*) from public.newsletter_shares), 0::bigint, 'stop following deletes the newsletter and its link');
select is((select count(*) from public.shared_newsletter((select token from t_tok))), 0::bigint, 'the old link returns nothing');

select * from finish();
rollback;
