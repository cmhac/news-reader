import datetime as dt
import io
import json
from pathlib import Path

import pytest
from source_admin.catalogue import MemoryCatalogue
from source_admin.cli import main
from source_admin.directory import BlueskyDirectory

from tests.fakes import FakeDirectory, catalogue_with_wapo
from tests.test_seed import GOOD

# A fixed day far from any real one: the fake catalogue stamps accounts with the real clock.
TODAY = dt.date(2031, 3, 4)


def run(
    *argv: str,
    cat: MemoryCatalogue | None = None,
    directory: FakeDirectory | None = None,
    answer: bool = False,
) -> tuple[int, str, str]:
    out, err = io.StringIO(), io.StringIO()
    code = main(
        list(argv),
        catalogue=cat,
        directory_factory=lambda: directory or FakeDirectory(),
        today=lambda: TODAY,
        confirm=lambda _: answer,
        out=out,
        err=err,
    )
    return code, out.getvalue(), err.getvalue()


def test_add_an_account_and_its_source_in_one_command() -> None:
    cat = MemoryCatalogue()
    code, out, _ = run(
        "account", "add", "washingtonpost.com", "--source", "wapo",
        "--name", "The Washington Post", "--domain", "washingtonpost.com", "--paywalled",
        cat=cat,
    )  # fmt: skip
    assert code == 0
    assert "proof: the handle is on the source's own domain" in out
    assert "created source wapo and added account washingtonpost.com to wapo" in out
    assert cat.list_sources()[0].paywalled is True


def test_no_proof_asks_and_yes_answers() -> None:
    cat = catalogue_with_wapo()
    argv = ["account", "add", "wapofans.bsky.social", "--source", "wapo"]
    code, _, err = run(*argv, cat=cat)
    assert (code, len(cat.list_accounts())) == (1, 1)
    assert "error: not confirmed; nothing was added" in err
    assert run(*argv, cat=cat, answer=True)[0] == 0
    cat = catalogue_with_wapo()
    code, out, _ = run(*argv, "--yes", cat=cat)
    assert code == 0
    assert "stored as unverified" in out


def test_account_list_pause_resume_remove() -> None:
    cat = catalogue_with_wapo()
    code, out, _ = run("account", "list", cat=cat)
    assert code == 0
    assert out.splitlines()[0].split() == [
        "handle", "source", "active", "evidence", "checked", "last_success_at", "last_item_at",
        "consecutive_failures", "handle_mismatch_since",
    ]  # fmt: skip
    assert out.splitlines()[1].split()[:5] == [
        "washingtonpost.com", "wapo", "True", "domain_handle", out.splitlines()[1].split()[4],
    ]  # fmt: skip
    rows = json.loads(run("account", "list", "--source", "wapo", "--json", cat=cat)[1])
    assert rows[0]["handle"] == "washingtonpost.com"
    assert run("account", "pause", "washingtonpost.com", cat=cat)[1] == (
        "paused account washingtonpost.com\n"
    )
    assert cat.list_accounts()[0].active is False
    assert run("account", "resume", "washingtonpost.com", cat=cat)[0] == 0
    assert run("account", "remove", "washingtonpost.com", cat=cat)[0] == 0
    assert run("account", "list", cat=cat)[1] == "(none)\n"
    code, _, err = run("account", "remove", "washingtonpost.com", cat=cat)
    assert (code, err) == (
        1,
        "error: no account with handle 'washingtonpost.com'; run `source-admin account list`\n",
    )


def test_account_check_exits_1_while_a_problem_remains() -> None:
    cat, directory = catalogue_with_wapo(), FakeDirectory()
    assert run("account", "check", cat=cat, directory=directory) == (
        0,
        "ok       washingtonpost.com\n",
        "",
    )
    del directory.handles["washingtonpost.com"]
    code, out, _ = run("account", "check", "washingtonpost.com", cat=cat, directory=directory)
    assert (code, out) == (1, "problem  washingtonpost.com: no longer resolves\n")
    directory.handles["news.washingtonpost.com"] = cat.list_accounts()[0].did
    code, out, _ = run("account", "check", "--fix", cat=cat, directory=directory)
    assert code == 0
    assert out.startswith("fixed    washingtonpost.com")


