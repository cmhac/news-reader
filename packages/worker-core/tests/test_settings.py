from __future__ import annotations

import pytest
from news_reader_worker_core.settings import SettingsError, WorkerSettings

BASE = {
    "SUPABASE_URL": "https://x.supabase.co",
    "SUPABASE_SECRET_KEY": "service-secret",
    "POLLER_CONTACT": "https://example.org/contact",
}


def test_defaults() -> None:
    s = WorkerSettings.from_env(BASE)
    assert s.fetch_timeout_seconds == 20
    assert s.routine_enabled is False
    assert s.user_agent_name == "NewsReaderBot/1.0"
    assert s.routine_url is None
    assert s.instance


def test_overrides_and_instance() -> None:
    s = WorkerSettings.from_env(
        {**BASE, "WORKER_FETCH_TIMEOUT_SECONDS": "5", "WORKER_INSTANCE": "a"}
    )
    assert (s.fetch_timeout_seconds, s.instance) == (5, "a")


def test_missing_required_names_all_variables_without_values() -> None:
    with pytest.raises(SettingsError) as info:
        WorkerSettings.from_env({"SUPABASE_SECRET_KEY": "service-secret"})
    assert info.value.names == ["POLLER_CONTACT", "SUPABASE_URL"]
    assert "service-secret" not in str(info.value)


@pytest.mark.parametrize(
    ("name", "value"),
    [
        ("WORKER_FETCH_TIMEOUT_SECONDS", "0"),
        ("WORKER_FETCH_TIMEOUT_SECONDS", "301"),
        ("WORKER_FETCH_TIMEOUT_SECONDS", "abc"),
        ("WORKER_FETCH_TIMEOUT_SECONDS", "1.5"),
    ],
)
def test_out_of_range_or_not_a_number(name: str, value: str) -> None:
    with pytest.raises(SettingsError) as info:
        WorkerSettings.from_env({**BASE, name: value})
    assert info.value.names == [name]
    assert value not in str(info.value) or value.isdigit()


def test_routine_enabled_only_for_exact_true() -> None:
    assert WorkerSettings.from_env({**BASE, "CLAUDE_ROUTINE_ENABLED": "true"}).routine_enabled
    assert not WorkerSettings.from_env({**BASE, "CLAUDE_ROUTINE_ENABLED": "TRUE"}).routine_enabled
    assert not WorkerSettings.from_env({**BASE, "CLAUDE_ROUTINE_ENABLED": "1"}).routine_enabled


def test_repr_hides_secrets() -> None:
    s = WorkerSettings.from_env(
        {
            **BASE,
            "CLAUDE_ROUTINE_URL": "https://hook.example/abc",
            "CLAUDE_ROUTINE_TOKEN": "tok-123",
        }
    )
    text = repr(s)
    for secret in ("service-secret", "https://hook.example/abc", "tok-123"):
        assert secret not in text
    assert s.secrets() == ["service-secret", "https://hook.example/abc", "tok-123"]


def test_secrets_skips_unset() -> None:
    assert WorkerSettings.from_env(BASE).secrets() == ["service-secret"]


def test_from_env_defaults_to_process_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    for key, value in BASE.items():
        monkeypatch.setenv(key, value)
    assert WorkerSettings.from_env().supabase_url == "https://x.supabase.co"


def test_user_agent_name_can_be_set() -> None:
    assert (
        WorkerSettings.from_env({**BASE, "POLLER_USER_AGENT": "MyBot/2"}).user_agent_name
        == "MyBot/2"
    )


def test_settings_of_the_removed_runner_are_gone_and_ignored() -> None:
    s = WorkerSettings.from_env({**BASE, "WORKER_BATCH_SIZE": "not a number"})
    for name in ("batch_size", "concurrency", "lease_seconds", "loop_interval_seconds"):
        assert not hasattr(s, name)
    assert not hasattr(s, "min_host_interval_seconds")
