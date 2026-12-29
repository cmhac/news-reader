"""The `run` command."""

import json
import logging
from typing import Any

import httpx
import pytest
from alerts_fakes import ENV, SECRET, FakeAlertsStore, device
from news_reader_alerts import cli
from news_reader_alerts.senders import FcmSender, WebPushSender
from news_reader_alerts.settings import AlertsSettings
from news_reader_alerts.store import Due, PostgrestAlertsStore

ACCOUNT = json.dumps({"project_id": "p", "client_email": "e@p.test", "private_key": "pk-secret"})
FULL = {
    **ENV,
    "VAPID_PRIVATE_KEY": "vapid-secret",
    "VAPID_SUBJECT": "mailto:o@r.test",
    "FCM_SERVICE_ACCOUNT_JSON": ACCOUNT,
}


class Client(httpx.AsyncClient):
    def __init__(self) -> None:
        super().__init__(transport=httpx.MockTransport(lambda r: httpx.Response(200, json={})))
        self.closed = False

    async def aclose(self) -> None:
        self.closed = True
        await super().aclose()


def call(store: FakeAlertsStore, argv: list[str], env: dict[str, str], seen: list[Any]) -> int:
    def senders(alerts: AlertsSettings, client: httpx.AsyncClient) -> dict[str, Any]:
        seen.append(client)
        return cli.default_senders(alerts, client)

    return cli.main(
        argv, env, store_factory=lambda s: store, sender_factory=senders, client_factory=Client
    )


def test_run_prints_the_report_and_closes_everything(capsys: pytest.CaptureFixture[str]) -> None:
    store, seen = FakeAlertsStore(), []
    assert call(store, ["run"], FULL, seen) == 0
    assert capsys.readouterr().out.startswith("alerts: 0 due")
    assert store.closed and seen[0].closed


def test_an_aborted_pass_exits_one(capsys: pytest.CaptureFixture[str]) -> None:
    store = FakeAlertsStore([Due("o1", 1, False)], [device(1)])
    store.fail_on.add("due")
    assert call(store, ["run"], FULL, []) == 1
    assert "aborted" in capsys.readouterr().out


def test_bad_options_and_settings_exit_two(capsys: pytest.CaptureFixture[str]) -> None:
    assert call(FakeAlertsStore(), [], FULL, []) == 2
    assert call(FakeAlertsStore(), ["run"], {}, []) == 2
    assert "SUPABASE_URL" in capsys.readouterr().err


def test_help_exits_zero() -> None:
    assert call(FakeAlertsStore(), ["--help"], FULL, []) == 0


def test_missing_sender_settings_are_logged_by_name(caplog: pytest.LogCaptureFixture) -> None:
    caplog.set_level(logging.WARNING)
    assert call(FakeAlertsStore(), ["run"], ENV, []) == 0
    assert "VAPID_PRIVATE_KEY" in caplog.text and "FCM_SERVICE_ACCOUNT_JSON" in caplog.text


def test_default_senders_follow_the_settings() -> None:
    client = httpx.AsyncClient()
    both = cli.default_senders(AlertsSettings.from_env(FULL), client)
    assert isinstance(both["web"], WebPushSender) and isinstance(both["android"], FcmSender)
    assert cli.default_senders(AlertsSettings.from_env({}), client) == {}


def test_secrets_are_redacted_from_logs() -> None:
    store = FakeAlertsStore()
    call(store, ["run"], FULL, [])
    handler = logging.getLogger().handlers[0]
    record = logging.LogRecord(
        "x", logging.INFO, "f", 1, f"{SECRET} vapid-secret pk-secret", None, None
    )
    for flt in handler.filters:
        flt.filter(record)
    assert "secret" not in record.getMessage().replace("[redacted]", "")


def test_defaults_build_the_real_store_and_client(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(PostgrestAlertsStore, "due", lambda self, now: _empty())
    monkeypatch.setattr(PostgrestAlertsStore, "admins_due", lambda self, now: _empty())
    monkeypatch.setattr(PostgrestAlertsStore, "targets", lambda self, owners: _empty())
    for name in ("create_run", "finish_run"):
        monkeypatch.setattr(PostgrestAlertsStore, name, _fake(name))
    for key, value in FULL.items():
        monkeypatch.setenv(key, value)
    assert cli.main(["run"]) == 0


async def _empty() -> list[Any]:
    return []


def _fake(name: str) -> Any:
    async def method(self: Any, *args: Any) -> Any:
        import uuid

        return uuid.uuid4() if name == "create_run" else None

    return method


def test_the_module_entry_point_imports() -> None:
    import importlib

    entry = importlib.import_module("news_reader_alerts.__main__")
    assert entry.main is cli.main
