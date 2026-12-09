import pytest
from ga_fakes import ENV, FakeServers
from news_reader_google_access import cli
from news_reader_google_access.check import REQUIRED, CheckResult, run_checks


def by_name(results: list[CheckResult]) -> dict[str, CheckResult]:
    return {result.name: result for result in results}


async def test_all_ready() -> None:
    servers = FakeServers()
    servers.stored = None
    servers.google_status = 400
    servers.google_body = {"error": "invalid_grant"}
    results = by_name(await run_checks(ENV, servers))
    for name in ("variables", "Google client", "Supabase Google provider", "token storage"):
        assert results[name].status == "ready"
    assert results["email sending"].status == "by hand"


async def test_missing_variables_names_only() -> None:
    env = {k: v for k, v in ENV.items() if k != "GOOGLE_CLIENT_SECRET"}
    results = by_name(await run_checks(env, FakeServers()))
    assert results["variables"].detail == "not set: GOOGLE_CLIENT_SECRET"
    assert results["token storage"].status == "missing"
    assert all("SECRET-" not in r.detail for r in results.values())


async def test_reads_process_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in REQUIRED:
        monkeypatch.delenv(name, raising=False)
    results = by_name(await run_checks(None, FakeServers()))
    assert results["variables"].status == "missing"


async def test_bad_google_client_and_unreachable() -> None:
    servers = FakeServers()
    servers.google_status = 401
    servers.google_body = {"error": "invalid_client"}
    assert (
        by_name(await run_checks(ENV, servers))["Google client"].detail
        == "Google answered invalid_client"
    )
    servers.google_body = {}
    assert "401" in by_name(await run_checks(ENV, servers))["Google client"].detail
    servers.raise_on = "oauth2.googleapis.com"
    assert (
        by_name(await run_checks(ENV, servers))["Google client"].detail
        == "Google could not be reached"
    )


async def test_provider_off_unreadable_and_storage_failures() -> None:
    servers = FakeServers()
    servers.settings_body = {"external": {"google": False}}
    assert (
        by_name(await run_checks(ENV, servers))["Supabase Google provider"].detail
        == "Google provider is off"
    )
    servers.settings_body = ["not", "a", "dict"]
    assert (
        by_name(await run_checks(ENV, servers))["Supabase Google provider"].detail
        == "settings could not be read"
    )
    servers.raise_on = "supabase.co"
    results = by_name(await run_checks(ENV, servers))
    assert results["Supabase Google provider"].status == "missing"
    assert results["token storage"].detail == "the database could not be reached"
    servers.raise_on = None
    servers.db_status = 404
    assert "404" in by_name(await run_checks(ENV, servers))["token storage"].detail


def test_cli_usage_and_exit_codes(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    assert cli.main(["nope"]) == 2
    for name in REQUIRED:
        monkeypatch.delenv(name, raising=False)
    assert cli.main(["check"]) == 1
    out = capsys.readouterr().out
    assert "missing  variables: not set:" in out
    assert "by hand" in out


def test_cli_exit_zero_when_ready(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    async def ready(*_a: object, **_k: object) -> list[CheckResult]:
        return [CheckResult("x", "ready"), CheckResult("y", "by hand", "do it")]

    monkeypatch.setattr(cli, "run_checks", ready)
    assert cli.main(["check"]) == 0
    assert cli.main() in (0, 2)


def test_module_entry(monkeypatch: pytest.MonkeyPatch) -> None:
    import runpy
    import sys

    monkeypatch.setattr(sys, "argv", ["google-access", "bad"])
    with pytest.raises(SystemExit) as info:
        runpy.run_module("news_reader_google_access", run_name="__main__")
    assert info.value.code == 2
