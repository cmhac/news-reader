# Checks

1. `uv run pytest services/news/bluesky` and `supabase test db`.
2. After the merge, on dev, a day later:

```sql
select n.name, s.taken_at, s.post_count, s.likes, s.posts
from trend_snapshots s join trend_snapshot_names n on n.id = s.name_id
order by s.taken_at desc limit 50;
```
