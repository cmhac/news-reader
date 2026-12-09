from __future__ import annotations

from datetime import UTC, datetime

import pytest
from news_reader_contracts.generated.raw_item_schema import RawItem
from news_reader_news_fetchers.items import build_raw_item

NOW = datetime(2026, 12, 9, 12, 0, tzinfo=UTC)


def build(**overrides: str | None):  # type: ignore[no-untyped-def]
    args = {
        "title": "Headline",
        "href": "https://n.test/a",
        "base": None,
        "summary": "Short.",
        "published": "2026-12-08T10:00:00Z",
        "image": "https://n.test/i.jpg",
        "now": NOW,
    }
    args.update(overrides)
    return build_raw_item(**args)  # type: ignore[arg-type]


def test_builds_a_valid_item() -> None:
    item = build()
    assert item is not None and item.root.title == "Headline"


@pytest.mark.parametrize(
    "override", [{"title": None}, {"title": "  "}, {"href": None}, {"href": "javascript:x"}]
)
def test_unusable_entries_return_none(override: dict[str, str | None]) -> None:
    assert build(**override) is None


def test_a_contract_rejection_skips_the_entry(monkeypatch: pytest.MonkeyPatch) -> None:
    from pydantic import ValidationError

    def reject(*args: object, **kwargs: object) -> None:
        raise ValidationError.from_exception_data("RawItem", [])

    monkeypatch.setattr(RawItem, "model_validate", reject)
    assert build() is None
