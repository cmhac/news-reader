# Data model

No stored data changes. `open_topic_bar()` keeps its signature. Its `main` rows now skip a main topic when all of these hold:

1. The reader doesn't follow it.
2. At least one specific topic of it is among the topics shown (followed, busy, common; first 10).
3. Of its stories in the last 7 days, two thirds or more are in one of those specific topics.

`place` stays numbered from 1 without gaps.
