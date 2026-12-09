"""Entry point: `python -m news_reader_enrichment`. One batch, then exit."""

from __future__ import annotations

import asyncio
import os
import sys
from collections.abc import Mapping

import httpx
from news_reader_worker_core import (
    DbErrorHandler,
    DbRunLogger,
    PostgrestStorage,
    RunStatus,
    RunSummary,
    Service,
    SettingsError,
    redact,
)

from .config import Settings
from .fetch import PageFetcher, make_client
from .process import Deps
from .robots import RobotsCache
from .run import drain
from .store import PostgrestQueueStore
from .throttle import DomainThrottle
from .types import RunReport

INSTANCE = "enrichment"


async def run_once(
    settings: Settings,
    transport: httpx.AsyncBaseTransport | None = None,
) -> int:
    """Run one batch. Returns the process exit code (0 success, 1 unexpected error)."""
    worker = settings.worker
    api = httpx.AsyncClient(timeout=worker.fetch_timeout_seconds, transport=transport)
    pages = make_client(settings.full_user_agent, transport)
    storage = PostgrestStorage(worker, transport)
    logger = DbRunLogger(storage)
    handler = DbErrorHandler(storage, worker)
    report = RunReport()
    run_id = None
    try:
        run_id = await logger.start_run(Service.news, INSTANCE)
        throttle = DomainThrottle(settings.min_domain_interval)
        deps = Deps(
            PageFetcher(pages, throttle),
            RobotsCache(pages, throttle, settings.full_user_agent),
            settings.max_attempts,
        )
        store = PostgrestQueueStore(api, worker.supabase_url, worker.service_key)
        report = await drain(settings, store, deps)
        await logger.finish_run(
            run_id,
            RunStatus.success,
            RunSummary(items_seen=report.seen, items_written=report.written, error_summary=None),
        )
        return 0
    except Exception as error:  # noqa: BLE001 - the shared handler records every unexpected error
        try:
            await handler.handle(Service.news, error)
            if run_id is not None:
                await logger.finish_run(
                    run_id,
                    RunStatus.error,
                    RunSummary(
                        items_seen=report.seen,
                        items_written=report.written,
                        error_summary=redact(f"{type(error).__name__}: {error}", worker.secrets())[
                            :2000
                        ],
                    ),
                )
        except Exception as recording_error:  # noqa: BLE001 - nothing more can be recorded
            print(f"could not record the failure: {recording_error}", file=sys.stderr)
        print(f"enrichment failed: {type(error).__name__}: {error}", file=sys.stderr)
        return 1
    finally:
        await api.aclose()
        await pages.aclose()
        await storage.close()


def main(env: Mapping[str, str] | None = None) -> int:
    """Exit codes: 0 pass completed, 1 pass failed, 2 invalid configuration (as in worker-core)."""
    try:
        settings = Settings.from_env(os.environ if env is None else env)
    except SettingsError as error:
        print(f"invalid configuration: {', '.join(error.names)}", file=sys.stderr)
        return 2
    return asyncio.run(run_once(settings))


if __name__ == "__main__":  # pragma: no cover
    sys.exit(main())
