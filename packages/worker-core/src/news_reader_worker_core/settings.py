"""Worker configuration from the environment (data-model.md WorkerSettings)."""

from __future__ import annotations

import os
import socket
from collections.abc import Mapping
from dataclasses import dataclass, field

__all__ = ["SettingsError", "WorkerSettings"]


class SettingsError(ValueError):
    """Configuration is missing or invalid; `names` lists the variables, never their values."""

    def __init__(self, names: list[str]) -> None:
        super().__init__("missing or invalid configuration: " + ", ".join(names))
        self.names = names


def _number(
    env: Mapping[str, str],
    name: str,
    default: float,
    low: float,
    high: float,
    bad: list[str],
    *,
    integer: bool = True,
) -> float:
    raw = env.get(name)
    if raw is None or raw == "":
        return default
    try:
        value = int(raw) if integer else float(raw)
    except ValueError:
        bad.append(name)
        return default
    if not low <= value <= high:
        bad.append(name)
        return default
    return value


@dataclass(frozen=True)
class WorkerSettings:
    supabase_url: str = field(repr=False)
    service_key: str = field(repr=False)
    user_agent_name: str
    user_agent_contact: str
    instance: str
    batch_size: int
    concurrency: int
    lease_seconds: int
    loop_interval_seconds: int
    fetch_timeout_seconds: int
    min_host_interval_seconds: float
    routine_enabled: bool
    routine_url: str | None = field(repr=False)
    routine_token: str | None = field(repr=False)

    @classmethod
    def from_env(cls, env: Mapping[str, str] | None = None) -> WorkerSettings:
        source = os.environ if env is None else env
        bad: list[str] = []
        for name in ("SUPABASE_URL", "SUPABASE_SECRET_KEY", "POLLER_CONTACT"):
            if not source.get(name):
                bad.append(name)
        batch = int(_number(source, "WORKER_BATCH_SIZE", 50, 1, 500, bad))
        concurrency = int(_number(source, "WORKER_CONCURRENCY", 8, 1, 64, bad))
        lease = int(_number(source, "WORKER_LEASE_SECONDS", 300, 30, 3600, bad))
        loop = int(_number(source, "WORKER_LOOP_INTERVAL_SECONDS", 60, 1, 86400, bad))
        timeout = int(_number(source, "WORKER_FETCH_TIMEOUT_SECONDS", 20, 1, 300, bad))
        spacing = float(
            _number(source, "WORKER_MIN_HOST_INTERVAL_SECONDS", 1.0, 0, 3600, bad, integer=False)
        )
        if bad:
            raise SettingsError(sorted(set(bad)))
        return cls(
            supabase_url=source["SUPABASE_URL"].rstrip("/"),
            service_key=source["SUPABASE_SECRET_KEY"],
            user_agent_name=source.get("POLLER_USER_AGENT") or "NewsReaderBot/1.0",
            user_agent_contact=source["POLLER_CONTACT"],
            instance=source.get("WORKER_INSTANCE") or socket.gethostname(),
            batch_size=batch,
            concurrency=concurrency,
            lease_seconds=lease,
            loop_interval_seconds=loop,
            fetch_timeout_seconds=timeout,
            min_host_interval_seconds=spacing,
            routine_enabled=source.get("CLAUDE_ROUTINE_ENABLED") == "true",
            routine_url=source.get("CLAUDE_ROUTINE_URL") or None,
            routine_token=source.get("CLAUDE_ROUTINE_TOKEN") or None,
        )

    def secrets(self) -> list[str]:
        """Every secret value, for redaction."""
        values = [self.service_key, self.routine_url, self.routine_token]
        return [value for value in values if value]
