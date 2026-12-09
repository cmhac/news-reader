from __future__ import annotations

import asyncio
from datetime import timedelta
from pathlib import Path

from news_reader_enrichment.fetch import FetchedPage
from news_reader_enrichment.process import Deps, process_entry
from news_reader_enrichment.types import (
    Done,
    Entry,
    GiveUp,
    PermanentFetchError,
    Retry,
    TemporaryFetchError,
)

FX = Path(__file__).parent / "fixtures"
URL = "https://news.example.com/story"


class FakePages:
    def __init__(self, result: str | Exception) -> None:
        self.result = result
        self.calls: list[str] = []

    async def get(self, url: str) -> FetchedPage:
        self.calls.append(url)
        if isinstance(self.result, Exception):
            raise self.result
        return FetchedPage(url, 200, self.result)


class FakeRobots:
    def __init__(self, allowed: bool | Exception = True) -> None:
        self.value = allowed
        self.calls: list[str] = []

    async def allowed(self, url: str) -> bool:
        self.calls.append(url)
        if isinstance(self.value, Exception):
            raise self.value
        return self.value


def entry(description: str | None = None, image: str | None = None, attempts: int = 1) -> Entry:
    return Entry("q1", "i1", "news.example.com", attempts, URL, description, image)


def go(e: Entry, pages: FakePages, robots: FakeRobots | None = None, max_attempts: int = 5):  # type: ignore[no-untyped-def]
    return asyncio.run(process_entry(e, Deps(pages, robots or FakeRobots(), max_attempts)))


def test_fills_both() -> None:
    pages = FakePages((FX / "full_og.html").read_text())
    out = go(entry(), pages)
    assert out == Done(
        "The council voted 7-2 on Tuesday to approve the budget.",
        "https://cdn.example.com/budget.jpg",
    )
    assert pages.calls == [URL]


def test_only_missing_fields_and_blank_counts_as_missing() -> None:
    pages = FakePages((FX / "full_og.html").read_text())
    assert go(entry(description="Existing"), pages) == Done(
        image_url="https://cdn.example.com/budget.jpg"
    )
    out = go(entry(image="https://x/y.jpg", description="  "), pages)
    assert out == Done(description="The council voted 7-2 on Tuesday to approve the budget.")


def test_complete_item_is_not_fetched() -> None:
    pages, robots = FakePages("x"), FakeRobots()
    assert go(entry("d", "https://x/y.jpg"), pages, robots) == Done()
    assert pages.calls == [] and robots.calls == []


def test_nothing_found_is_done() -> None:
    out = go(entry(), FakePages((FX / "no_tags.html").read_text()))
    assert out == Done()
    assert isinstance(out, Done) and not out.wrote


def test_robots_disallow_is_done_without_fetch() -> None:
    pages = FakePages("x")
    assert go(entry(), pages, FakeRobots(False)) == Done()
    assert pages.calls == []


def test_only_description_and_image_are_ever_returned() -> None:
    out = go(entry(), FakePages((FX / "full_og.html").read_text()))
    assert isinstance(out, Done)
    assert "Secret article body" not in repr(out)


def test_temporary_failure_retries_with_backoff_and_retry_after() -> None:
    out = go(entry(attempts=2), FakePages(TemporaryFetchError("HTTP 503", 3600)))
    assert out == Retry(timedelta(hours=1), "HTTP 503")
    out = go(entry(attempts=1), FakePages(TemporaryFetchError("HTTP 503")))
    assert out == Retry(timedelta(minutes=10), "HTTP 503")


def test_robots_unreachable_is_temporary() -> None:
    out = go(entry(), FakePages("x"), FakeRobots(TemporaryFetchError("HTTP 503")))
    assert isinstance(out, Retry)


def test_attempts_exhausted_gives_up() -> None:
    out = go(entry(attempts=5), FakePages(TemporaryFetchError("HTTP 503")))
    assert out == GiveUp("gave up after 5 attempts: HTTP 503")


def test_permanent_failure_gives_up() -> None:
    assert go(entry(), FakePages(PermanentFetchError("HTTP 404"))) == GiveUp("HTTP 404")


def test_missing_page_address_gives_up_without_requests() -> None:
    pages, robots = FakePages("x"), FakeRobots()
    e = Entry("q1", "i1", "news.example.com", 1, "", None, None)
    assert go(e, pages, robots) == GiveUp("item has no page address")
    assert pages.calls == [] and robots.calls == []
