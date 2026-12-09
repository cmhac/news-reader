"""Entry point: `python -m news_reader_enrichment`. One batch, then exit."""

from __future__ import annotations

import asyncio
import os
import sys
from collections.abc import Mapping

import httpx
from news_reader_worker_core import RunStatus, RunSummary, Service

from .config import Settings
from .fetch import PageFetcher, make_client
from .process import Deps
from .robots import RobotsCache
from .run import drain
from .runlog import PostgrestErrorHandler, PostgrestRunLogger
from .store import PostgrestQueueStore
from .throttle import DomainThrottle
from .types import RunReport

INSTANCE = "enrichment"


async def run_once(
    settings: Settings,
    transport: httpx.AsyncBaseTransport | None = None,
) -> int:
    """Run one batch. Returns the process exit code (0 success, 1 unexpected error)."""
    api = httpx.AsyncClient(timeout=30.0, transport=transport)
    pages = make_client(settings.full_user_agent, transport)
    logger = PostgrestRunLogger(api, settings.supabase_url, settings.service_key)
    handler = PostgrestErrorHandler(api, settings.supabase_url, settings.service_key)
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
        store = PostgrestQueueStore(api, settings.supabase_url, settings.service_key)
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
                        error_summary=f"{type(error).__name__}: {error}"[:2000],
                    ),
                )
        except Exception as recording_error:  # noqa: BLE001 - nothing more can be recorded
            print(f"could not record the failure: {recording_error}", file=sys.stderr)
        print(f"enrichment failed: {type(error).__name__}: {error}", file=sys.stderr)
        return 1
    finally:
        await api.aclose()
        await pages.aclose()


def main(env: Mapping[str, str] | None = None) -> int:
    settings = Settings.from_env(os.environ if env is None else env)
    return asyncio.run(run_once(settings))


if __name__ == "__main__":  # pragma: no cover
    sys.exit(main())
