from __future__ import annotations

import json

import httpx
import pytest
from gmail_fakes import b64, google_error_body
from news_reader_gmail_newsletters.gmail import (
    GmailAuthRefused,
    GmailClient,
    GmailErrorDetail,
    GmailRequestError,
    GoogleUnavailable,
    HistoryExpired,
)

Handler = dict[str, object]


def client(handler: object) -> GmailClient:
    return GmailClient("tok", httpx.MockTransport(handler))  # type: ignore[arg-type]


async def test_profile_and_bearer_header() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return httpx.Response(200, json={"emailAddress": "me@example.com", "historyId": 55})

    c = client(handler)
    assert await c.profile() == {"email": "me@example.com", "history_id": "55"}
    assert seen[0].headers["Authorization"] == "Bearer tok"
    await c.close()


async def test_list_messages_pages() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if "pageToken" in request.url.params:
            return httpx.Response(200, json={"messages": [{"id": "c"}]})
        return httpx.Response(
            200, json={"messages": [{"id": "a"}, {"id": "b"}], "nextPageToken": "p"}
        )

    assert await client(handler).list_messages("q") == ["a", "b", "c"]


async def test_list_messages_empty_and_capped() -> None:
    empty = client(lambda r: httpx.Response(200, json={}))
    assert await empty.list_messages("q") == []

    def endless(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200, json={"messages": [{"id": str(i)} for i in range(500)], "nextPageToken": "again"}
        )

    assert len(await client(endless).list_messages("q")) == 5000


async def test_history_collects_added_ids_and_dedupes() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.params["historyTypes"] == "messageAdded"
        if "pageToken" in request.url.params:
            return httpx.Response(200, json={"history": [], "historyId": "9"})
        body = {
            "history": [
                {"messagesAdded": [{"message": {"id": "a"}}, {"message": {"id": "b"}}]},
                {"labelsAdded": []},
                {"messagesAdded": [{"message": {"id": "a"}}]},
            ],
            "historyId": "8",
            "nextPageToken": "n",
        }
        return httpx.Response(200, json=body)

    assert await client(handler).list_history("1") == (["a", "b"], "9")
    nothing = client(lambda r: httpx.Response(200, json={}))
    assert await nothing.list_history("1") == ([], "1")


async def test_history_404_means_expired() -> None:
    with pytest.raises(HistoryExpired):
        await client(lambda r: httpx.Response(404)).list_history("1")


async def test_get_message_and_gone() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/gone"):
            return httpx.Response(404)
        assert request.url.params["format"] == "full"
        return httpx.Response(200, json={"id": "m"})

    c = client(handler)
    assert await c.get_message("m") == {"id": "m"}
    assert await c.get_message("gone") is None


async def test_get_message_other_errors_propagate() -> None:
    with pytest.raises(GmailRequestError) as raised:
        await client(lambda r: httpx.Response(403)).get_message("m")
    assert raised.value.status == 403
    assert str(raised.value) == "gmail message 403: no body"


async def test_attachment_is_decoded() -> None:
    c = client(lambda r: httpx.Response(200, json={"data": b64(b"\x89PNG")}))
    assert await c.get_attachment("m", "a") == b"\x89PNG"


@pytest.mark.parametrize(("status", "retry"), [(429, "7"), (500, None), (503, "soon")])
async def test_throttling_and_outages_are_unavailable(status: int, retry: str | None) -> None:
    headers = {"Retry-After": retry} if retry else {}
    c = client(lambda r: httpx.Response(status, headers=headers))
    with pytest.raises(GoogleUnavailable) as raised:
        await c.profile()
    assert raised.value.retry_after_seconds == (7.0 if retry == "7" else None)


async def test_network_failure_is_unavailable_without_details() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("boom with secret")

    with pytest.raises(GoogleUnavailable) as raised:
        await client(handler).profile()
    assert "secret" not in str(raised.value)
    assert json.dumps(str(raised.value))


# Spec 019: Google's reason is kept, and answers are sorted by what they mean.


