"""`gmail-newsletters run` and `gmail-newsletters senders list|approve|reject` (contracts/package-api.md)."""

from __future__ import annotations

import argparse
import asyncio
import importlib
import logging
import sys
import time
from collections.abc import Callable, Mapping, Sequence
from typing import Any

from news_reader_worker_core import RedactingFilter, SettingsError

from .gmail import GmailClient, GoogleAccess
from .google_adapter import ExchangeAdapter
from .pacing import Pacer
from .runner import run_pass
from .senders import decide, list_senders
from .settings import GmailSettings
from .store import GmailStorage, GmailStore
from .sync import MailClient

__all__ = ["main"]


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="gmail-newsletters")
    sub = parser.add_subparsers(dest="command")
    sub.add_parser("run", help="one pass over every connected reader (default)")
    senders = sub.add_parser("senders", help="list, approve or reject newsletter senders")
    action = senders.add_subparsers(dest="action", required=True)
    listing = action.add_parser("list")
    listing.add_argument("--reader")
    listing.add_argument("--status", choices=["pending", "approved", "rejected"])
    for name in ("approve", "reject"):
        action.add_parser(name).add_argument("sender_ids", nargs="+")
    return parser


def _google() -> GoogleAccess | None:
    try:
        package: Any = importlib.import_module("news_reader_google_access")
    except ImportError:
        return None
    return ExchangeAdapter(
        package.GoogleAccessExchange.from_env(),
        package.GrantRevoked,
        package.GoogleUnavailable,
        package.GoogleAccessError,
    )


def main(
    argv: Sequence[str] | None = None,
    env: Mapping[str, str] | None = None,
    *,
    google: GoogleAccess | None = None,
    storage_factory: Callable[[GmailSettings], GmailStore] | None = None,
    gmail_factory: Callable[[str], MailClient] | None = None,
) -> int:
    """Exit codes: 0 completed, 1 aborted, 2 invalid configuration or missing dependency."""
    args = _parser().parse_args(argv)
    try:
        settings = GmailSettings.from_env(env)
    except SettingsError as error:
        print(str(error), file=sys.stderr)
        return 2
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    for handler in logging.getLogger().handlers:
        handler.addFilter(RedactingFilter(settings.worker.secrets()))
    make = storage_factory or (lambda s: GmailStorage(s.worker))
    if args.command == "senders":
        return asyncio.run(_senders(args, make(settings)))
    try:
        access = google or _google()
    except SettingsError as error:
        print(str(error), file=sys.stderr)
        return 2
    if access is None:
        print(
            "the Google token exchange (spec 015, news_reader_google_access) is not installed",
            file=sys.stderr,
        )
        return 2
    return asyncio.run(_run(settings, make(settings), access, gmail_factory))


def _paced_gmail(settings: GmailSettings) -> Callable[[str], MailClient]:
    deadline = time.monotonic() + settings.run_deadline_seconds

    def make(token: str) -> MailClient:
        # A new pacer for each reader: Gmail's quota is per user (spec 022).
        return GmailClient(token, pacer=Pacer(settings.quota_units_per_minute, deadline))

    return make


async def _run(
    settings: GmailSettings,
    storage: GmailStore,
    google: GoogleAccess,
    gmail_factory: Callable[[str], MailClient] | None,
) -> int:
    try:
        factory = gmail_factory or _paced_gmail(settings)
        result = await run_pass(settings, storage, google, factory)
        counts = {
            "readers": len(result.outcomes),
            "pending_senders": sum(o.stats.pending_senders for o in result.outcomes),
            "items_stored": result.summary.items_written,
            "messages_seen": result.summary.items_seen,
            "problems": sum(1 for o in result.outcomes if o.status != "ok"),
        }
        print(" ".join(f"{key}={value}" for key, value in counts.items()))
        return result.exit_code
    finally:
        await storage.close()


async def _senders(args: argparse.Namespace, storage: GmailStore) -> int:
    try:
        if args.action == "list":
            for line in await list_senders(storage, args.reader, args.status):
                print(line)
            return 0
        status = "approved" if args.action == "approve" else "rejected"
        missing = await decide(storage, status, args.sender_ids)
        for sender_id in missing:
            print(f"no such sender: {sender_id}", file=sys.stderr)
        return 1 if missing else 0
    finally:
        await storage.close()


if __name__ == "__main__":  # pragma: no cover
    sys.exit(main())
