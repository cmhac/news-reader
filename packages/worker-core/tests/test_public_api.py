from __future__ import annotations

import inspect

import news_reader_worker_core as core
from news_reader_worker_core import interfaces


def test_every_exported_name_exists() -> None:
    for name in core.__all__:
        assert hasattr(core, name), name


def test_contract_interfaces_keep_their_signatures() -> None:
    assert (
        str(inspect.signature(interfaces.Fetcher.fetch))
        == "(self, target: 'FetchTarget') -> 'FetchResult'"
    )
    assert list(inspect.signature(interfaces.RunLogger.start_run).parameters) == [
        "self",
        "service",
        "instance",
    ]
    assert list(inspect.signature(interfaces.RunLogger.log_feed_run).parameters) == [
        "self",
        "run_id",
        "entry",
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
    assert [f for f in interfaces.FetchTarget.__dataclass_fields__] == [
        "id",
        "url",
        "kind",
        "etag",
        "last_modified",
    ]
    assert [f for f in interfaces.FetchResult.__dataclass_fields__] == [
        "items",
        "not_modified",
        "etag",
        "last_modified",
        "http_status",
    ]
