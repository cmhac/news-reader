from __future__ import annotations

import pytest
from news_reader_enrichment.config import Settings
from news_reader_worker_core import SettingsError

BASE = {
    "SUPABASE_URL": "https://x.supabase.co/",
    "SUPABASE_SERVICE_ROLE_KEY": "key",
    "WORKER_CONTACT": "ops@example.com",
}


def test_defaults_and_user_agent() -> None:
    s = Settings.from_env(BASE)
    assert s.worker.supabase_url == "https://x.supabase.co"
    assert (s.min_domain_interval, s.batch_size, s.time_budget, s.max_attempts) == (
        5.0,
        50,
        180.0,
        5,
    )
    assert s.lease_seconds == 300.0
    assert s.full_user_agent == "NewsReaderBot/1.0 (+ops@example.com)"


def test_overrides() -> None:
    s = Settings.from_env(
        {
            **BASE,
            "WORKER_BATCH_SIZE": "7",
            "ENRICHMENT_MIN_DOMAIN_INTERVAL_SECONDS": "1.5",
            "ENRICHMENT_MAX_ATTEMPTS": "3",
            "ENRICHMENT_TIME_BUDGET_SECONDS": "60",
        }
    )
    assert (s.batch_size, s.min_domain_interval, s.max_attempts, s.time_budget) == (7, 1.5, 3, 60.0)


@pytest.mark.parametrize("name", list(BASE))
def test_missing_required_is_reported_by_name(name: str) -> None:
    env = {k: v for k, v in BASE.items() if k != name}
    with pytest.raises(SettingsError) as info:
        Settings.from_env(env)
    assert name in info.value.names


@pytest.mark.parametrize("value", ["abc", "0", "-3"])
def test_bad_enrichment_number(value: str) -> None:
    with pytest.raises(SettingsError) as info:
        Settings.from_env({**BASE, "ENRICHMENT_BATCH_SIZE": "5", "ENRICHMENT_MAX_ATTEMPTS": value})
    assert info.value.names == ["ENRICHMENT_MAX_ATTEMPTS"]


def test_worker_and_enrichment_problems_are_reported_together() -> None:
    with pytest.raises(SettingsError) as info:
        Settings.from_env({"ENRICHMENT_TIME_BUDGET_SECONDS": "x"})
    assert (
        "ENRICHMENT_TIME_BUDGET_SECONDS" in info.value.names and "SUPABASE_URL" in info.value.names
    )
