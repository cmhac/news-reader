-- Baseline pgTAP test. `supabase test db` exits 1 when no tests exist, and the pre-push database
-- check runs it for every change under supabase/. Later features add their own tests beside this one.
begin;
select plan(1);
select has_schema('public', 'the public schema exists');
select * from finish();
rollback;
