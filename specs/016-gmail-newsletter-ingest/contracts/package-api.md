# Package API: news_reader_gmail_newsletters

```python
class GoogleAccess(Protocol):            # implemented by spec 015
    async def access_token(self, owner_id: str) -> str: ...
class GrantRevoked(Exception): ...        # Google refused the refresh token as revoked or expired
class GoogleUnavailable(Exception): ...   # outage, rate limit, network

async def run_pass(settings, storage, gmail_factory, google, *, now, stop) -> PassResult
def main(argv=None) -> int                # `gmail-newsletters run` (default) / `senders ...`
```

Exit codes: 0 pass completed (even if some readers failed), 1 pass aborted, 2 invalid configuration (names only).

## Command line
- `gmail-newsletters run` one pass.
- `gmail-newsletters senders list [--reader ID] [--status pending|approved|rejected]` prints id, reader short id, address count only, status, detected_as, first seen. It prints addresses and display names (the operator's own data) but never writes them to logs.
- `gmail-newsletters senders approve|reject SENDER_ID...`.

## Environment (names only)
`SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `POLLER_CONTACT` (worker-core); `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (read by spec 015's token exchange); `GMAIL_MAX_MESSAGES_PER_READER` (150), `GMAIL_RUN_DEADLINE_SECONDS` (480), `GMAIL_LOOKBACK_DAYS` (30), `GMAIL_MAX_HTML_BYTES` (2097152), `GMAIL_MAX_IMAGE_BYTES` (2097152).
