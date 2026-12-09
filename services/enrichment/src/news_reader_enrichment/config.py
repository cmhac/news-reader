"""Settings: the shared worker settings plus the few enrichment-only tuning values."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass

from news_reader_worker_core import SettingsError, WorkerSettings

DEFAULT_MIN_DOMAIN_INTERVAL = 5.0
DEFAULT_TIME_BUDGET = 180.0
DEFAULT_MAX_ATTEMPTS = 5


@dataclass(frozen=True)
class Settings:
    worker: WorkerSettings
    min_domain_interval: float = DEFAULT_MIN_DOMAIN_INTERVAL
    time_budget: float = DEFAULT_TIME_BUDGET
    max_attempts: int = DEFAULT_MAX_ATTEMPTS

    @property
    def batch_size(self) -> int:
        return self.worker.batch_size

    @property
    def lease_seconds(self) -> float:
        return float(self.worker.lease_seconds)

    @property
    def full_user_agent(self) -> str:
        return f"{self.worker.user_agent_name} (+{self.worker.user_agent_contact})"

    @classmethod
    def from_env(cls, env: Mapping[str, str]) -> Settings:
        """Raises `SettingsError` naming the bad variables, never their values."""
        bad: list[str] = []

        def number(name: str, default: float) -> float:
            raw = env.get(name, "").strip()
            if not raw:
                return default
            try:
                value = float(raw)
            except ValueError:
                bad.append(name)
                return default
            if value <= 0:
                bad.append(name)
                return default
            return value

        interval = number("ENRICHMENT_MIN_DOMAIN_INTERVAL_SECONDS", DEFAULT_MIN_DOMAIN_INTERVAL)
        budget = number("ENRICHMENT_TIME_BUDGET_SECONDS", DEFAULT_TIME_BUDGET)
        attempts = int(number("ENRICHMENT_MAX_ATTEMPTS", DEFAULT_MAX_ATTEMPTS))
        try:
            worker = WorkerSettings.from_env(env)
        except SettingsError as error:
            raise SettingsError(sorted({*error.names, *bad})) from error
        if bad:
            raise SettingsError(sorted(set(bad)))
        return cls(worker, interval, budget, attempts)
