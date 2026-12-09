from __future__ import annotations

import pytest
from news_reader_news_fetchers.policy import DEFAULT_USER_AGENT, FetchPolicy


def test_defaults_match_the_spec() -> None:
    p = FetchPolicy()
    assert p.user_agent == DEFAULT_USER_AGENT
    assert "NewsReaderWorker" in p.user_agent and "Mozilla" not in p.user_agent
    assert (p.max_concurrency, p.per_host_limit, p.per_host_spacing_s) == (20, 2, 1.0)
    assert (p.connect_timeout_s, p.total_timeout_s) == (10.0, 30.0)
    assert p.max_body_bytes == 5 * 1024 * 1024
    assert (p.max_retries, p.retry_delays_s, p.retry_after_ceiling_s) == (2, (1.0, 2.0), 30.0)
    assert (p.max_redirects, p.batch_budget_s) == (5, 240.0)


def test_from_env_overrides() -> None:
    p = FetchPolicy.from_env(
        {
            "NEWS_FETCH_USER_AGENT": "Custom/1 (+https://x.test)",
            "NEWS_FETCH_CONCURRENCY": "5",
            "NEWS_FETCH_PER_HOST": "1",
            "NEWS_FETCH_BUDGET_SECONDS": "100",
            "NEWS_FETCH_TIMEOUT_SECONDS": "12.5",
            "NEWS_FETCH_MAX_BODY_BYTES": "2048",
        }
    )
    assert p.user_agent == "Custom/1 (+https://x.test)"
    assert (p.max_concurrency, p.per_host_limit, p.batch_budget_s) == (5, 1, 100.0)
    assert (p.total_timeout_s, p.max_body_bytes) == (12.5, 2048)


def test_from_env_empty_uses_defaults() -> None:
    assert FetchPolicy.from_env({}) == FetchPolicy()
    assert FetchPolicy.from_env({"NEWS_FETCH_CONCURRENCY": ""}) == FetchPolicy()


@pytest.mark.parametrize(
    ("name", "value"),
    [
        ("NEWS_FETCH_CONCURRENCY", "0"),
        ("NEWS_FETCH_CONCURRENCY", "abc"),
        ("NEWS_FETCH_PER_HOST", "-1"),
        ("NEWS_FETCH_BUDGET_SECONDS", "0"),
        ("NEWS_FETCH_TIMEOUT_SECONDS", "nan"),
        ("NEWS_FETCH_MAX_BODY_BYTES", "10"),
    ],
)
def test_invalid_values_name_only_the_variable(name: str, value: str) -> None:
    with pytest.raises(ValueError, match=name) as info:
        FetchPolicy.from_env({name: value})
    assert name in str(info.value)


def test_user_agent_must_not_be_blank_or_browser_like() -> None:
    with pytest.raises(ValueError, match="NEWS_FETCH_USER_AGENT"):
        FetchPolicy.from_env({"NEWS_FETCH_USER_AGENT": "Mozilla/5.0 (X11) Chrome/120"})


def test_every_limit_has_an_environment_override() -> None:
    p = FetchPolicy.from_env(
        {
            "NEWS_FETCH_PER_HOST_SPACING_SECONDS": "0.5",
            "NEWS_FETCH_CONNECT_TIMEOUT_SECONDS": "3",
            "NEWS_FETCH_MAX_RETRIES": "0",
            "NEWS_FETCH_RETRY_AFTER_CEILING_SECONDS": "10",
            "NEWS_FETCH_MAX_REDIRECTS": "2",
        }
    )
    assert (p.per_host_spacing_s, p.connect_timeout_s, p.max_retries) == (0.5, 3.0, 0)
    assert (p.retry_after_ceiling_s, p.max_redirects) == (10.0, 2)


def test_retry_override_below_zero_is_rejected() -> None:
    with pytest.raises(ValueError, match="NEWS_FETCH_MAX_RETRIES"):
        FetchPolicy.from_env({"NEWS_FETCH_MAX_RETRIES": "-1"})


def test_shared_worker_names_build_the_user_agent() -> None:
    both = FetchPolicy.from_env(
        {"POLLER_USER_AGENT": "NewsReaderBot/1.0", "POLLER_CONTACT": "ops@example.test"}
    )
    assert both.user_agent == "NewsReaderBot/1.0 (+ops@example.test)"
    assert (
        FetchPolicy.from_env({"POLLER_USER_AGENT": "NewsReaderBot/1.0"}).user_agent
        == "NewsReaderBot/1.0"
    )
    own = FetchPolicy.from_env({"NEWS_FETCH_USER_AGENT": "Own/1", "POLLER_USER_AGENT": "Shared/1"})
    assert own.user_agent == "Own/1"
    assert (
        FetchPolicy.from_env({"POLLER_CONTACT": "ops@example.test"}).user_agent
        == DEFAULT_USER_AGENT
    )
