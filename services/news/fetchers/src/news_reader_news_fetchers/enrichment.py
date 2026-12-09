"""Which stored items need an Open Graph backfill. Pure: the scheduler writes the queue row.

The fetchers never touch the database. After storage gives an item its id, the scheduler calls
`enrichment_request(raw_item)` and, when it returns a request, inserts an enrichment_queue row
(item_id, kind, domain).
"""

from __future__ import annotations

from dataclasses import dataclass
from urllib.parse import urlsplit

from news_reader_contracts.generated.enrichment_kind_schema import EnrichmentKind
from news_reader_contracts.generated.raw_item_schema import RawItem


@dataclass(frozen=True)
class EnrichmentRequest:
    kind: EnrichmentKind
    domain: str


def enrichment_request(item: RawItem) -> EnrichmentRequest | None:
    """A request when the item lacks a description or an image, else None."""
    news = item.root
    if news.description and news.image_url:
        return None
    host = urlsplit(news.url).hostname or ""
    return EnrichmentRequest(kind=EnrichmentKind.open_graph, domain=host.lower())
