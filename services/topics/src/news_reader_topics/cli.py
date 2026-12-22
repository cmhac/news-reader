"""`python -m news_reader_topics run | backfill | eval | fetch-models | export-corrections`
(contracts/worker.md)."""

from __future__ import annotations

import argparse
import asyncio
import gc
import json
import logging
import os
import sys
from collections.abc import Callable, Mapping, Sequence
from datetime import UTC, datetime, timedelta
from pathlib import Path

import httpx
from news_reader_worker_core import (
    DbErrorHandler,
    DbRunLogger,
    RedactingFilter,
    RunStatus,
    RunSummary,
    Service,
    SettingsError,
    StorageError,
    WorkerSettings,
    redact,
)

from .bundle import BundleError, fetch_all, folder_reader, parse_versions, storage_reader
from .evaluate import EvalError, evaluate, read_gold
from .expected_versions import BASE_ENCODERS, BUNDLE_VERSIONS
from .run import BACKFILL_DAYS, Labeller, ModelReport, label_model
from .store import PostgrestTopicStore, TopicStore

__all__ = ["main"]

log = logging.getLogger("news_reader_topics")

ModelLoader = Callable[[str], Labeller]


def _models(env: Mapping[str, str]) -> list[str]:
    names = [m.strip() for m in env.get("TOPIC_MODELS", "distilled").split(",") if m.strip()]
    unknown = [m for m in names if m not in BUNDLE_VERSIONS]
    if unknown:
        raise SettingsError(["TOPIC_MODELS"])
    return names


def _models_dir(env: Mapping[str, str]) -> Path:
    return Path(env.get("TOPIC_MODELS_DIR", "models"))


def default_loader(env: Mapping[str, str]) -> ModelLoader:  # pragma: no cover - loads weights
    from .models import LoadedModel
    from .tree import TopicTree

    root = _models_dir(env)
    tree = TopicTree.load()

    def load(name: str) -> Labeller:
        return LoadedModel.load(root / name, root / "hf", tree)

    return load


def _parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="news_reader_topics")
    sub = parser.add_subparsers(dest="command", required=True)
    run = sub.add_parser("run", help="label new and recent items with every configured model")
    run.add_argument("--limit", type=int, default=None)
    backfill = sub.add_parser("backfill", help="by hand: label older items the runs skipped")
    backfill.add_argument("--days", type=int, default=BACKFILL_DAYS)
    backfill.add_argument("--limit", type=int, default=None)
    ev = sub.add_parser("eval", help="score the models on invented items, or on --gold")
    ev.add_argument("--gold", type=Path, default=None)
    sub.add_parser("fetch-models", help="build step: download and check the models")
    export = sub.add_parser(
        "export-corrections", help="write Wrong topic fixes as JSON lines, for retraining by hand"
    )
    export.add_argument("--out", type=Path, required=True)
    export.add_argument("--days", type=int, default=90)
    return parser


def main(
    argv: Sequence[str] | None = None,
    env: Mapping[str, str] | None = None,
    *,
    store_factory: Callable[[WorkerSettings], TopicStore] = PostgrestTopicStore,
    loader_factory: Callable[[Mapping[str, str]], ModelLoader] = default_loader,
) -> int:
    """Exit codes: 0 done, 1 a model or the run failed, 2 invalid configuration or options."""
    try:
        args = _parser().parse_args(argv)
    except SystemExit as stop:
        return 0 if stop.code == 0 else 2
    source = os.environ if env is None else env
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s")
    try:
        models = _models(source)
        if args.command == "fetch-models":
            return _fetch(source, models)
        if args.command == "eval":
            return _eval(loader_factory(source), models, args.gold)
        settings = WorkerSettings.from_env(source)
    except SettingsError as error:
        print(str(error), file=sys.stderr)
        return 2
    for handler in logging.getLogger().handlers:
        handler.addFilter(RedactingFilter(settings.secrets()))
    if args.command == "export-corrections":
        return asyncio.run(_export(store_factory(settings), args.out, args.days))
    limit = args.limit or int(source.get("TOPIC_BACKFILL_LIMIT", "2000"))
    days = args.days if args.command == "backfill" else BACKFILL_DAYS
    return asyncio.run(
        _run(settings, store_factory(settings), loader_factory(source), models, limit, days)
    )


def _eval(load: ModelLoader, models: list[str], gold: Path | None) -> int:
    """Prints scores only, never item text (the gold file stays outside the repo)."""
    try:
        rows = read_gold(gold)
        for name in models:
            print(evaluate(load(name), rows).render(name))
    except EvalError as error:
        print(f"eval: {error}", file=sys.stderr)
        return 2
    return 0


def _fetch(env: Mapping[str, str], models: list[str]) -> int:
    versions = env.get("TOPIC_BUNDLE_VERSIONS") or ",".join(
        f"{m}={v}" for m, v in BUNDLE_VERSIONS.items()
    )
    try:
        refs = parse_versions(versions, models)
        local = env.get("TOPIC_BUNDLE_DIR")
        if local:
            lines = fetch_all(folder_reader(Path(local)), refs, _models_dir(env), BASE_ENCODERS)
        else:
            settings = WorkerSettings.from_env(env)
            with httpx.Client(timeout=120) as client:
                read = storage_reader(settings.supabase_url, settings.service_key, client)
                lines = fetch_all(read, refs, _models_dir(env), BASE_ENCODERS)
    except (BundleError, SettingsError) as error:
        print(f"fetch-models: {error}", file=sys.stderr)
        return 1
    print("\n".join(lines))
    return 0


async def _export(store: TopicStore, out: Path, days: int) -> int:
    """Research R8: run by hand, never on a schedule. Prints only the count."""
    try:
        rows = await store.corrections(datetime.now(UTC) - timedelta(days=days))
    finally:
        await store.close()
    out.write_text("".join(json.dumps(r, sort_keys=True) + "\n" for r in rows), encoding="utf-8")
    print(f"export-corrections: {len(rows)} corrections written to {out}")
    return 0


async def _run(
    settings: WorkerSettings,
    store: TopicStore,
    load: ModelLoader,
    models: list[str],
    limit: int,
    days: int = BACKFILL_DAYS,
) -> int:
    logger = DbRunLogger(store)
    handler = DbErrorHandler(store, settings)
    reports: list[ModelReport] = []
    problems: list[str] = []
    status = RunStatus.success
    run_id = None
    try:
        run_id = await logger.start_run(Service.topics, settings.instance)
        for name in models:
            try:
                model = load(name)
                reports.append(await label_model(model, store, limit=limit, days=days))
                del model
                gc.collect()
            except Exception as error:  # noqa: BLE001 - one model failing leaves the other running
                status = RunStatus.error
                problems.append(f"{name}: {type(error).__name__}")
                await handler.handle(Service.topics, error)
    finally:
        if run_id is not None:
            text = "; ".join(problems + [p for r in reports for p in r.problems])
            summary = RunSummary(
                items_seen=sum(r.labelled + r.no_topic + r.failed for r in reports),
                items_written=sum(r.labelled + r.no_topic for r in reports),
                error_summary=redact(text, settings.secrets())[:2000] or None,
            )
            try:
                await logger.finish_run(run_id, status, summary)
            except StorageError as error:
                await handler.handle(Service.topics, error)
        await store.close()
    for report in reports:
        print(report.render())
    stamp = datetime.now(UTC).isoformat(timespec="seconds")
    print(f"topics run finished {stamp}: {status.value}")
    return 0 if status is RunStatus.success else 1
