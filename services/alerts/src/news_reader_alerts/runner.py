"""One pass of the alerts worker: ask who is due, send to each of their devices, record the
alert, mark dead devices (research R3, R4, R8)."""

from __future__ import annotations

import logging
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from datetime import UTC, datetime

from news_reader_worker_core import (
    DbErrorHandler,
    DbRunLogger,
    RunStatus,
    RunSummary,
    Service,
    StorageError,
    WorkerSettings,
    redact,
)

from .message import Alert, trends_alert, unread_alert
from .senders import Outcome, Sender
from .store import AlertsStore, Device

__all__ = ["Report", "run_pass"]

log = logging.getLogger("news_reader_alerts")


@dataclass
class Report:
    due: int = 0
    recorded: int = 0
    sent: int = 0
    gone: int = 0
    retry: int = 0
    skipped: int = 0
    admins: int = 0
    problems: list[str] = field(default_factory=list)
    aborted: str | None = None

    def render(self) -> str:
        text = (
            f"alerts: {self.due} due, {self.recorded} recorded, {self.sent} sent, "
            f"{self.gone} devices gone, {self.retry} to retry, {self.skipped} skipped"
        )
        if self.admins:
            text += f", {self.admins} administrators told about trending stories"
        if self.aborted:
            text += f"; aborted: {self.aborted}"
        return text


async def _devices(store: AlertsStore, owners: list[str]) -> dict[str, list[Device]]:
    devices: dict[str, list[Device]] = {}
    for device in await store.targets(owners):
        devices.setdefault(device.owner_id, []).append(device)
    return devices


async def _send(
    store: AlertsStore,
    senders: Mapping[str, Sender],
    targets: list[Device],
    alert: Alert,
    report: Report,
    now: Callable[[], datetime],
) -> bool:
    """Sends one person's alert to each of their devices. True when it counts as sent."""
    delivered = 0
    for device in targets:
        sender = senders.get(device.platform)
        if sender is None:
            report.skipped += 1
            continue
        result = await sender.send(device, alert)
        if result.outcome is Outcome.SENT:
            delivered += 1
            report.sent += 1
        elif result.outcome is Outcome.GONE:
            report.gone += 1
            await store.mark_failed(device.id, now())
        else:
            report.retry += 1
            report.problems.append(f"{device.platform}: {result.detail}")
    # Someone with only the desktop app has no address: the record is the alert (R8).
    return delivered > 0 or not targets


async def run_pass(
    settings: WorkerSettings,
    store: AlertsStore,
    senders: Mapping[str, Sender],
    *,
    notices: tuple[str, ...] = (),
    secrets: tuple[str, ...] = (),
    now: Callable[[], datetime] = lambda: datetime.now(UTC),
) -> Report:
    """Never raises: a whole-pass failure ends in a failed run and one error record."""
    report = Report(problems=list(notices))
    logger = DbRunLogger(store)
    handler = DbErrorHandler(store, settings)
    status = RunStatus.success
    run_id = None
    try:
        run_id = await logger.start_run(Service.alerts, settings.instance)
        due = await store.due(now())
        report.due = len(due)
        devices = await _devices(store, [d.owner_id for d in due])
        for reader in due:
            targets = devices.get(reader.owner_id, [])
            alert = unread_alert(reader.unread, reader.badge)
            if await _send(store, senders, targets, alert, report, now):
                await store.record(reader.owner_id, reader.unread, now())
                report.recorded += 1
        admins = await store.admins_due(now())
        devices = await _devices(store, admins)
        told = [
            await _send(store, senders, devices.get(owner, []), trends_alert(), report, now)
            for owner in admins
        ]
        report.admins = sum(told)
        if report.admins:
            await store.record_admins(now())
    except Exception as error:  # noqa: BLE001 - one failed run, one error record
        status = RunStatus.error
        report.aborted = type(error).__name__
        await handler.handle(Service.alerts, error)
    if run_id is not None:
        text = "; ".join(
            ([f"aborted: {report.aborted}"] if report.aborted else []) + report.problems
        )
        summary = RunSummary(
            items_seen=report.due,
            items_written=report.sent,
            error_summary=redact(text, [*settings.secrets(), *secrets])[:2000] or None,
        )
        try:
            await logger.finish_run(run_id, status, summary)
        except StorageError as error:
            report.aborted = report.aborted or type(error).__name__
            await handler.handle(Service.alerts, error)
    return report
