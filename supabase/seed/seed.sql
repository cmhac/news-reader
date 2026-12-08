-- Fake development data (spec 007-data-contract). No real outlets, publisher URLs or credentials.
-- Loaded by `supabase db reset --local`; pgTAP tests create their own rows and do not use it.
-- This file must not create or alter schema objects.

insert into auth.users (id, instance_id, aud, role, email) values
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'reader1@example.test'),
  ('00000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'reader2@example.test');

insert into public.sources (id, slug, name, homepage_url, domain, paywalled) values
  ('10000000-0000-4000-8000-000000000001', 'example-times', 'Example Times', 'https://times.example.test', 'times.example.test', true),
  ('10000000-0000-4000-8000-000000000002', 'example-gazette', 'Example Gazette', 'https://gazette.example.test', 'gazette.example.test', false);

insert into public.feeds (id, source_id, kind, url) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'rss', 'https://times.example.test/rss'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002', 'sitemap', 'https://gazette.example.test/news-sitemap.xml');

insert into public.reader_sources (owner_id, source_id) values
  ('00000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002'),
  ('00000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000002');

insert into public.newsletter_senders (id, owner_id, address, display_name, detected_as, status) values
  ('50000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000001', 'approved@letters.example.test', 'Approved Letter', 'substack', 'approved'),
  ('50000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000001', 'pending@letters.example.test', 'Pending Letter', 'beehiiv', 'pending'),
  ('50000000-0000-4000-8000-000000000003', '00000000-0000-4000-8000-000000000001', 'rejected@letters.example.test', 'Rejected Letter', 'other', 'rejected');

insert into public.items (id, platform, external_id, url, title, source_id, feed_id, published_at) values
  ('30000000-0000-4000-8000-000000000001', 'news', 'times-1', 'https://times.example.test/a', 'Council passes budget', '10000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', now() - interval '3 hours'),
  ('30000000-0000-4000-8000-000000000002', 'news', 'gazette-1', 'https://gazette.example.test/b', 'Bridge reopens', '10000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', now() - interval '2 hours');

insert into public.items (id, platform, external_id, url, title, owner_id, sender_id, published_at) values
  ('30000000-0000-4000-8000-000000000003', 'newsletter', 'mail-1', 'https://letters.example.test/issue-1', 'Issue 1', '00000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000001', now() - interval '90 minutes');

insert into public.bluesky_accounts (owner_id, handle, did) values
  ('00000000-0000-4000-8000-000000000001', 'reader1.example.test', 'did:plc:reader1');
insert into public.bluesky_follows (owner_id, did, handle, display_name, selected) values
  ('00000000-0000-4000-8000-000000000001', 'did:plc:alice', 'alice.example.test', 'Alice', true),
  ('00000000-0000-4000-8000-000000000001', 'did:plc:bob', 'bob.example.test', 'Bob', false);

insert into public.items (id, platform, external_id, url, title, author_did, author_handle, post_kind, published_at) values
  ('30000000-0000-4000-8000-000000000004', 'bluesky', 'at://did:plc:alice/app.bsky.feed.post/1', 'https://bsky.example.test/alice/1', 'Hello from Alice', 'did:plc:alice', 'alice.example.test', 'original', now() - interval '1 hour');
insert into public.items (id, platform, external_id, url, title, author_did, author_handle, post_kind, reposter_did, reposter_handle, published_at) values
  ('30000000-0000-4000-8000-000000000005', 'bluesky', 'at://did:plc:alice/app.bsky.feed.repost/2', 'https://bsky.example.test/carol/2', 'Reposted by Alice', 'did:plc:carol', 'carol.example.test', 'repost', 'did:plc:alice', 'alice.example.test', now() - interval '30 minutes');
