"""The alerts worker's own settings (research R10)."""

import json

from news_reader_alerts.settings import AlertsSettings

ACCOUNT = {"project_id": "p", "client_email": "a@p.test", "private_key": "pk-value"}


def test_all_settings_present_turn_both_senders_on() -> None:
    alerts = AlertsSettings.from_env(
        {
            "VAPID_PRIVATE_KEY": " key ",
            "VAPID_SUBJECT": "mailto:ops@reader.test",
            "FCM_SERVICE_ACCOUNT_JSON": json.dumps(ACCOUNT),
        }
    )
    assert alerts.web_push and alerts.fcm
    assert alerts.vapid_private_key == "key"
    assert alerts.problems == ()
    assert alerts.secrets() == ["key", "pk-value"]
    assert "key" not in repr(alerts) and "pk-value" not in repr(alerts)


def test_missing_settings_turn_senders_off_and_name_the_variable() -> None:
    alerts = AlertsSettings.from_env({})
    assert not alerts.web_push and not alerts.fcm
    assert alerts.secrets() == []
    assert any("VAPID_PRIVATE_KEY" in p for p in alerts.problems)
    assert any("FCM_SERVICE_ACCOUNT_JSON" in p for p in alerts.problems)


def test_a_bad_subject_turns_web_push_off() -> None:
    alerts = AlertsSettings.from_env({"VAPID_PRIVATE_KEY": "k", "VAPID_SUBJECT": "ops@reader.test"})
    assert not alerts.web_push
    assert alerts.vapid_subject is None
    assert any("must start with mailto:" in p for p in alerts.problems)


def test_https_subject_is_accepted() -> None:
    alerts = AlertsSettings.from_env(
        {"VAPID_PRIVATE_KEY": "k", "VAPID_SUBJECT": "https://reader.test"}
    )
    assert alerts.web_push and alerts.vapid_subject == "https://reader.test"


def test_unreadable_or_incomplete_service_accounts_turn_android_off() -> None:
    for raw in ("not json", json.dumps(["list"]), json.dumps({"project_id": "p"})):
        alerts = AlertsSettings.from_env({"FCM_SERVICE_ACCOUNT_JSON": raw})
        assert not alerts.fcm
        assert any("not a service account key" in p for p in alerts.problems)


def test_an_account_without_a_private_key_has_no_secret_to_hide() -> None:
    alerts = AlertsSettings.from_env(
        {"FCM_SERVICE_ACCOUNT_JSON": json.dumps({"project_id": "p", "client_email": "e"})}
    )
    assert alerts.fcm and alerts.secrets() == []
