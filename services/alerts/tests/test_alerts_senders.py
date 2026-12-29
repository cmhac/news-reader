"""Sending one alert to one device: Web Push and Firebase Cloud Messaging (R1, R4, R5)."""

import json
import sys
import types
from datetime import UTC, datetime
from typing import Any, ClassVar

import httpx
import pytest
from alerts_fakes import device
from news_reader_alerts import senders
from news_reader_alerts.message import trends_alert, unread_alert
from news_reader_alerts.senders import (
    FCM_SCOPE,
    TTL_SECONDS,
    FcmSender,
    Outcome,
    WebPushSender,
    fcm_message,
    google_token,
    pywebpush_send,
)

ACCOUNT = {"project_id": "proj", "client_email": "a@proj.test", "private_key": "pk"}


# --- Web Push ---------------------------------------------------------------------------------


class Call:
    def __init__(self, answer: int | Exception) -> None:
        self.answer = answer
        self.kwargs: dict[str, Any] = {}

    def __call__(self, **kwargs: Any) -> int:
        self.kwargs = kwargs
        if isinstance(self.answer, Exception):
            raise self.answer
        return self.answer


async def test_web_push_sends_the_count_with_vapid_and_a_replacing_topic() -> None:
    call = Call(201)
    result = await WebPushSender("key", "mailto:ops@reader.test", call).send(
        device(1), unread_alert(4, True)
    )
    assert result.outcome is Outcome.SENT
    assert call.kwargs["subscription_info"] == {
        "endpoint": "https://push.test/1",
        "keys": {"p256dh": "p256", "auth": "auth"},
    }
    assert json.loads(call.kwargs["data"]) == {"count": 4, "badge": True, "url": "/feed"}
    assert call.kwargs["vapid_private_key"] == "key"
    assert call.kwargs["vapid_claims"] == {"sub": "mailto:ops@reader.test"}
    assert call.kwargs["ttl"] == TTL_SECONDS
    assert call.kwargs["headers"] == {"Urgency": "normal", "Topic": "nr-unread"}


async def test_web_push_without_keys_sends_empty_keys() -> None:
    call = Call(201)
    bare = senders.Device("d", "o", "web", "https://push.test/x")
    await WebPushSender("key", "mailto:x@y.test", call).send(bare, unread_alert(1, False))
    assert call.kwargs["subscription_info"]["keys"] == {"p256dh": "", "auth": ""}


@pytest.mark.parametrize(
    ("answer", "outcome", "detail"),
    [
        (404, Outcome.GONE, "web push 404"),
        (410, Outcome.GONE, "web push 410"),
        (429, Outcome.RETRY, "web push 429"),
        (500, Outcome.RETRY, "web push 500"),
        (ValueError("bad key"), Outcome.RETRY, "ValueError"),
    ],
)
async def test_web_push_outcomes(answer: int | Exception, outcome: Outcome, detail: str) -> None:
    result = await WebPushSender("k", "mailto:x@y.test", Call(answer)).send(
        device(1), unread_alert(1, False)
    )
    assert (result.outcome, result.detail) == (outcome, detail)


def fake_pywebpush(monkeypatch: pytest.MonkeyPatch, webpush: Any) -> None:
    module = types.ModuleType("pywebpush")

    class WebPushException(Exception):
        def __init__(self, response: Any) -> None:
            super().__init__("push failed")
            self.response = response

    module.WebPushException = WebPushException  # type: ignore[attr-defined]
    module.webpush = lambda **kwargs: webpush(WebPushException, **kwargs)  # type: ignore[attr-defined]
    monkeypatch.setitem(sys.modules, "pywebpush", module)


def test_pywebpush_send_returns_the_status(monkeypatch: pytest.MonkeyPatch) -> None:
    fake_pywebpush(monkeypatch, lambda exc, **kw: types.SimpleNamespace(status_code=201))
    assert pywebpush_send(endpoint="x") == 201


def test_pywebpush_send_defaults_to_created(monkeypatch: pytest.MonkeyPatch) -> None:
    fake_pywebpush(monkeypatch, lambda exc, **kw: object())
    assert pywebpush_send() == 201


def test_pywebpush_send_turns_push_errors_into_status(monkeypatch: pytest.MonkeyPatch) -> None:
    def gone(exc: type[Exception], **kw: Any) -> None:
        raise exc(types.SimpleNamespace(status_code=410))  # type: ignore[call-arg]

    fake_pywebpush(monkeypatch, gone)
    assert pywebpush_send() == 410


def test_pywebpush_send_without_a_response_is_zero(monkeypatch: pytest.MonkeyPatch) -> None:
    def broken(exc: type[Exception], **kw: Any) -> None:
        raise exc(None)  # type: ignore[call-arg]

    fake_pywebpush(monkeypatch, broken)
    assert pywebpush_send() == 0


def test_pywebpush_is_really_importable() -> None:
    import pywebpush  # type: ignore[import-untyped]

    assert callable(pywebpush.webpush)


# --- Firebase Cloud Messaging -----------------------------------------------------------------


def test_fcm_message_carries_text_data_and_the_badge_count() -> None:
    message = fcm_message("tok", unread_alert(3, True))["message"]
    assert message["token"] == "tok"
    assert message["notification"] == {
        "title": "News reader",
        "body": "You have 3 unread newsletters",
    }
    assert message["data"] == {"count": "3", "badge": "true", "url": "/feed"}
    assert message["android"]["notification"] == {"tag": "nr-unread", "notification_count": 3}
    assert message["android"]["ttl"] == f"{TTL_SECONDS}s"


