"""Fixed limits for polite fetching, with environment overrides (names only are documented)."""

from __future__ import annotations

import math
import os
from collections.abc import Mapping
from dataclasses import dataclass

DEFAULT_USER_AGENT = "NewsReaderWorker/0.1 (+https://news-reader.chrishacker.io)"


def _number(env: Mapping[str, str], name: str, kind: type[int | float], low: float) -> float | None:
    raw = env.get(name, "").strip()
    if not raw:
        return None
    try:
        value = kind(raw)
    except ValueError:
        raise ValueError(f"{name} must be a number") from None
    if isinstance(value, float) and not math.isfinite(value) or value < low:
        raise ValueError(f"{name} must be at least {low}")
    return value


@dataclass(frozen=True)
class FetchPolicy:
    user_agent: str = DEFAULT_USER_AGENT
    max_concurrency: int = 20
    per_host_limit: int = 2
    per_host_spacing_s: float = 1.0
    connect_timeout_s: float = 10.0
    total_timeout_s: float = 30.0
    max_body_bytes: int = 5 * 1024 * 1024
    max_retries: int = 2
    retry_delays_s: tuple[float, ...] = (1.0, 2.0)
    retry_after_ceiling_s: float = 30.0
    max_redirects: int = 5
    batch_budget_s: float = 240.0

    @classmethod
    def from_env(cls, env: Mapping[str, str] | None = None) -> FetchPolicy:
        source = os.environ if env is None else env
        changes: dict[str, object] = {}
        agent = source.get("NEWS_FETCH_USER_AGENT", "").strip()
        if not agent:  # the worker-wide names every service shares
            name = source.get("POLLER_USER_AGENT", "").strip()
            contact = source.get("POLLER_CONTACT", "").strip()
            agent = f"{name} (+{contact})" if name and contact else name
        if agent:
            if "mozilla" in agent.lower():
                raise ValueError("NEWS_FETCH_USER_AGENT must identify the worker, not a browser")
            changes["user_agent"] = agent
        for name, field, kind, low in (
            ("NEWS_FETCH_CONCURRENCY", "max_concurrency", int, 1),
            ("NEWS_FETCH_PER_HOST", "per_host_limit", int, 1),
            ("NEWS_FETCH_BUDGET_SECONDS", "batch_budget_s", float, 1),
            ("NEWS_FETCH_TIMEOUT_SECONDS", "total_timeout_s", float, 1),
            ("NEWS_FETCH_MAX_BODY_BYTES", "max_body_bytes", int, 1024),
            ("NEWS_FETCH_PER_HOST_SPACING_SECONDS", "per_host_spacing_s", float, 0),
            ("NEWS_FETCH_CONNECT_TIMEOUT_SECONDS", "connect_timeout_s", float, 1),
            ("NEWS_FETCH_MAX_RETRIES", "max_retries", int, 0),
            ("NEWS_FETCH_RETRY_AFTER_CEILING_SECONDS", "retry_after_ceiling_s", float, 0),
            ("NEWS_FETCH_MAX_REDIRECTS", "max_redirects", int, 0),
        ):
            value = _number(source, name, kind, low)
            if value is not None:
                changes[field] = value
        return cls(**changes)  # type: ignore[arg-type]
