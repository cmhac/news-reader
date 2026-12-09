# Data model: News fetchers

No database tables and no contract shapes are added. Contract types are used as generated (`RawItem`, `RawItemNews`); worker-core types (`FetchTarget`, `FetchResult`, `FetchFailure`) are used as they are.

## ParseResult (frozen dataclass)
`items: list[RawItem]`, `skipped: int` (entries that failed validation or had no usable link), `partial: bool` (malformed or truncated XML; complete entries kept).

## EnrichmentRequest
`kind` (`open_graph`) and `domain`. `enrichment_request(item)` returns one when the item lacks a summary or image.

## FailureClass (enum, message wording only)
`timeout`, `connection`, `blocked`, `rate_limited`, `server_error`, `not_found`, `not_a_feed`, `parse_error`. The parse stage uses `blocked`, `not_a_feed` and `parse_error`.

## Validation rules
- Every item is built with `RawItem.model_validate`; an entry that fails is skipped and counted.
- Title 1 to 3000 characters; description at most 1000; image link must be http(s); publish time is ISO 8601 with zone in UTC.
