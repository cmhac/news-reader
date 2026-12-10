from __future__ import annotations

import pytest
from gmail_fakes import make_settings
from news_reader_gmail_newsletters.settings import GmailSettings
from news_reader_worker_core import SettingsError

ENV = {
    "SUPABASE_URL": "https://x.example.com",
    "SUPABASE_SECRET_KEY": "k",
    "POLLER_CONTACT": "a@b.c",
}


def test_defaults() -> None:
    s = make_settings()
    assert s.max_messages_per_reader == 150
    assert s.run_deadline_seconds == 480
    assert s.lookback_days == 30
    assert s.max_html_bytes == 2 * 1024 * 1024
    assert s.max_image_bytes == 2 * 1024 * 1024
    assert s.max_images_bytes_per_mail == 10 * 1024 * 1024
    assert s.max_skipped_errors == 20


def test_overrides_and_empty_values() -> None:
    s = GmailSettings.from_env(
        {**ENV, "GMAIL_MAX_MESSAGES_PER_READER": "5", "GMAIL_LOOKBACK_DAYS": ""}
    )
    assert s.max_messages_per_reader == 5
    assert s.lookback_days == 30


def test_invalid_values_name_only_the_variable() -> None:
    env = {**ENV, "GMAIL_RUN_DEADLINE_SECONDS": "banana", "GMAIL_LOOKBACK_DAYS": "9999"}
    with pytest.raises(SettingsError) as raised:
        GmailSettings.from_env(env)
    assert raised.value.names == ["GMAIL_LOOKBACK_DAYS", "GMAIL_RUN_DEADLINE_SECONDS"]
    assert "banana" not in str(raised.value)


def test_missing_worker_variables_are_reported_with_the_rest() -> None:
    with pytest.raises(SettingsError) as raised:
        GmailSettings.from_env({"GMAIL_LOOKBACK_DAYS": "0"})
    assert "SUPABASE_URL" in raised.value.names
    assert "GMAIL_LOOKBACK_DAYS" in raised.value.names


def test_reads_the_process_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    for name, value in ENV.items():
        monkeypatch.setenv(name, value)
    assert GmailSettings.from_env().worker.supabase_url == "https://x.example.com"


@pytest.mark.parametrize(("raw", "value"), [("1", 1), ("1000", 1000), ("", 20)])
def test_max_skipped_errors(raw: str, value: int) -> None:
    assert make_settings(GMAIL_MAX_SKIPPED_ERRORS=raw).max_skipped_errors == value


@pytest.mark.parametrize("raw", ["0", "1001", "lots"])
def test_bad_max_skipped_errors_is_named(raw: str) -> None:
    with pytest.raises(SettingsError) as raised:
        GmailSettings.from_env({**ENV, "GMAIL_MAX_SKIPPED_ERRORS": raw})
    assert raised.value.names == ["GMAIL_MAX_SKIPPED_ERRORS"]


@pytest.mark.parametrize(("raw", "value"), [("100", 100), ("6000", 6000), ("", 5000)])
def test_quota_units_per_minute(raw: str, value: int) -> None:
    assert make_settings(GMAIL_QUOTA_UNITS_PER_MINUTE=raw).quota_units_per_minute == value


def test_quota_default() -> None:
    assert make_settings().quota_units_per_minute == 5000


@pytest.mark.parametrize("raw", ["99", "6001", "lots"])
def test_bad_quota_is_named(raw: str) -> None:
    with pytest.raises(SettingsError) as raised:
        GmailSettings.from_env({**ENV, "GMAIL_QUOTA_UNITS_PER_MINUTE": raw})
    assert raised.value.names == ["GMAIL_QUOTA_UNITS_PER_MINUTE"]
    assert raw not in str(raised.value)
