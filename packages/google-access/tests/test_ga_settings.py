import pytest
from ga_fakes import ENV
from news_reader_google_access import GoogleSettings, SettingsError


def test_reads_all_values_and_hides_them_in_repr() -> None:
    settings = GoogleSettings.from_env(ENV)
    assert settings.client_id == "client-id-SECRET"
    assert "SECRET" not in repr(settings)
    assert "service-key-SECRET" in settings.secrets()


def test_names_missing_variables_only() -> None:
    env = {k: v for k, v in ENV.items() if k not in ("GOOGLE_CLIENT_SECRET", "SUPABASE_URL")}
    with pytest.raises(SettingsError) as info:
        GoogleSettings.from_env(env)
    assert info.value.names == ["GOOGLE_CLIENT_SECRET", "SUPABASE_URL"]
    assert "SECRET" not in str(info.value).replace("GOOGLE_CLIENT_SECRET", "")


def test_missing_only_google_variables() -> None:
    env = {k: v for k, v in ENV.items() if not k.startswith("GOOGLE")}
    with pytest.raises(SettingsError) as info:
        GoogleSettings.from_env(env)
    assert info.value.names == ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"]


def test_reads_the_process_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    for key, value in ENV.items():
        monkeypatch.setenv(key, value)
    assert GoogleSettings.from_env().supabase_url == "https://example.supabase.co"
