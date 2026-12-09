"""News fetchers: RSS, Atom and news-sitemap parsing behind worker-core's `Fetcher` protocol.

worker-core claims targets, paces requests, stores items and logs runs. This package never reads
or writes the database, never opens article pages and never keeps article text.
"""

from .enrichment import EnrichmentRequest, enrichment_request
from .errors import FailureClass
from .feed import parse_feed_bytes
from .fetchers import CookielessTransport, NewsFetcher, news_fetcher_factory
from .sitemap import parse_sitemap_bytes

__all__ = [
    "CookielessTransport",
    "EnrichmentRequest",
    "FailureClass",
    "NewsFetcher",
    "enrichment_request",
    "news_fetcher_factory",
    "parse_feed_bytes",
    "parse_sitemap_bytes",
]
