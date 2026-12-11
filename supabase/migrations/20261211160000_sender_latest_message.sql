-- Spec 035: the newest message seen from each sender, so the senders screen can open it in Gmail.
-- Message metadata only (the Message-ID header and the received time); written by the Gmail
-- worker with the service role. Readers can read it on their own rows but not change it: the
-- column grants to authenticated stay status and always_load_remote_images. No backfill.

alter table public.newsletter_senders
  add column latest_message_id text,
  add column latest_message_at timestamptz,
  add constraint newsletter_senders_latest_message_pair
    check ((latest_message_id is null) = (latest_message_at is null)),
  add constraint newsletter_senders_latest_message_id_length
    check (latest_message_id is null or char_length(latest_message_id) between 1 and 998);
