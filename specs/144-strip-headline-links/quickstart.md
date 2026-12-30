# Checks

## Before the merge

`uv run pytest services/news/bluesky` and `supabase db reset --local && supabase test db`

## On dev, after the deploy and one pass of each job (read-only)

1. `select count(*) from items where platform = 'news' and title ~ 'politi\.co/'` is 0 (SC-001).
2. The newest Politico headlines, stored after the deploy, are whole and have no link.
