"""Every database call the alerts worker makes (contracts/database.md), against a recording
PostgREST transport."""

import json
from typing import Any

import httpx
from alerts_fakes import NOW, settings
from news_reader_alerts.store import Device, Due, PostgrestAlertsStore


class Rest:
    def __init__(self, *answers: Any) -> None:
        self.answers = list(answers)
        self.requests: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        answer = self.answers.pop(0) if self.answers else None
        return httpx.Response(200, json=answer) if answer is not None else httpx.Response(204)

    def seen(self, index: int = -1) -> tuple[str, str, Any]:
        request = self.requests[index]
        return request.method, request.url.path, json.loads(request.content)


def store(rest: Rest) -> PostgrestAlertsStore:
    return PostgrestAlertsStore(settings(), httpx.MockTransport(rest))


async def test_due_asks_with_the_time_and_reads_rows() -> None:
    rest = Rest([{"owner_id": "o1", "unread": 3, "badge": True}])
    assert await store(rest).due(NOW) == [Due("o1", 3, True)]
    assert rest.seen() == ("POST", "/rest/v1/rpc/alerts_due", {"p_now": NOW.isoformat()})


async def test_due_with_no_rows_is_empty() -> None:
    assert await store(Rest()).due(NOW) == []


async def test_targets_reads_devices_and_skips_the_call_for_nobody() -> None:
    rest = Rest(
        [
            {
                "id": "d1",
                "owner_id": "o1",
                "platform": "web",
                "endpoint": "https://p/1",
                "p256dh": "k",
                "auth": "a",
            },
            {"id": "d2", "owner_id": "o1", "platform": "android", "endpoint": "tok"},
        ]
    )
    devices = await store(rest).targets(["o1"])
    assert devices == [
        Device("d1", "o1", "web", "https://p/1", "k", "a"),
        Device("d2", "o1", "android", "tok", None, None),
    ]
    assert rest.seen() == ("POST", "/rest/v1/rpc/alert_targets", {"p_owners": ["o1"]})
    empty = Rest()
    assert await store(empty).targets([]) == []
    assert empty.requests == []


async def test_targets_with_no_rows_is_empty() -> None:
    assert await store(Rest()).targets(["o1"]) == []


async def test_record_and_mark_failed() -> None:
    rest = Rest()
    db = store(rest)
    await db.record("o1", 4, NOW)
    await db.mark_failed("d1", NOW)
    assert rest.seen(0) == (
        "POST",
        "/rest/v1/rpc/record_alert",
        {"p_owner": "o1", "p_count": 4, "p_at": NOW.isoformat()},
    )
    assert rest.seen(1) == (
        "POST",
        "/rest/v1/rpc/mark_alert_device_failed",
        {"p_id": "d1", "p_at": NOW.isoformat()},
    )
    await db.close()


async def test_administrators_due_and_told() -> None:
    rest = Rest([{"owner_id": "a1"}])
    assert await store(rest).admins_due(NOW) == ["a1"]
    assert rest.seen()[1:] == ("/rest/v1/rpc/admin_alerts_due", {"p_now": NOW.isoformat()})
    rest = Rest(None)
    await store(rest).record_admins(NOW)
    assert rest.seen()[1:] == ("/rest/v1/rpc/admin_alert_sent", {"p_now": NOW.isoformat()})
