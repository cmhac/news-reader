# Research

## Where the rule goes

- **Decision**: in `open_topic_bar()`.
- **Rationale**: the other automatic choices are made there, with 7-day counts, once per feed open (FR-005).
- **Alternatives**: in `composeBar()` on the client, which has per-topic counts but not the number of stories shared by two specific topics (FR-002).

## Which specific topics count

- **Decision**: the first 10 of followed, then busy, then common, which is what `composeBar()` draws before any main topic.
- **Rationale**: FR-003. A main topic only gets a place after these.

## Counting

- **Decision**: `bar_feed(now() - interval '7 days')`, one row per story; covered when `3 * shared >= 2 * total`.
- **Rationale**: the same stories `bar_topic_counts()` counts; whole numbers, so exactly two thirds is covered.
