"""News fetchers: sitemap and RSS/Atom adapters and the one-shot batch runner.

The scheduler calls `run_batch` with the active feeds and stores what comes back. This package
never reads or writes the database, never opens article pages and never keeps article text.
"""

from .batch import run_batch
from .enrichment import EnrichmentRequest, enrichment_request
from .errors import FailureClass, FetchFailure
from .feed import parse_feed_bytes
from .fetchers import FeedFetcher, SitemapFetcher
from .http import PoliteClient
from .outcome import BatchResult, FeedOutcome, FeedToFetch, OutcomeStatus
from .policy import FetchPolicy
from .sitemap import parse_sitemap_bytes

__all__ = [
    "BatchResult",
    "EnrichmentRequest",
    "FailureClass",
    "FeedFetcher",
    "FeedOutcome",
    "FeedToFetch",
    "FetchFailure",
    "FetchPolicy",
    "OutcomeStatus",
    "PoliteClient",
    "SitemapFetcher",
    "enrichment_request",
    "parse_feed_bytes",
    "parse_sitemap_bytes",
    "run_batch",
]
