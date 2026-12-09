"""Settings read from environment variables (names only in the repo; values set by hand)."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass


class ConfigError(ValueError):
    """A required variable is missing or a number is invalid."""


@dataclass(frozen=True)
class Settings:
    supabase_url: str
    service_key: str
    user_agent: str
    contact: str
    min_domain_interval: float = 5.0
    batch_size: int = 50
    time_budget: float = 180.0
    max_attempts: int = 5
    lease_seconds: float = 300.0

    @property
    def full_user_agent(self) -> str:
        return f"{self.user_agent} (contact: {self.contact})"

    @classmethod
    def from_env(cls, env: Mapping[str, str]) -> Settings:
        def need(name: str) -> str:
            value = env.get(name, "").strip()
            if not value:
                raise ConfigError(f"missing environment variable {name}")
            return value

        def number(name: str, default: float) -> float:
            raw = env.get(name, "").strip()
            if not raw:
                return default
            try:
                value = float(raw)
            except ValueError as error:
                raise ConfigError(f"{name} must be a number") from error
            if value <= 0:
                raise ConfigError(f"{name} must be positive")
            return value

        return cls(
            supabase_url=need("SUPABASE_URL").rstrip("/"),
            service_key=need("SUPABASE_SECRET_KEY"),
            user_agent=need("POLLER_USER_AGENT"),
            contact=need("POLLER_CONTACT"),
            min_domain_interval=number("ENRICHMENT_MIN_DOMAIN_INTERVAL_SECONDS", 5.0),
            batch_size=int(number("ENRICHMENT_BATCH_SIZE", 50)),
            time_budget=number("ENRICHMENT_TIME_BUDGET_SECONDS", 180.0),
            max_attempts=int(number("ENRICHMENT_MAX_ATTEMPTS", 5)),
        )
