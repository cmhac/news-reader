"""Command line: `python -m news_reader_scheduler ingest|enrich|once` (contracts/cli.md)."""

from __future__ import annotations

import argparse
import asyncio
import logging
import os
import sys
from collections.abc import Callable, Mapping, Sequence
from pathlib import Path

from news_reader_enrichment.__main__ import main as enrichment_main
from news_reader_news_fetchers import news_fetcher_factory
from news_reader_worker_core import (
    PostgrestStorage,
    RedactingFilter,
    SettingsError,
    Storage,
    WorkerSettings,
)
from news_reader_worker_core.interfaces import Fetcher

from .ingest import DEFAULT_BUDGET_SECONDS, run_ingest
from .report import IngestReport
from .rest import Rest
from .scoped import Selection, SelectionError

__all__ = ["main"]

MIN_BUDGET, MAX_BUDGET = 10.0, 3000.0

StorageFactory = Callable[[WorkerSettings], Storage]
FetcherFactory = Callable[[WorkerSettings], Fetcher]


def _names(values: Sequence[str], files: Sequence[str]) -> tuple[str, ...]:
    names: list[str] = []
    for value in values:
        names += [part.strip() for part in value.split(",")]
    for path in files:
        for line in Path(path).read_text(encoding="utf-8").splitlines():
            line = line.split("#", 1)[0].strip()
            names.append(line)
    return tuple(dict.fromkeys(name for name in names if name))


def _budget(text: str) -> float:
    try:
        value = float(text)
    except ValueError:
        raise argparse.ArgumentTypeError("must be a number of seconds") from None
    if not MIN_BUDGET <= value <= MAX_BUDGET:
        raise argparse.ArgumentTypeError(f"must be between {MIN_BUDGET:g} and {MAX_BUDGET:g}")
    return value


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="news_reader_scheduler")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("enrich", help="one drain of the enrichment queue")
    for name, text in (
        ("ingest", "fetch due feeds, store items, queue enrichment"),
        ("once", "ingest, then one drain of the enrichment queue"),
    ):
        sub = commands.add_parser(name, help=text)
        sub.add_argument(
            "--sources", action="append", default=[], help="slugs or ids, comma-separated"
        )
        sub.add_argument(
            "--sources-file", action="append", default=[], help="one slug or id per line"
        )
        sub.add_argument(
            "--force", action="store_true", help="fetch the chosen feeds even if not due"
        )
        sub.add_argument("--dry-run", action="store_true", help="fetch and report, write nothing")
        sub.add_argument("--budget", type=_budget, default=DEFAULT_BUDGET_SECONDS)
    return parser


async def _ingest(
    settings: WorkerSettings,
    selection: Selection,
    budget: float,
    storage_factory: StorageFactory,
    fetcher_factory: FetcherFactory,
    transport: object | None,
) -> IngestReport:
    storage = storage_factory(settings)
    rest = Rest(settings, transport)  # type: ignore[arg-type]
    try:
        return await run_ingest(
            settings,
            selection,
            storage=storage,
            fetcher=fetcher_factory(settings),
            rest=rest,
            budget=budget,
        )
    finally:
        await rest.aclose()
        await storage.close()


def main(
    argv: Sequence[str] | None = None,
    env: Mapping[str, str] | None = None,
    *,
    storage_factory: StorageFactory = PostgrestStorage,
    fetcher_factory: FetcherFactory = news_fetcher_factory,
    transport: object | None = None,
    enrich: Callable[[Mapping[str, str]], int] = enrichment_main,
) -> int:
    """Exit codes: 0 completed, 1 aborted or crashed, 2 invalid configuration or selection."""
    source = os.environ if env is None else env
    try:
        args = _parser().parse_args(argv)
    except SystemExit as stop:
        return int(stop.code or 0) if isinstance(stop.code, int) else 2
    if args.command == "enrich":
        return enrich(source)
    try:
        selection = Selection(_names(args.sources, args.sources_file), args.force, args.dry_run)
    except (ValueError, OSError) as error:
        print(f"invalid selection: {error}", file=sys.stderr)
        return 2
    try:
        settings = WorkerSettings.from_env(source)
    except SettingsError as error:
        print(f"invalid configuration: {', '.join(error.names)}", file=sys.stderr)
        return 2
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    for handler in logging.getLogger().handlers:
        handler.addFilter(RedactingFilter(settings.secrets()))
    try:
        report = asyncio.run(
            _ingest(settings, selection, args.budget, storage_factory, fetcher_factory, transport)
        )
    except SelectionError as error:
        print(f"invalid selection: {error}", file=sys.stderr)
        return 2
    print(report.render())
    code = 1 if report.aborted else 0
    if args.command == "once":
        if selection.dry_run:
            print("enrich: skipped in a dry run")
        else:
            code = max(code, enrich(source))
    return code
