from __future__ import annotations

import json

import httpx
import pytest
from gmail_fakes import TickClock, b64, google_error_body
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
    assert len(await client(endless).list_messages("q", 7500)) == 7500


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


async def test_message_labels_reads_only_the_labels() -> None:
    # Spec 091: format=minimal, so a message in Spam is never read.
    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.params["format"] == "minimal"
        if request.url.path.endswith("/gone"):
            return httpx.Response(404)
        if request.url.path.endswith("/bare"):
            return httpx.Response(200, json={"id": "bare"})
        return httpx.Response(200, json={"id": "m", "labelIds": ["SPAM", "UNREAD"]})

    c = client(handler)
    assert await c.message_labels("m") == ["SPAM", "UNREAD"]
    assert await c.message_labels("bare") == []
    assert await c.message_labels("gone") is None


async def test_message_labels_other_errors_propagate() -> None:
    with pytest.raises(GmailRequestError) as raised:
        await client(lambda r: httpx.Response(403)).message_labels("m")
    assert str(raised.value) == "gmail message_labels 403: no body"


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


# --- spec 022: pacing and one wait after a rate-limit refusal ---------------------------


def paced(
    handler: object, clock: TickClock, budget: int = 5000, deadline: float = 480
) -> GmailClient:
    return GmailClient(
        "tok",
        httpx.MockTransport(handler),  # type: ignore[arg-type]
        pacer=clock.pacer(budget, deadline),
    )


def ok(request: httpx.Request) -> httpx.Response:
    path = request.url.path
    if path.endswith("/profile"):
        return httpx.Response(200, json={"emailAddress": "e@x.c", "historyId": 1})
    if path.endswith("/history"):
        if "pageToken" in request.url.params:
            return httpx.Response(200, json={"historyId": "3"})
        return httpx.Response(200, json={"historyId": "2", "nextPageToken": "n"})
    if path.endswith("/messages"):
        if "pageToken" in request.url.params:
            return httpx.Response(200, json={"messages": [{"id": "b"}]})
        return httpx.Response(200, json={"messages": [{"id": "a"}], "nextPageToken": "p"})
    if "/attachments/" in path:
        return httpx.Response(200, json={"data": b64("x")})
    return httpx.Response(200, json={"id": "a"})


async def test_every_request_is_charged_its_cost_pages_included() -> None:
    clock = TickClock()
    c = paced(ok, clock)
    await c.profile()
    assert c.units_spent == 1
    await c.list_history("1")  # two pages
    assert c.units_spent == 1 + 2 * 2
    await c.list_messages("q")  # two pages
    assert c.units_spent == 5 + 2 * 5
    await c.get_message("a")
    assert c.units_spent == 15 + 60
    await c.get_attachment("a", "x")
    assert c.units_spent == 75 + 20
    await c.message_labels("a")  # spec 091: labels only
    assert c.units_spent == 95 + 20
    assert c.seconds_waited == 0
    await c.close()


async def test_without_a_pacer_nothing_is_charged() -> None:
    c = client(ok)
    await c.get_message("a")
    assert c.units_spent == 0 and c.seconds_waited == 0


async def test_a_paced_client_waits_when_the_budget_is_spent() -> None:
    clock = TickClock()
    c = paced(ok, clock, budget=120)
    await c.get_message("a")
    await c.get_message("a")
    await c.get_message("a")
    assert clock.sleeps == [60]
    assert c.seconds_waited == 60


def refusing(responses: list[httpx.Response]) -> tuple[object, list[str]]:
    calls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request.url.path)
        return responses.pop(0) if responses else httpx.Response(200, json={"id": "a"})

    return handler, calls


@pytest.mark.parametrize(
    ("response", "wait"),
    [
        (httpx.Response(429, json=google_error_body(429, "rateLimitExceeded")), 60),
        (httpx.Response(429, headers={"Retry-After": "90"}), 90),
        (httpx.Response(403, json=google_error_body(403, "userRateLimitExceeded")), 60),
        (httpx.Response(403, json=google_error_body(403, "rateLimitExceeded")), 60),
    ],
)
async def test_first_rate_limit_refusal_waits_once_and_repeats(
    response: httpx.Response, wait: float, caplog: pytest.LogCaptureFixture
) -> None:
    clock = TickClock()
    handler, calls = refusing([response])
    c = paced(handler, clock)
    assert await c.get_message("a") == {"id": "a"}
    assert len(calls) == 2
    assert clock.sleeps == [wait]
    assert c.seconds_waited == wait
    assert "waiting" in caplog.text and "gmail message 4" in caplog.text


async def test_a_second_refusal_stops_the_reader() -> None:
    clock = TickClock()
    refusal = google_error_body(403, "userRateLimitExceeded")
    handler, calls = refusing([httpx.Response(403, json=refusal) for _ in range(3)])
    c = paced(handler, clock)
    with pytest.raises(GoogleUnavailable):
        await c.get_message("a")
    assert len(calls) == 2
    # the one wait is spent for this reader: the next refusal is not repeated
    with pytest.raises(GoogleUnavailable):
        await c.get_message("b")
    assert len(calls) == 3
    assert clock.sleeps == [60]