def test_fcm_message_without_badge_leaves_the_count_off() -> None:
    message = fcm_message("tok", unread_alert(1, False))["message"]
    assert message["data"]["badge"] == "false"
    assert message["android"]["notification"] == {"tag": "nr-unread"}


def test_fcm_message_for_administrators_leaves_the_icon_alone() -> None:
    message = fcm_message("tok", trends_alert())["message"]
    assert message["notification"]["body"] == "Trending stories stopped working"
    assert message["data"] == {"kind": "trends_failing", "url": "/admin/outlets"}
    assert message["android"]["notification"] == {"tag": "nr-trends"}


class Fcm:
    def __init__(self, *responses: httpx.Response | Exception) -> None:
        self.responses = list(responses)
        self.requests: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        answer = self.responses.pop(0) if self.responses else httpx.Response(200, json={})
        if isinstance(answer, Exception):
            raise answer
        return answer


class Tokens:
    def __init__(self) -> None:
        self.calls = 0

    def __call__(self, account: Any) -> tuple[str, float]:
        self.calls += 1
        return f"token-{self.calls}", 1000.0


def fcm(server: Fcm, tokens: Tokens, now: list[float]) -> FcmSender:
    client = httpx.AsyncClient(transport=httpx.MockTransport(server))
    return FcmSender(ACCOUNT, client, tokens, lambda: now[0])


async def test_fcm_posts_to_the_project_and_reuses_the_token_until_near_expiry() -> None:
    server, tokens, now = Fcm(), Tokens(), [0.0]
    sender = fcm(server, tokens, now)
    android = device(2, platform="android")
    assert (await sender.send(android, unread_alert(2, True))).outcome is Outcome.SENT
    assert (await sender.send(android, unread_alert(2, True))).outcome is Outcome.SENT
    assert tokens.calls == 1
    now[0] = 950.0
    await sender.send(android, unread_alert(2, True))
    assert tokens.calls == 2
    request = server.requests[0]
    assert request.url == "https://fcm.googleapis.com/v1/projects/proj/messages:send"
    assert request.headers["authorization"] == "Bearer token-1"
    assert json.loads(request.content)["message"]["token"] == "https://push.test/2"
    assert server.requests[2].headers["authorization"] == "Bearer token-2"


@pytest.mark.parametrize(
    ("response", "outcome", "detail"),
    [
        (httpx.Response(404, json={}), Outcome.GONE, "fcm 404"),
        (
            httpx.Response(
                400,
                json={
                    "error": {
                        "status": "INVALID_ARGUMENT",
                        "message": "The registration token is not valid",
                    }
                },
            ),
            Outcome.GONE,
            "fcm 400",
        ),
        (
            httpx.Response(
                400, json={"error": {"status": "INVALID_ARGUMENT", "message": "bad ttl"}}
            ),
            Outcome.RETRY,
            "fcm 400",
        ),
        (
            httpx.Response(400, json={"error": {"status": "FAILED_PRECONDITION"}}),
            Outcome.RETRY,
            "fcm 400",
        ),
        (httpx.Response(400, json={}), Outcome.RETRY, "fcm 400"),
        (httpx.Response(400, content=b"not json"), Outcome.RETRY, "fcm 400"),
        (httpx.Response(503), Outcome.RETRY, "fcm 503"),
        (httpx.ConnectError("down"), Outcome.RETRY, "ConnectError"),
    ],
)
async def test_fcm_outcomes(
    response: httpx.Response | Exception, outcome: Outcome, detail: str
) -> None:
    result = await fcm(Fcm(response), Tokens(), [0.0]).send(
        device(2, platform="android"), unread_alert(1, False)
    )
    assert (result.outcome, result.detail) == (outcome, detail)


async def test_fcm_token_failure_is_retried_next_run() -> None:
    def broken(account: Any) -> tuple[str, float]:
        raise RuntimeError("no token")

    client = httpx.AsyncClient(transport=httpx.MockTransport(Fcm()))
    result = await FcmSender(ACCOUNT, client, broken).send(
        device(2, platform="android"), unread_alert(1, False)
    )
    assert (result.outcome, result.detail) == (Outcome.RETRY, "RuntimeError")


class FakeCredentials:
    made: ClassVar[list[tuple[dict[str, Any], list[str]]]] = []

    def __init__(self, expiry: datetime | None) -> None:
        self.expiry = expiry
        self.token: str | None = None

    def refresh(self, request: Any) -> None:
        self.token = "fresh-token"


def fake_credentials(monkeypatch: pytest.MonkeyPatch, expiry: datetime | None) -> None:
    from google.oauth2 import service_account

    def make(info: dict[str, Any], scopes: list[str]) -> FakeCredentials:
        FakeCredentials.made.append((info, scopes))
        return FakeCredentials(expiry)

    monkeypatch.setattr(service_account.Credentials, "from_service_account_info", make)


def test_google_token_uses_the_messaging_scope(monkeypatch: pytest.MonkeyPatch) -> None:
    expiry = datetime(2026, 12, 18, 14, 0, tzinfo=UTC)
    fake_credentials(monkeypatch, expiry)
    assert google_token(ACCOUNT) == ("fresh-token", expiry.timestamp())
    assert FakeCredentials.made[-1] == (ACCOUNT, [FCM_SCOPE])


def test_google_token_without_expiry_lasts_five_minutes(monkeypatch: pytest.MonkeyPatch) -> None:
    fake_credentials(monkeypatch, None)
    monkeypatch.setattr(senders.time, "time", lambda: 100.0)
    assert google_token(ACCOUNT) == ("fresh-token", 400.0)
