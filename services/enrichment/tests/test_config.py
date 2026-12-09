from __future__ import annotations

import pytest
from news_reader_enrichment.config import ConfigError, Settings

BASE = {
    "SUPABASE_URL": "https://x.supabase.co/",
    "SUPABASE_SECRET_KEY": "key",
    "POLLER_USER_AGENT": "NewsReaderBot/1.0",
    "POLLER_CONTACT": "ops@example.com",
}


def test_defaults_and_user_agent() -> None:
    s = Settings.from_env(BASE)
    assert s.supabase_url == "https://x.supabase.co"
    assert (s.min_domain_interval, s.batch_size, s.time_budget, s.max_attempts) == (
        5.0,
        50,
        180.0,
        5,
    )
    assert s.full_user_agent == "NewsReaderBot/1.0 (contact: ops@example.com)"


def test_overrides() -> None:
    s = Settings.from_env(
        {**BASE, "ENRICHMENT_BATCH_SIZE": "7", "ENRICHMENT_MIN_DOMAIN_INTERVAL_SECONDS": "1.5"}
    )
    assert s.batch_size == 7
    assert s.min_domain_interval == 1.5


@pytest.mark.parametrize("name", list(BASE))
def test_missing_required(name: str) -> None:
    env = {k: v for k, v in BASE.items() if k != name}
    with pytest.raises(ConfigError, match=name):
        Settings.from_env(env)


@pytest.mark.parametrize("value", ["abc", "0", "-3"])
def test_bad_number(value: str) -> None:
    with pytest.raises(ConfigError):
        Settings.from_env({**BASE, "ENRICHMENT_BATCH_SIZE": value})
