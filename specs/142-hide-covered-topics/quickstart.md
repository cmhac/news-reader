# Checks

1. `supabase db reset --local && supabase test db`: the cases in `51_hide_covered_topics.test.sql` pass.
2. `pnpm --filter @news-reader/client test`: the sample app's picks follow the same rule.
3. After the migration reaches dev: open the feed during a heavy week of armed conflict news. War is in the bar and Conflict and war is not. Edit topics still lists Conflict and war, and its feed shows the War stories too.
