"""Shared worker interfaces and conversions. Behaviour arrives with the worker-core feature."""

from .convert import ConversionError, ItemContext, feed_time, to_item
from .interfaces import (
    ErrorHandler,
    FeedRunEntry,
    Fetcher,
    FetchResult,
    FetchTarget,
    PipelineErrorRecord,
    RunLogger,
    RunStatus,
    RunSummary,
    Service,
)

__all__ = [
    "ConversionError",
    "ErrorHandler",
    "FeedRunEntry",
    "FetchResult",
    "FetchTarget",
    "Fetcher",
    "ItemContext",
    "PipelineErrorRecord",
    "RunLogger",
    "RunStatus",
    "RunSummary",
    "Service",
    "feed_time",
    "to_item",
]