async def refusal(status: int, body: object = None, *, text: str = "", call: str = "message"):  # type: ignore[no-untyped-def]
    def handler(request: httpx.Request) -> httpx.Response:
        if body is not None:
            return httpx.Response(status, json=body)
        return httpx.Response(status, text=text)

    c = client(handler)
    calls = {
        "message": lambda: c.get_message("m1"),
        "attachment": lambda: c.get_attachment("m1", "a1"),
        "profile": c.profile,
        "list": lambda: c.list_messages("q"),
        "history": lambda: c.list_history("1"),
    }
    with pytest.raises(Exception) as raised:
        await calls[call]()
    return raised.value


async def test_google_error_body_is_kept_in_the_error() -> None:
    error = await refusal(
        403, google_error_body(403, "insufficientPermissions", "Request had insufficient scopes.")
    )
    assert isinstance(error, GmailRequestError)
    assert error.detail == GmailErrorDetail(
        "message", 403, "insufficientPermissions", "Request had insufficient scopes."
    )
    assert str(error) == (
        "gmail message 403 insufficientPermissions: Request had insufficient scopes."
    )
    assert "tok" not in str(error)


@pytest.mark.parametrize(
    ("body", "text", "reason", "message"),
    [
        (
            {"error": {"status": "PERMISSION_DENIED", "message": "No."}},
            "",
            "PERMISSION_DENIED",
            "No.",
        ),
        ({"error": {"errors": [], "message": "No."}}, "", "", "No."),
        ({"error": {"errors": ["odd"], "status": "X"}}, "", "X", "no body"),
        ({"error": "invalid_request"}, "", "", '{"error":"invalid_request"}'),
        (None, "  <html>\n Forbidden  </html> ", "", "<html> Forbidden </html>"),
        (None, "", "", "no body"),
    ],
)
async def test_other_error_bodies(body: object, text: str, reason: str, message: str) -> None:
    error = await refusal(400, body, text=text)
    assert isinstance(error, GmailRequestError)
    assert (error.detail.reason, error.detail.message) == (reason, message)


async def test_detail_line_is_truncated() -> None:
    error = await refusal(400, google_error_body(400, "badRequest", "x" * 2000))
    assert len(str(error)) == 500
    assert GmailErrorDetail("list", 400, "", "m").line() == "gmail list 400: m"


@pytest.mark.parametrize(
    ("call", "kind"),
    [
        ("message", "message"),
        ("attachment", "attachment"),
        ("profile", "profile"),
        ("list", "list"),
    ],
)
async def test_request_kind_is_named(call: str, kind: str) -> None:
    error = await refusal(400, google_error_body(400, "badRequest"), call=call)
    assert isinstance(error, GmailRequestError) and error.detail.kind == kind


async def test_history_refusal_other_than_404_names_history() -> None:
    error = await refusal(400, google_error_body(400, "badRequest"), call="history")
    assert isinstance(error, GmailRequestError) and error.detail.kind == "history"


@pytest.mark.parametrize(
    "reason", ["userRateLimitExceeded", "rateLimitExceeded", "dailyLimitExceeded"]
)
async def test_403_rate_and_daily_limits_mean_unavailable(reason: str) -> None:
    error = await refusal(403, google_error_body(403, reason, "Quota exceeded"))
    assert isinstance(error, GoogleUnavailable)
    assert error.detail is not None and error.detail.reason == reason
    assert str(error) == f"gmail message 403 {reason}: Quota exceeded"


@pytest.mark.parametrize("status", [429, 500, 503])
async def test_throttling_and_outages_keep_the_detail(status: int) -> None:
    error = await refusal(status, google_error_body(status, "backendError", "Try later"))
    assert isinstance(error, GoogleUnavailable)
    assert error.detail is not None and error.detail.status == status


async def test_401_is_auth_refused_not_a_skip() -> None:
    error = await refusal(401, google_error_body(401, "authError", "Invalid Credentials"))
    assert isinstance(error, GmailAuthRefused)
    assert not isinstance(error, GmailRequestError)
    assert str(error) == "gmail message 401 authError: Invalid Credentials"


@pytest.mark.parametrize("status", [400, 403])
async def test_other_refusals_are_request_errors(status: int) -> None:
    error = await refusal(status, google_error_body(status, "failedPrecondition"))
    assert isinstance(error, GmailRequestError) and error.status == status


async def test_network_failure_has_a_detail_with_status_zero() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("slow")

    with pytest.raises(GoogleUnavailable) as raised:
        await client(handler).get_message("m")
    assert raised.value.detail == GmailErrorDetail("message", 0, "", "request failed: ReadTimeout")