@pytest.mark.parametrize(
    "response",
    [
        httpx.Response(403, json=google_error_body(403, "dailyLimitExceeded")),
        httpx.Response(503),
        httpx.Response(500, json=google_error_body(500, "backendError")),
    ],
)
async def test_daily_limits_and_outages_are_not_repeated(response: httpx.Response) -> None:
    clock = TickClock()
    handler, calls = refusing([response])
    with pytest.raises(GoogleUnavailable):
        await paced(handler, clock).get_message("a")
    assert len(calls) == 1 and clock.sleeps == []


async def test_network_failures_are_not_repeated() -> None:
    clock = TickClock()
    calls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append("x")
        raise httpx.ConnectError("down")

    with pytest.raises(GoogleUnavailable):
        await paced(handler, clock).get_message("a")
    assert len(calls) == 1 and clock.sleeps == []


async def test_without_a_pacer_a_refusal_is_not_repeated() -> None:
    handler, calls = refusing(
        [httpx.Response(403, json=google_error_body(403, "userRateLimitExceeded"))]
    )
    with pytest.raises(GoogleUnavailable):
        await client(handler).get_message("a")
    assert len(calls) == 1


async def test_a_wait_past_the_deadline_reraises_the_refusal() -> None:
    clock = TickClock()
    handler, calls = refusing(
        [httpx.Response(403, json=google_error_body(403, "userRateLimitExceeded"))]
    )
    with pytest.raises(GoogleUnavailable) as raised:
        await paced(handler, clock, deadline=30).get_message("a")
    assert raised.value.detail is not None
    assert raised.value.detail.reason == "userRateLimitExceeded"
    assert len(calls) == 1 and clock.sleeps == []


# --- spec 040 labels and the UNREAD flag; spec 086: history never reads read changes ---------


async def test_history_asks_only_for_new_messages_and_ignores_read_changes() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        body = {
            "history": [
                {"messagesAdded": [{"message": {"id": "new"}}]},
                {"labelsRemoved": [{"message": {"id": "r"}, "labelIds": ["UNREAD"]}]},
                {"labelsAdded": [{"message": {"id": "u"}, "labelIds": ["UNREAD"]}]},
            ],
            "historyId": "8",
        }
        return httpx.Response(200, json=body)

    added, latest = await client(handler).list_history("1")
    assert seen[0].url.params.get_list("historyTypes") == ["messageAdded"]
    assert (added, latest) == (["new"], "8")


async def test_labels_are_listed_and_created_visible() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        if request.method == "POST":
            return httpx.Response(200, json={"id": "Label_7", "name": "News reader"})
        return httpx.Response(200, json={"labels": [{"id": "INBOX", "name": "INBOX"}, {"id": "X"}]})

    c = client(handler)
    assert await c.list_labels() == [{"id": "INBOX", "name": "INBOX"}, {"id": "X", "name": ""}]
    assert await c.create_label("News reader") == "Label_7"
    assert seen[1].url.path.endswith("/users/me/labels")
    assert json.loads(seen[1].content) == {
        "name": "News reader",
        "labelListVisibility": "labelShow",
        "messageListVisibility": "show",
    }
    nothing = client(lambda r: httpx.Response(200, json={}))
    assert await nothing.list_labels() == []


async def test_modify_and_batch_modify_send_only_label_changes() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        if request.url.path.endswith("/batchModify"):
            return httpx.Response(204)
        return httpx.Response(200, json={"id": "m1"})

    c = client(handler)
    assert await c.batch_modify(["m1", "m2"], ["L"], ["UNREAD"]) is None
    await c.modify("m1", ["UNREAD"], [])
    assert [(r.method, r.url.path.split("/users/me", 1)[1]) for r in seen] == [
        ("POST", "/messages/batchModify"),
        ("POST", "/messages/m1/modify"),
    ]
    assert json.loads(seen[0].content) == {
        "ids": ["m1", "m2"],
        "addLabelIds": ["L"],
        "removeLabelIds": ["UNREAD"],
    }
    assert json.loads(seen[1].content) == {"addLabelIds": ["UNREAD"], "removeLabelIds": []}


async def test_writes_are_charged_their_cost() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.method == "POST" and request.url.path.endswith("/labels"):
            return httpx.Response(200, json={"id": "L"})
        if request.url.path.endswith("/labels"):
            return httpx.Response(200, json={"labels": []})
        return httpx.Response(204)

    c = paced(handler, TickClock())
    await c.list_labels()
    assert c.units_spent == 1
    await c.create_label("News reader")
    assert c.units_spent == 1 + 5
    await c.modify("m", [], ["UNREAD"])
    assert c.units_spent == 6 + 5
    await c.batch_modify(["m"], [], ["UNREAD"])
    assert c.units_spent == 11 + 50


async def test_a_refused_modify_names_its_kind() -> None:
    c = client(lambda r: httpx.Response(404, json=google_error_body(404, "notFound")))
    with pytest.raises(GmailRequestError) as raised:
        await c.modify("m", [], ["UNREAD"])
    assert (raised.value.detail.kind, raised.value.status) == ("modify", 404)
    with pytest.raises(GmailRequestError) as batch:
        await c.batch_modify(["m"], [], ["UNREAD"])
    assert batch.value.detail.kind == "batch_modify"


async def test_a_rate_limited_write_waits_once_and_repeats() -> None:
    clock = TickClock()
    answers = [
        httpx.Response(429, json=google_error_body(429, "rateLimitExceeded")),
        httpx.Response(204),
    ]
    c = paced(lambda r: answers.pop(0), clock)
    await c.batch_modify(["m"], [], ["UNREAD"])
    assert clock.sleeps[-1] == 60
