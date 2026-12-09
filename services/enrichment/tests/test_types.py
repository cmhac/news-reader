from __future__ import annotations

from news_reader_enrichment.types import Done, TemporaryFetchError


def test_done_wrote() -> None:
    assert not Done().wrote
    assert Done(description="x").wrote
    assert Done(image_url="https://a/b.jpg").wrote


def test_temporary_error_keeps_retry_after() -> None:
    assert TemporaryFetchError("x", 12.0).retry_after == 12.0
    assert TemporaryFetchError("x").retry_after is None
