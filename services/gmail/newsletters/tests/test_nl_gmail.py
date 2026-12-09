from __future__ import annotations

import json

import httpx
import pytest
from gmail_fakes import b64
from news_reader_gmail_newsletters.gmail import (
    GmailClient,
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
    assert "403" in str(raised.value)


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
