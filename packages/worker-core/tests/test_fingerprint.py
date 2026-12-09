from __future__ import annotations

import re
from pathlib import Path

import pytest
from news_reader_contracts.generated.service_schema import Service
from news_reader_worker_core.fingerprint import fingerprint

REPO = Path(__file__).resolve().parents[3]


def boom(value: str) -> None:
    raise ValueError(f"bad value {value}")


def other() -> None:
    raise ValueError("bad")


def capture(fn, *args) -> BaseException:  # type: ignore[no-untyped-def]
    try:
        fn(*args)
    except BaseException as error:  # noqa: BLE001
        return error
    raise AssertionError("no error")


def test_same_bug_same_fingerprint_despite_message_values() -> None:
    a = fingerprint(Service.news, capture(boom, "one"), REPO)
    b = fingerprint(Service.news, capture(boom, "two"), REPO)
    assert a == b
    assert re.fullmatch(r"[0-9a-f]{64}", a.digest)
    assert a.error_type == "builtins.ValueError"
    assert a.top_frame.endswith("test_fingerprint.py:boom")
    assert not a.top_frame.startswith("/")
    assert 1 <= len(a.error_type) <= 300 and 1 <= len(a.top_frame) <= 500


def test_different_function_service_or_type_differ() -> None:
    base = fingerprint(Service.news, capture(boom, "x"), REPO)
    assert fingerprint(Service.news, capture(other), REPO) != base
    assert fingerprint(Service.gmail, capture(boom, "x"), REPO) != base
    err = capture(lambda: (_ for _ in ()).throw(KeyError("k")))
    assert fingerprint(Service.news, err, REPO).error_type == "builtins.KeyError"


def test_skips_frames_outside_the_repository() -> None:
    def inner() -> None:
        import json

        json.loads("{")

    error = capture(inner)
    fp = fingerprint(Service.news, error, REPO)
    assert fp.top_frame.endswith("test_fingerprint.py:inner")


def test_falls_back_to_innermost_frame_when_no_own_frame() -> None:
    error = capture(boom, "x")
    fp = fingerprint(Service.news, error, Path("/nonexistent-root"))
    assert fp.top_frame.endswith("boom")


def test_error_without_traceback() -> None:
    fp = fingerprint(Service.news, RuntimeError("never raised"), REPO)
    assert fp.top_frame == "unknown"
    assert fp.error_type == "builtins.RuntimeError"


def test_long_names_are_truncated_to_column_limits() -> None:
    cls = type("N" * 400, (Exception,), {})
    fp = fingerprint(Service.news, cls("x"), REPO)
    assert len(fp.error_type) == 300


@pytest.mark.parametrize("service", list(Service))
def test_digest_is_stable_per_service(service: Service) -> None:
    error = capture(boom, "x")
    assert fingerprint(service, error, REPO) == fingerprint(service, error, REPO)