def test_source_commands() -> None:
    cat = catalogue_with_wapo()
    assert (
        "wapo  The Washington Post  washingtonpost.com  True       True    1"
        in (run("list", cat=cat)[1])
    )
    assert json.loads(run("list", "--json", cat=cat)[1])[0]["accounts"] == 1
    assert run("list", "--inactive", cat=cat)[1] == "(none)\n"
    code, out, _ = run("inspect", "wapo", cat=cat)
    assert code == 0
    assert "domain: washingtonpost.com" in out
    assert "washingtonpost.com  wapo" in out
    assert (
        json.loads(run("inspect", "wapo", "--json", cat=cat)[1])["accounts"][0]["source"] == "wapo"
    )
    assert run("edit", "wapo", "--name", "WaPo", "--no-paywalled", cat=cat)[0] == 0
    assert cat.list_sources()[0].paywalled is False
    assert run("pause", "wapo", cat=cat)[1] == "paused source wapo\n"
    assert run("resume", "wapo", cat=cat)[1] == "resumed source wapo\n"
    code, _, err = run("remove", "wapo", cat=cat)
    assert code == 1
    assert "repeat with --confirm-slug wapo" in err
    assert run("remove", "wapo", "--confirm-slug", "wapo", cat=cat)[0] == 0
    assert run("inspect", "wapo", cat=cat)[0] == 1


def test_removed_commands_are_gone() -> None:
    for argv in (["validate", "https://example.com/rss"], ["add", "--slug", "x"], ["feed", "add"]):
        with pytest.raises(SystemExit) as stop:
            run(*argv)
        assert stop.value.code == 2


def test_seed_import_offline_dry_run_and_real(tmp_path: Path) -> None:
    file = tmp_path / "seed.yaml"
    file.write_text(GOOD)
    cat = MemoryCatalogue()
    code, out, _ = run("seed", "import", "--offline", "--file", str(file))
    assert (code, out) == (0, f"{file} is valid: 2 sources, 2 accounts\n")
    code, out, _ = run("seed", "import", "--dry-run", "--file", str(file), cat=cat)
    assert out.splitlines()[-1] == "added 4, updated 0, unchanged 0"
    assert cat.list_sources() == []
    assert run("seed", "import", "--file", str(file), cat=cat)[0] == 0
    assert run("seed", "import", "--file", str(file), cat=cat)[1] == (
        "added 0, updated 0, unchanged 4\n"
    )
    file.write_text(GOOD.replace("version: 2", "version: 3"))
    code, _, err = run("seed", "import", "--offline", "--file", str(file))
    assert code == 1
    assert err.startswith("error: seed: version")


def test_seed_export_and_verify(tmp_path: Path) -> None:
    file = tmp_path / "seed.yaml"
    cat = catalogue_with_wapo()
    assert run("seed", "export", "--file", str(file), cat=cat)[1] == f"wrote {file}\n"
    assert "handle: washingtonpost.com" in file.read_text()
    assert (
        run("seed", "export", "--file", str(file), cat=cat)[0] == 0
    )  # keeps the existing file's order
    code, out, _ = run("seed", "verify", "--file", str(file))
    assert (code, out) == (0, "ok       wapo  washingtonpost.com  (domain_handle)\n")
    assert "2031-03-04" not in file.read_text()
    assert run("seed", "verify", "--write", "--file", str(file))[1].endswith(f"wrote {file}\n")
    assert "checked_on: '2031-03-04'" in file.read_text()
    directory = FakeDirectory()
    directory.handles.clear()
    code, out, _ = run("seed", "verify", "--file", str(file), directory=directory)
    assert code == 1
    assert out.startswith("problem  wapo  washingtonpost.com")


def test_missing_environment_is_a_usage_error(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    monkeypatch.delenv("SUPABASE_SERVICE_ROLE_KEY", raising=False)
    code, _, err = run("list")
    assert code == 2
    assert "configuration error: set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY" in err


def test_defaults_are_the_real_directory_and_std_streams(
    capsys: pytest.CaptureFixture[str],
) -> None:
    assert (main.__kwdefaults__ or {})["directory_factory"] is BlueskyDirectory
    assert main(["list"], catalogue=MemoryCatalogue()) == 0
    assert capsys.readouterr().out == "(none)\n"
