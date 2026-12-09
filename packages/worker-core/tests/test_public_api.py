from __future__ import annotations

import inspect

import news_reader_worker_core as core
from news_reader_worker_core import interfaces, storage

REMOVED_BY_018 = (
    "ClaimedTarget",
    "FeedRunEntry",
    "FetchFailure",
    "FetchResult",
    "FetchTarget",
    "Fetcher",
    "PassResult",
    "PoliteClient",
    "PoliteResponse",
    "TargetUpdate",
    "main",
    "run_loop",
    "run_pass",
    "run_worker",
)


def test_every_exported_name_exists() -> None:
    for name in core.__all__:
        assert hasattr(core, name), name


def test_the_fetch_and_poll_machinery_is_gone() -> None:
    for name in REMOVED_BY_018:
        assert name not in core.__all__, name
        assert not hasattr(core, name), name
    assert not hasattr(interfaces.RunLogger, "log_feed_run")
    for call in ("claim", "update_target", "insert_feed_run"):
        assert not hasattr(storage.Storage, call), call


def test_contract_interfaces_keep_their_signatures() -> None:
    assert list(inspect.signature(interfaces.RunLogger.start_run).parameters) == [
        "self",
        "service",
        "instance",
    ]
    assert list(inspect.signature(interfaces.RunLogger.finish_run).parameters) == [
        "self",
        "run_id",
        "status",
        "summary",
    ]
    assert list(inspect.signature(interfaces.ErrorHandler.handle).parameters) == [
        "self",
        "service",
        "error",
    ]


def test_run_storage_is_the_part_of_storage_every_worker_needs() -> None:
    shared = {"create_run", "finish_run", "record_error", "mark_fired", "fires_in_last_hour"}
    shared |= {"service_is_stale", "close"}
    for call in shared:
        assert hasattr(storage.RunStorage, call), call
    assert not hasattr(storage.RunStorage, "insert_items")
    assert hasattr(storage.Storage, "insert_items")
