"""Gmail worker configuration from the environment (contracts/package-api.md)."""

from __future__ import annotations

import os
from collections.abc import Mapping
from dataclasses import dataclass

from news_reader_worker_core import SettingsError, WorkerSettings

__all__ = ["GmailSettings"]

MIB = 1024 * 1024


def _int(
    env: Mapping[str, str], name: str, default: int, low: int, high: int, bad: list[str]
) -> int:
    raw = env.get(name)
    if raw is None or raw == "":
        return default
    try:
        value = int(raw)
    except ValueError:
        bad.append(name)
        return default
    if not low <= value <= high:
        bad.append(name)
        return default
    return value


@dataclass(frozen=True)
class GmailSettings:
    worker: WorkerSettings
    max_messages_per_reader: int
    run_deadline_seconds: int
    lookback_days: int
    max_html_bytes: int
    max_image_bytes: int
    max_images_bytes_per_mail: int
    max_skipped_errors: int = 20
    quota_units_per_minute: int = 5000

    @classmethod
    def from_env(cls, env: Mapping[str, str] | None = None) -> GmailSettings:
        source = os.environ if env is None else env
        bad: list[str] = []
        worker: WorkerSettings | None = None
        try:
            worker = WorkerSettings.from_env(source)
        except SettingsError as error:
            bad.extend(error.names)
        messages = _int(source, "GMAIL_MAX_MESSAGES_PER_READER", 150, 5, 2000, bad)
        deadline = _int(source, "GMAIL_RUN_DEADLINE_SECONDS", 480, 10, 3600, bad)
        lookback = _int(source, "GMAIL_LOOKBACK_DAYS", 30, 1, 365, bad)
        html = _int(source, "GMAIL_MAX_HTML_BYTES", 2 * MIB, 1024, 50 * MIB, bad)
        image = _int(source, "GMAIL_MAX_IMAGE_BYTES", 2 * MIB, 1024, 50 * MIB, bad)
        skips = _int(source, "GMAIL_MAX_SKIPPED_ERRORS", 20, 1, 1000, bad)
        quota = _int(source, "GMAIL_QUOTA_UNITS_PER_MINUTE", 5000, 100, 6000, bad)
        if bad or worker is None:
            raise SettingsError(sorted(set(bad)))
        return cls(worker, messages, deadline, lookback, html, image, 5 * image, skips, quota)
