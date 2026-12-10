-- Spec 020: a sender found by the word "newsletter" in its own From address is labelled 'address'.
-- Replaces the domain's check; existing rows keep their values and are revalidated.

alter domain public.sender_detected_as drop constraint sender_detected_as_check;
alter domain public.sender_detected_as
  add constraint sender_detected_as_check check (value in ('substack', 'beehiiv', 'address', 'keyword', 'other'));
