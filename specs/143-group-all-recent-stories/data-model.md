# Data model: Story grouping checks every recent article

No table, column, function or contract changes.

- **Recent article** (read from `topic_recent_news`): item ID, outlet, feed time, text vector, group and the group's first time, if any. Read in item ID order, each once per read.
- **Story group**: unchanged. One article per outlet, all within 48 hours of the group's first article.
