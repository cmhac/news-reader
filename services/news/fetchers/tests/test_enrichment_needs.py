from __future__ import annotations

from typing import Any

from news_reader_contracts.generated.enrichment_kind_schema import EnrichmentKind
from news_reader_contracts.generated.raw_item_schema import RawItem
from news_reader_news_fetchers.enrichment import EnrichmentRequest, enrichment_request


def raw(**over: str | None) -> RawItem:
    data: dict[str, Any] = {
        "platform": "news",
        "external_id": "https://www.example.test/a",
        "url": "https://www.example.test/a",
        "title": "T",
        "description": "Summary",
        "image_url": "https://img.example.test/i.jpg",
    }
    data.update(over)
    return RawItem.model_validate(data)


def test_complete_items_need_nothing() -> None:
    assert enrichment_request(raw()) is None


def test_missing_description_or_image_asks_for_open_graph_with_the_domain() -> None:
    expected = EnrichmentRequest(kind=EnrichmentKind.open_graph, domain="www.example.test")
    assert enrichment_request(raw(description=None)) == expected
    assert enrichment_request(raw(image_url=None)) == expected
    assert enrichment_request(raw(description=None, image_url=None)) == expected


def test_domain_is_lowercase_host_without_port() -> None:
    item = raw(url="https://News.Example.TEST:8443/a", image_url=None)
    assert enrichment_request(item) == EnrichmentRequest(
        kind=EnrichmentKind.open_graph, domain="news.example.test"
    )
