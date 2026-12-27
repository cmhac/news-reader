"""The `ingest` command (contracts/cli.md)."""

import importlib
import logging
from collections.abc import Iterator
from datetime import datetime, tzinfo
from typing import Any

import httpx
import pytest
from bsky_fakes import NOW, SECRET, FakeResolver, World, account, settings
from news_reader_news_bluesky import cli, ingest
from news_reader_news_bluesky.api import BlueskyClient
from news_reader_news_bluesky.ingest import Options
from news_reader_news_bluesky.report import IngestReport
from news_reader_news_bluesky.shortlinks import Resolver
from news_reader_news_bluesky.stream import PostStream
from test_bsky_ingest import recent

ENV = {
    "SUPABASE_URL": "https://db.test",
    "SUPABASE_SECRET_KEY": SECRET,
    "POLLER_CONTACT": "ops@reader.test",
}


class _FixedClock(datetime):
    """`datetime` whose now() is the fakes' NOW, so the fixture posts stay inside the backfill."""

    @classmethod
    def now(cls, tz: tzinfo | None = None) -> "_FixedClock":
        return cls.fromtimestamp(NOW.timestamp(), tz)


@pytest.fixture(autouse=True)
def fixed_clock(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    # main() has no clock argument, so pin the one run_ingest reads by default.
    monkeypatch.setattr(ingest, "datetime", _FixedClock)
    yield


def main(world: World, *argv: str, env: dict[str, str] | None = None) -> int:
    world.agents = []  # type: ignore[attr-defined]

    def resolver(agent: str) -> FakeResolver:
        world.agents.append(agent)  # type: ignore[attr-defined]
        return world.resolver

    return cli.main(
        ["ingest", *argv],
        ENV if env is None else env,
        store_factory=lambda _: world.store,
        bluesky_factory=lambda _: world.bluesky,
        resolver_factory=resolver,
    )


def world() -> World:
    made = World(account("plain_card", "wapo"))
    made.post(recent("plain_card", 5))
    return made


def test_a_pass_prints_the_report_and_exits_0(capsys: pytest.CaptureFixture[str]) -> None:
    one = world()
    assert main(one) == 0
    out = capsys.readouterr().out
    assert out.startswith("ingest: accounts read 1, ok 1, failed 0")
    assert "account washingtonpost.com (wapo): posts 1, items new 1" in out
    assert SECRET not in out
    assert one.agents == ["NewsReaderBot/1.0 (+ops@reader.test)"]  # type: ignore[attr-defined]
    assert (one.store.closed, one.bluesky.closed, one.resolver.closed) == (True, True, True)


def test_options_reach_the_pass(monkeypatch: pytest.MonkeyPatch) -> None:
    seen: list[Options] = []

    async def fake(settings: Any, options: Options, **_: Any) -> IngestReport:
        seen.append(options)
        return IngestReport()

    monkeypatch.setattr(cli, "run_ingest", fake)
    argv = ["--sources", "wapo, latimes", "--sources", "wapo,,miami-herald", "--force", "--dry-run"]
    argv += ["--budget", "60", "--backfill-hours", "168", "--refresh-hours", "0"]
    assert main(world(), *argv) == 0
    assert seen == [
        Options(
            sources=("wapo", "latimes", "miami-herald"),
            force=True,
            dry_run=True,
            budget=60,
            backfill_hours=168,
            refresh_hours=0,
        )
    ]
    assert main(world()) == 0
    assert seen[1] == Options()


def test_an_aborted_pass_exits_1(capsys: pytest.CaptureFixture[str]) -> None:
    broken = world()
    broken.store.fail_on = {"list_accounts"}
    assert main(broken) == 1
    assert "ingest aborted: StorageError" in capsys.readouterr().out
    assert broken.store.closed


@pytest.mark.parametrize(
    "argv",
    [
        ["--budget", "9"],
        ["--budget", "3001"],
        ["--budget", "soon"],
        ["--backfill-hours", "0"],
        ["--backfill-hours", "169"],
        ["--refresh-hours", "-1"],
        ["--refresh-hours", "721"],
        ["--no-such-option"],
        ["--force"],
    ],
)
def test_bad_options_exit_2_before_anything_runs(
    argv: list[str], capsys: pytest.CaptureFixture[str]
) -> None:
    one = world()
    assert main(one, *argv) == 2
    assert one.bluesky.calls == []
    assert one.store.writes == []
    assert capsys.readouterr().err


def test_no_command_and_help(capsys: pytest.CaptureFixture[str]) -> None:
    assert cli.main([], ENV) == 2
    assert cli.main(["ingest", "--help"], ENV) == 0
    assert "--sources" in capsys.readouterr().out


def test_an_unknown_source_exits_2_and_names_the_slug(capsys: pytest.CaptureFixture[str]) -> None:
    one = world()
    assert main(one, "--sources", "nope") == 2
    assert "no readable account for: nope" in capsys.readouterr().err
    assert one.bluesky.calls == []
    assert (one.store.closed, one.bluesky.closed, one.resolver.closed) == (True, True, True)


def test_missing_configuration_exits_2_naming_only_names(
    capsys: pytest.CaptureFixture[str],
) -> None:
    one = world()
    assert main(one, env={"SUPABASE_SECRET_KEY": SECRET}) == 2
    err = capsys.readouterr().err
    assert "POLLER_CONTACT" in err
    assert "SUPABASE_URL" in err
    assert SECRET not in err
    assert one.bluesky.calls == []


def test_logging_never_shows_the_key(caplog: pytest.LogCaptureFixture) -> None:
    assert main(world()) == 0
    filters = [f for handler in logging.getLogger().handlers for f in handler.filters]
    assert filters
    record = logging.LogRecord("x", logging.INFO, "x", 1, f"key {SECRET}", None, None)
    for one in filters:
        assert isinstance(one, logging.Filter)
        one.filter(record)
    assert SECRET not in record.getMessage()


def test_real_factories_are_the_defaults() -> None:
    entry_point = importlib.import_module("news_reader_news_bluesky.__main__")
    assert entry_point.main is cli.main
    defaults = cli.main.__kwdefaults__
    assert defaults["store_factory"].__name__ == "PostgrestNewsStore"
    assert defaults["resolver_factory"] is Resolver
    made = defaults["bluesky_factory"](settings(fetch_timeout_seconds=9))
    assert isinstance(made, BlueskyClient)
    assert made._client.headers["user-agent"] == "NewsReaderBot/1.0 (+ops@reader.test)"
    assert made._client.timeout == httpx.Timeout(9)


def test_the_sharer_key_comes_from_the_environment_and_is_never_logged(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    seen: list[dict[str, Any]] = []

    async def fake(settings: Any, options: Options, **given: Any) -> IngestReport:
        seen.append(given)
        logging.getLogger("x").warning("the key is %s", "test-sharer-key")
        return IngestReport()

    monkeypatch.setattr(cli, "run_ingest", fake)
    monkeypatch.setattr(logging.getLogger(), "handlers", [])
    lines: list[str] = []
    monkeypatch.setattr(
        logging.StreamHandler, "emit", lambda self, record: lines.append(record.getMessage())
    )
    assert main(world(), env={**ENV, "SHARER_KEY": "test-sharer-key"}) == 0
    assert main(world(), env={**ENV, "SHARER_KEY": ""}) == 0
    assert [given["sharer_key"] for given in seen] == ["test-sharer-key", None]
    assert all(isinstance(given["stream"], PostStream) for given in seen)
    assert "test-sharer-key" not in lines[0]
