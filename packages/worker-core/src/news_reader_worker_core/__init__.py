"""Shared worker library: interfaces, conversion and the batch runner (specs 007 and 009)."""

from .backoff import MAX_DELAY_SECONDS, next_poll_at
from .convert import ConversionError, ItemContext, feed_time, to_item
from .errors import MAX_FIRES_PER_HOUR, DbErrorHandler, HttpRoutine
from .fingerprint import Fingerprint, fingerprint
from .http import FetchFailure, PoliteClient, PoliteResponse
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
from .postgrest import PostgrestStorage
from .redact import RedactingFilter, redact
from .runner import PassResult, main, run_loop, run_pass, run_worker
from .runs import DbRunLogger
from .settings import SettingsError, WorkerSettings
from .storage import ClaimedTarget, Storage, StorageError, TargetUpdate, item_key

__all__ = [
    "MAX_DELAY_SECONDS",
    "MAX_FIRES_PER_HOUR",
    "ClaimedTarget",
    "ConversionError",
    "DbErrorHandler",
    "DbRunLogger",
    "ErrorHandler",
    "FeedRunEntry",
    "FetchFailure",
    "FetchResult",
    "FetchTarget",
    "Fetcher",
    "Fingerprint",
    "HttpRoutine",
    "ItemContext",
    "PassResult",
    "PipelineErrorRecord",
    "PoliteClient",
    "PoliteResponse",
    "PostgrestStorage",
    "RedactingFilter",
    "RunLogger",
    "RunStatus",
    "RunSummary",
    "Service",
    "SettingsError",
    "Storage",
    "StorageError",
    "TargetUpdate",
    "WorkerSettings",
    "feed_time",
    "fingerprint",
    "item_key",
    "main",
    "next_poll_at",
    "redact",
    "run_loop",
    "run_pass",
    "run_worker",
    "to_item",
]
