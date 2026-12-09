begin;
select plan(17);
-- The local seed holds fake rows; these tests run on an empty database inside the transaction.
delete from public.items;
delete from public.sources;
delete from auth.users;

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@example.test'),
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@example.test');
insert into public.sources (id, slug, name, homepage_url, domain, paywalled) values
  ('10000000-0000-4000-8000-000000000001', 's1', 'S1', 'https://s1.test', 's1.test', false),
  ('10000000-0000-4000-8000-000000000002', 's2', 'S2', 'https://s2.test', 's2.test', false);
insert into public.newsletter_senders (id, owner_id, address, detected_as, status) values
  ('50000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-0000000000a1', 'n@l.test', 'other', 'approved'),
  ('50000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000b2', 'n@l.test', 'other', 'approved'),
  ('50000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-0000000000a1', 'p@l.test', 'other', 'pending');

set local role service_role;

select is((select count(*)::int from public.insert_items_ignore('[
  {"platform":"news","external_id":"a","url":"https://s1.test/a","title":"A","source_id":"10000000-0000-4000-8000-000000000001"},
  {"platform":"news","external_id":"b","url":"https://s1.test/b","title":"B","source_id":"10000000-0000-4000-8000-000000000001"},
  {"platform":"news","external_id":"c","url":"https://s1.test/c","title":"C","source_id":"10000000-0000-4000-8000-000000000001"}
]'::jsonb)), 3, 'all three new items are stored and returned');

select is((select count(*)::int from public.items), 3, 'three rows are stored');

select results_eq($$select external_id from public.insert_items_ignore('[
  {"platform":"news","external_id":"b","url":"https://s1.test/b","title":"B","source_id":"10000000-0000-4000-8000-000000000001"},
  {"platform":"news","external_id":"d","url":"https://s1.test/d","title":"D","source_id":"10000000-0000-4000-8000-000000000001"}
]'::jsonb)$$, $$values ('d')$$, 'a repeat is skipped and only the new item is returned');

select is((select count(*)::int from public.insert_items_ignore('[
  {"platform":"news","external_id":"a","url":"https://s1.test/a","title":"A","source_id":"10000000-0000-4000-8000-000000000001"}
]'::jsonb)), 0, 'a batch of only repeats returns nothing and does not fail');

select is((select count(*)::int from public.insert_items_ignore('[
  {"platform":"news","external_id":"e","url":"https://s1.test/e","title":"E","source_id":"10000000-0000-4000-8000-000000000001"},
  {"platform":"news","external_id":"e","url":"https://s1.test/e","title":"E again","source_id":"10000000-0000-4000-8000-000000000001"}
]'::jsonb)), 1, 'the same item twice in one batch is stored once');

select is((select count(*)::int from public.insert_items_ignore('[
  {"platform":"news","external_id":"a","url":"https://s2.test/a","title":"A","source_id":"10000000-0000-4000-8000-000000000002"}
]'::jsonb)), 1, 'the same external id under another source is a new item');

select is((select count(*)::int from public.insert_items_ignore('[
  {"platform":"newsletter","external_id":"m1","url":"https://l.test/1","title":"Issue","owner_id":"00000000-0000-4000-8000-0000000000a1","sender_id":"50000000-0000-4000-8000-0000000000a1"},
  {"platform":"newsletter","external_id":"m1","url":"https://l.test/1","title":"Issue","owner_id":"00000000-0000-4000-8000-0000000000b2","sender_id":"50000000-0000-4000-8000-0000000000b2"}
]'::jsonb)), 2, 'newsletter uniqueness is per reader');

select is((select count(*)::int from public.insert_items_ignore('[
  {"platform":"newsletter","external_id":"m1","url":"https://l.test/1","title":"Issue","owner_id":"00000000-0000-4000-8000-0000000000a1","sender_id":"50000000-0000-4000-8000-0000000000a1"}
]'::jsonb)), 0, 'a newsletter repeat for the same reader is skipped');

select is((select count(*)::int from public.insert_items_ignore('[
  {"platform":"bluesky","external_id":"at://x/1","url":"https://bsky.app/1","title":"Post","author_did":"did:plc:x","author_handle":"x.test","post_kind":"original"}
]'::jsonb)), 1, 'a bluesky post is stored');
select is((select count(*)::int from public.insert_items_ignore('[
  {"platform":"bluesky","external_id":"at://x/1","url":"https://bsky.app/1","title":"Post","author_did":"did:plc:x","author_handle":"x.test","post_kind":"original"}
]'::jsonb)), 0, 'a bluesky repeat is skipped');

select results_eq($$select via_did, post_kind::text, embed->>'kind' from public.insert_items_ignore('[
  {"platform":"bluesky","external_id":"at://y/1","url":"https://bsky.app/2","title":"Rt","author_did":"did:plc:y","author_handle":"y.test","post_kind":"repost","reposter_did":"did:plc:r","reposter_handle":"r.test","embed":{"kind":"external","uri":"https://e.test"},"description":"d","image_url":"https://e.test/i.png","published_at":"2026-12-01T00:00:00Z"}
]'::jsonb)$$, $$values ('did:plc:r', 'repost', 'external')$$, 'every column of a full item survives, and generated columns are filled');

select is((select count(*)::int from public.insert_items_ignore('[]'::jsonb)), 0, 'an empty batch returns nothing');
select is((select count(*)::int from public.insert_items_ignore(null)), 0, 'a null batch returns nothing');

select throws_ok($$select * from public.insert_items_ignore('[
  {"platform":"news","external_id":"ok1","url":"https://s1.test/ok1","title":"Fine","source_id":"10000000-0000-4000-8000-000000000001"},
  {"platform":"news","external_id":"bad","url":"https://s1.test/bad","source_id":"10000000-0000-4000-8000-000000000001"}
]'::jsonb)$$, '23502', null, 'an invalid item rejects the whole batch');
select is((select count(*)::int from public.items where external_id = 'ok1'), 0, 'and nothing from that batch is stored');

select throws_ok($$select * from public.insert_items_ignore('[
  {"platform":"newsletter","external_id":"m9","url":"https://l.test/9","title":"No","owner_id":"00000000-0000-4000-8000-0000000000a1","sender_id":"50000000-0000-4000-8000-0000000000c3"}
]'::jsonb)$$, '23514', null, 'mail from an unapproved sender is rejected');

reset role;
set local role authenticated;
select throws_ok($$select * from public.insert_items_ignore('[]'::jsonb)$$, '42501', null, 'readers cannot call it');
reset role;

select * from finish();
rollback;
