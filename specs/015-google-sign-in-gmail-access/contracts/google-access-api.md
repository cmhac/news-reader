# Package API: `news_reader_google_access`

```python
class GoogleAccessExchange:
    @classmethod
    def from_env(cls) -> "GoogleAccessExchange": ...      # raises SettingsError naming missing variables only
    async def access_token(self, owner_id: str) -> str: ...  # cached until 60 s before expiry

class GoogleAccessError(Exception): ...
class GrantRevoked(GoogleAccessError): ...                  # Google said invalid_grant
class NoStoredToken(GrantRevoked): ...                      # nothing in Vault for this reader
class GoogleUnavailable(GoogleAccessError):                 # 429, 5xx, network
    retry_after_seconds: float | None
```

Variables (names only): the worker-core Supabase variables, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.

Rules: errors and reprs never contain the refresh token, the client secret or an access token; a `RedactingFilter` from worker-core covers log lines. Spec 016 wraps these exceptions into its own `GrantRevoked` and `GoogleUnavailable` in a one-function adapter.

CLI: `google-access check` prints one line per piece (ready, missing, or check by hand) and exits non-zero if any automatic check fails.
