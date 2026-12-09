import logging

import httpx
import pytest
from ga_fakes import ENV, SECRET_REFRESH, FakeServers, Ticker
from news_reader_google_access import (
    GoogleAccessError,
    GoogleAccessExchange,
    GoogleSettings,
    GoogleUnavailable,
    GrantRevoked,
    NoStoredToken,
)

OWNER = "11111111-1111-1111-1111-111111111111"


def make(servers: FakeServers, clock: Ticker | None = None) -> GoogleAccessExchange:
    return GoogleAccessExchange(GoogleSettings.from_env(ENV), servers, clock or Ticker())


async def test_exchanges_and_caches_until_early_expiry() -> None:
    servers, clock = FakeServers(), Ticker()
    exchange = make(servers, clock)
    assert await exchange.access_token(OWNER) == "access-1"
    assert await exchange.access_token(OWNER) == "access-1"
    assert servers.calls.count("oauth2.googleapis.com/token") == 1
    clock.now = 3600 - 61
    await exchange.access_token(OWNER)
    assert servers.calls.count("oauth2.googleapis.com/token") == 1
    clock.now = 3600 - 59
    await exchange.access_token(OWNER)
    assert servers.calls.count("oauth2.googleapis.com/token") == 2
    await exchange.close()


async def test_from_env_builds_an_exchange() -> None:
    exchange = GoogleAccessExchange.from_env(ENV)
    await exchange.close()


async def test_invalid_grant_is_revoked() -> None:
    servers = FakeServers()
    servers.google_status = 400
    servers.google_body = {"error": "invalid_grant", "error_description": "Token has been revoked"}
    with pytest.raises(GrantRevoked):
        await make(servers).access_token(OWNER)


async def test_missing_token_is_no_stored_token() -> None:
    servers = FakeServers()
    servers.stored = None
    with pytest.raises(NoStoredToken):
        await make(servers).access_token(OWNER)


async def test_empty_token_is_no_stored_token() -> None:
    servers = FakeServers()
    servers.stored = ""
    with pytest.raises(NoStoredToken):
        await make(servers).access_token(OWNER)


@pytest.mark.parametrize("status", [429, 503])
async def test_google_throttle_or_outage_is_unavailable(status: int) -> None:
    servers = FakeServers()
    servers.google_status = status
    servers.google_headers = {"Retry-After": "12"}
    with pytest.raises(GoogleUnavailable) as info:
        await make(servers).access_token(OWNER)
    assert info.value.retry_after_seconds == 12.0


async def test_bad_retry_after_is_ignored() -> None:
    servers = FakeServers()
    servers.google_status = 503
    servers.google_headers = {"Retry-After": "soon"}
    with pytest.raises(GoogleUnavailable) as info:
        await make(servers).access_token(OWNER)
    assert info.value.retry_after_seconds is None


async def test_network_failures_are_unavailable() -> None:
    for host in ("oauth2.googleapis.com", "supabase.co"):
        servers = FakeServers()
        servers.raise_on = host
        with pytest.raises(GoogleUnavailable):
            await make(servers).access_token(OWNER)


async def test_database_outage_and_errors() -> None:
    servers = FakeServers()
    servers.db_status = 503
    with pytest.raises(GoogleUnavailable):
        await make(servers).access_token(OWNER)
    servers.db_status = 401
    with pytest.raises(GoogleAccessError) as info:
        await make(servers).access_token(OWNER)
    assert not isinstance(info.value, GoogleUnavailable)


async def test_other_google_errors() -> None:
    servers = FakeServers()
    servers.google_status = 401
    servers.google_body = {"error": "invalid_client"}
    with pytest.raises(GoogleAccessError) as info:
        await make(servers).access_token(OWNER)
    assert not isinstance(info.value, GrantRevoked)


async def test_non_json_error_and_non_string_code() -> None:
    class Plain(FakeServers):
        async def handle_async_request(self, request: httpx.Request) -> httpx.Response:
            if request.url.host == "oauth2.googleapis.com":
                return httpx.Response(400, text="<html>no</html>")
            return await super().handle_async_request(request)

    with pytest.raises(GoogleAccessError):
        await make(Plain()).access_token(OWNER)
    servers = FakeServers()
    servers.google_status = 400
    servers.google_body = {"error": 5}
    with pytest.raises(GoogleAccessError):
        await make(servers).access_token(OWNER)


async def test_missing_access_token_in_answer() -> None:
    servers = FakeServers()
    servers.google_body = {"expires_in": 10}
    with pytest.raises(GoogleAccessError):
        await make(servers).access_token(OWNER)


async def test_no_secret_in_errors_or_logs(caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level(logging.DEBUG)
    servers = FakeServers()
    servers.google_status = 400
    servers.google_body = {"error": "invalid_grant", "refresh_token": SECRET_REFRESH}
    exchange = make(servers)
    with pytest.raises(GrantRevoked) as info:
        await exchange.access_token(OWNER)
    text = repr(info.value) + str(info.value) + caplog.text + repr(exchange._settings)
    for secret in (SECRET_REFRESH, "client-secret-SECRET", "service-key-SECRET"):
        assert secret not in text
