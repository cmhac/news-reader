"""Shared fakes for the alerts worker tests: an in-memory store and scripted senders."""

from __future__ import annotations

from collections.abc import Sequence
from datetime import UTC, datetime

from news_reader_alerts.message import Alert
from news_reader_alerts.senders import Outcome, Result
from news_reader_alerts.store import Device, Due
from news_reader_worker_core import WorkerSettings
from news_reader_worker_core.testing import FakeStorage

NOW = datetime(2026, 12, 18, 13, 0, tzinfo=UTC)
SECRET = "service-secret-value"
VAPID = "vapid-private-key-value"
ENV = {
    "SUPABASE_URL": "https://db.test",
    "SUPABASE_SECRET_KEY": SECRET,
    "POLLER_CONTACT": "ops@reader.test",
}


def settings() -> WorkerSettings:
    return WorkerSettings.from_env(ENV)


def device(n: int, owner: str = "o1", platform: str = "web") -> Device:
    return Device(f"d{n}", owner, platform, f"https://push.test/{n}", "p256", "auth")


class FakeAlertsStore(FakeStorage):
    def __init__(self, due: Sequence[Due] = (), devices: Sequence[Device] = ()) -> None:
        super().__init__()
        self.due_rows = list(due)
        self.devices = list(devices)
        self.asked: list[datetime] = []
        self.target_calls: list[list[str]] = []
        self.recorded: list[tuple[str, int, datetime]] = []
        self.failed: list[tuple[str, datetime]] = []
        self.admins: list[str] = []
        self.admins_told: list[datetime] = []

    async def due(self, now: datetime) -> list[Due]:
        self._maybe_fail("due")
        self.asked.append(now)
        return list(self.due_rows)

    async def targets(self, owners: Sequence[str]) -> list[Device]:
        self._maybe_fail("targets")
        self.target_calls.append(list(owners))
        return [d for d in self.devices if d.owner_id in owners]

    async def record(self, owner_id: str, count: int, at: datetime) -> None:
        self._maybe_fail("record")
        self.recorded.append((owner_id, count, at))

    async def mark_failed(self, device_id: str, at: datetime) -> None:
        self._maybe_fail("mark_failed")
        self.failed.append((device_id, at))

    async def admins_due(self, now: datetime) -> list[str]:
        return list(self.admins)

    async def record_admins(self, at: datetime) -> None:
        self.admins_told.append(at)


class ScriptedSender:
    """Answers each send with the next result (default: sent) and remembers what it was asked."""

    def __init__(self, *results: Result) -> None:
        self.results = list(results)
        self.calls: list[tuple[str, Alert]] = []

    async def send(self, device: Device, alert: Alert) -> Result:
        self.calls.append((device.id, alert))
        return self.results.pop(0) if self.results else Result(Outcome.SENT)
