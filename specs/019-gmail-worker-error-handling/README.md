# Gmail worker error handling

## In short

Fixes how the Gmail newsletter job behaves when Google refuses a request, so one refusal no longer throws away a whole run or leaves no clue about what went wrong.

## What problem this solves

On the first real run with Chris's Gmail, Google refused one request after about 25 seconds. The job gave up on that reader, saved no progress (so every later run would restart and hit the same wall), reported zeros, and recorded an error with no detail from Google.

## What changes

Google's own explanation (status, reason, message) is now kept in the logs and error records. Rate limits, outages and expired access stop that reader for the run but keep the progress made so far. A single message Google refuses for other reasons is skipped, with enough logged to process it again later. Counts reached before a stop are reported. No retries were added here.

## Where it fits

Fixes the job from 016. Staying under Gmail's limit in the first place came next, in 022.

## Status

Shipped Dec 9, 2026.

## Links

- [Full specification](spec.md)
- [Plan](plan.md)
- [Tasks](tasks.md)
- [Research notes](research.md)
- [How to check it works](quickstart.md)
- Related: [016-gmail-newsletter-ingest](../016-gmail-newsletter-ingest/)
- Related: [022-gmail-request-pacing](../022-gmail-request-pacing/)
