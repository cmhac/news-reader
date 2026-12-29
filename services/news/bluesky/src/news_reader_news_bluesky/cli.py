"""`python -m news_reader_news_bluesky ingest` (spec 018 contracts/cli.md) and `trends` (spec 141
contracts/worker.md)."""

from __future__ import annotations

import argparse
import asyncio
import logging
import os
import sys
from collections.abc import Callable, Mapping, Sequence
from typing import Protocol

from news_reader_worker_core import RedactingFilter, SettingsError, WorkerSettings

from .api import BlueskyClient, user_agent
from .found_sites import Wikidata
from .ingest import Bluesky, LinkResolver, Options, SelectionError, run_ingest
from .shares import Posts
from .shortlinks import Resolver
from .store import NewsStore, PostgrestNewsStore
from .stream import PostStream
from .trend_run import Bluesky as TrendsBluesky
from .trend_run import Encyclopedia, run_trends
from .trend_store import PostgrestTrendStore, TrendStore

__all__ = ["main", "run_ingest"]


class _Closable(Bluesky, Protocol):
    async def aclose(self) -> None: ...


class _ClosableResolver(LinkResolver, Protocol):
    async def aclose(self) -> None: ...


class _ClosableTrends(TrendsBluesky, Protocol):
    async def aclose(self) -> None: ...


class _ClosableEncyclopedia(Encyclopedia, Protocol):
    async def aclose(self) -> None: ...


def _ranged(low: int, high: int) -> Callable[[str], int]:
    def parse(text: str) -> int:
        try:
            value = int(text)
        except ValueError:
            raise argparse.ArgumentTypeError(
                f"must be a whole number from {low} to {high}"
            ) from None
        if not low <= value <= high:
            raise argparse.ArgumentTypeError(f"must be from {low} to {high}")
        return value

    return parse


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="news_reader_news_bluesky")
    sub = parser.add_subparsers(dest="command", required=True)
    ingest = sub.add_parser("ingest", help="one pass over the catalogue's Bluesky accounts")
    ingest.add_argument("--sources", action="append", default=[], metavar="SLUG[,SLUG]")
    ingest.add_argument("--force", action="store_true")
    ingest.add_argument("--dry-run", action="store_true")
    ingest.add_argument("--budget", type=_ranged(10, 3000), default=420, metavar="SECONDS")
    ingest.add_argument("--backfill-hours", type=_ranged(1, 168), default=24, metavar="N")
    ingest.add_argument("--refresh-hours", type=_ranged(0, 720), default=48, metavar="N")
    trends = sub.add_parser("trends", help="one pass over Bluesky's list of trends")
    trends.add_argument("--dry-run", action="store_true")
    return parser


def _options(args: argparse.Namespace) -> Options:
    slugs = [slug.strip() for group in args.sources for slug in group.split(",")]
    return Options(
        sources=tuple(dict.fromkeys(slug for slug in slugs if slug)),
        force=args.force,
        dry_run=args.dry_run,
        budget=args.budget,
        backfill_hours=args.backfill_hours,
        refresh_hours=args.refresh_hours,
    )


def _bluesky(settings: WorkerSettings) -> BlueskyClient:
    return BlueskyClient(user_agent(settings), settings.fetch_timeout_seconds)


def main(
    argv: Sequence[str] | None = None,
    env: Mapping[str, str] | None = None,
    *,
    store_factory: Callable[[WorkerSettings], NewsStore] = PostgrestNewsStore,
    bluesky_factory: Callable[[WorkerSettings], _Closable] = _bluesky,
    resolver_factory: Callable[[str], _ClosableResolver] = Resolver,
    stream_factory: Callable[[str], Posts] = PostStream,
    trend_store_factory: Callable[[WorkerSettings], TrendStore] = PostgrestTrendStore,
    trends_factory: Callable[[WorkerSettings], _ClosableTrends] = _bluesky,
    wikidata_factory: Callable[[str], _ClosableEncyclopedia] = Wikidata,
) -> int:
    """Exit codes: 0 the pass completed, 1 it aborted, 2 invalid configuration, options or
    selection."""
    parser = _parser()
    try:
        args = parser.parse_args(argv)
    except SystemExit as stop:
        return 0 if stop.code == 0 else 2
    options = _options(args) if args.command == "ingest" else Options()
    if options.force and not options.sources:
        print("--force needs --sources", file=sys.stderr)
        return 2
    try:
        settings = WorkerSettings.from_env(env)
    except SettingsError as error:
        print(str(error), file=sys.stderr)
        return 2
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    sharer_key = (os.environ if env is None else env).get("SHARER_KEY") or None
    secrets = [*settings.secrets(), *([sharer_key] if sharer_key else [])]
    for handler in logging.getLogger().handlers:
        handler.addFilter(RedactingFilter(secrets))
    if args.command == "trends":
        return asyncio.run(
            _run_trends(
                settings,
                args.dry_run,
                trend_store_factory(settings),
                trends_factory(settings),
                wikidata_factory(user_agent(settings)),
            )
        )
    return asyncio.run(
        _run(
            settings,
            options,
            store_factory(settings),
            bluesky_factory,
            resolver_factory,
            stream_factory(user_agent(settings)),
            sharer_key,
        )
    )


async def _run(
    settings: WorkerSettings,
    options: Options,
    store: NewsStore,
    bluesky_factory: Callable[[WorkerSettings], _Closable],
    resolver_factory: Callable[[str], _ClosableResolver],
    stream: Posts,
    sharer_key: str | None,
) -> int:
    bluesky = bluesky_factory(settings)
    resolver = resolver_factory(user_agent(settings))
    try:
        report = await run_ingest(
            settings,
            options,
            store=store,
            bluesky=bluesky,
            resolver=resolver,
            stream=stream,
            sharer_key=sharer_key,
        )
    except SelectionError as error:
        print(str(error), file=sys.stderr)
        return 2
    finally:
        await resolver.aclose()
        await bluesky.aclose()
        await store.close()
    print(report.render())
    return 1 if report.aborted else 0


async def _run_trends(
    settings: WorkerSettings,
    dry_run: bool,
    store: TrendStore,
    bluesky: _ClosableTrends,
    wikidata: _ClosableEncyclopedia,
) -> int:
    try:
        report = await run_trends(
            settings, store=store, bluesky=bluesky, wikidata=wikidata, dry_run=dry_run
        )
    finally:
        await wikidata.aclose()
        await bluesky.aclose()
        await store.close()
    print(report.render())
    return 1 if report.aborted else 0
