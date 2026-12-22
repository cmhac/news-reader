-- Spec 117: private storage for classifier training. Runs are made from synthetic mail; the test
-- list is the project owner's own labelled mail (constitution VIII). No policies on purpose, so only
-- the secret key opens either bucket: no reader or visitor can.
insert into storage.buckets (id, name, public)
values
  ('classifier-datasets', 'classifier-datasets', false),
  ('classifier-test-data', 'classifier-test-data', false)
on conflict (id) do nothing;
