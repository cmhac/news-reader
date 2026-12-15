-- Spec 086 gmail-read-one-way. Gmail read state never sets read state in the app: the worker no
-- longer reads Gmail's read and unread changes, and the function that applied them is dropped so
-- no path can write a reader's read marks from Gmail data. Reading and unreading in the app still
-- queue changes for Gmail (spec 040 triggers, unchanged). The news_reader.gmail_origin setting the
-- queue trigger honours is kept for hand-run data fixes that must not queue a change to Gmail.

drop function public.gmail_apply_read_states(uuid, text[], text[]);
