# Gmail request pacing

## In short

Slows the Gmail newsletter job down just enough to stay under Gmail's per-person usage limit, instead of running into it on every run.

## What problem this solves

On the development setup, every run fetched about 100 messages in 15 to 20 seconds and then Google refused further requests. Gmail allows each account a fixed budget of requests per minute, and fetching a full message uses a large share of it. After 019 the job stopped cleanly, but it still hit the limit every time.

## What changes

The job now counts what each request costs against a per-minute budget set a little under Google's limit, and waits only when the next request would go over. If Google still refuses once, it waits about a minute and tries that request once more. If waiting would run past the job's time limit, it stops for that reader with progress kept. The cap of 150 messages per run stays.

## Where it fits

Builds on 019's clean stopping, in the Gmail job from 016.

## Status

Shipped Dec 9, 2026.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- Related: [016-gmail-newsletter-ingest](../016-gmail-newsletter-ingest/)
- Related: [019-gmail-worker-error-handling](../019-gmail-worker-error-handling/)
