"""`python -m news_reader_alerts run`: one pass of the alerts worker (contracts/database.md)."""

from __future__ import annotations

import argparse
import asyncio
import logging
import os
import sys
from collections.abc import Callable, Mapping, Sequence

import httpx
from news_reader_worker_core import RedactingFilter, SettingsError, WorkerSettings

from .runner import run_pass
from .senders import FcmSender, Sender, WebPushSender
from .settings import AlertsSettings
from .store import AlertsStore, PostgrestAlertsStore

__all__ = ["main"]

SenderFactory = Callable[[AlertsSettings, httpx.AsyncClient], dict[str, Sender]]


def default_senders(alerts: AlertsSettings, client: httpx.AsyncClient) -> dict[str, Sender]:
    """Only the senders whose settings are present; devices on the others wait (R10)."""
    senders: dict[str, Sender] = {}
    if alerts.vapid_private_key and alerts.vapid_subject:
        senders["web"] = WebPushSender(alerts.vapid_private_key, alerts.vapid_subject)
    if alerts.fcm_account is not None:
        senders["android"] = FcmSender(alerts.fcm_account, client)
    return senders


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="news_reader_alerts")
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("run", help="send the alerts that are due now")
    return parser


def main(
    argv: Sequence[str] | None = None,
    env: Mapping[str, str] | None = None,
    *,
    store_factory: Callable[[WorkerSettings], AlertsStore] = PostgrestAlertsStore,
    sender_factory: SenderFactory = default_senders,
    client_factory: Callable[[], httpx.AsyncClient] = lambda: httpx.AsyncClient(timeout=20),
) -> int:
    """Exit codes: 0 the pass completed, 1 it aborted, 2 invalid configuration or options."""
    try:
        _parser().parse_args(argv)
    except SystemExit as stop:
        return 0 if stop.code == 0 else 2
    source = os.environ if env is None else env
    try:
        settings = WorkerSettings.from_env(source)
    except SettingsError as error:
        print(str(error), file=sys.stderr)
        return 2
    alerts = AlertsSettings.from_env(source)
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    for handler in logging.getLogger().handlers:
        handler.addFilter(RedactingFilter([*settings.secrets(), *alerts.secrets()]))
    for problem in alerts.problems:
        logging.getLogger("news_reader_alerts").warning(problem)
    return asyncio.run(
        _run(settings, alerts, store_factory(settings), sender_factory, client_factory)
    )


async def _run(
    settings: WorkerSettings,
    alerts: AlertsSettings,
    store: AlertsStore,
    sender_factory: SenderFactory,
    client_factory: Callable[[], httpx.AsyncClient],
) -> int:
    client = client_factory()
    try:
        report = await run_pass(
            settings,
            store,
            sender_factory(alerts, client),
            notices=alerts.problems,
            secrets=tuple(alerts.secrets()),
        )
    finally:
        await client.aclose()
        await store.close()
    print(report.render())
    return 1 if report.aborted else 0
