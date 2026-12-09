import datetime as dt
import io
import json
from pathlib import Path

import httpx
import pytest
from source_admin.catalogue import MemoryCatalogue
from source_admin.cli import main
from source_admin.fetch import make_client
from source_admin.seed import SEED_PATH, load_seed

from tests.test_seed import GOOD

FIX = Path(__file__).parent / "fixtures"
RSS = "https://example.com/rss.xml"
MAP = "https://example.com/news.xml"
TODAY = dt.date(2026, 12, 9)


def web() -> httpx.Client:
    pages = {RSS: "rss.xml", MAP: "news-sitemap.xml"}

    def handler(req: httpx.Request) -> httpx.Response:
        name = pages.get(str(req.url))
        if name is None:
            return httpx.Response(404)
        return httpx.Response(200, content=(FIX / name).read_bytes())

    return make_client(transport=httpx.MockTransport(handler))


def run(*argv: str, cat: MemoryCatalogue | None = None) -> tuple[int, str, str]:
    out, err = io.StringIO(), io.StringIO()
    code = main(
        list(argv), catalogue=cat, client_factory=web, today=lambda: TODAY, out=out, err=err
    )
    return code, out.getvalue(), err.getvalue()


def test_validate_text_and_json() -> None:
    code, out, _ = run("validate", RSS, "--kind", "rss")
    assert code == 0 and out.startswith("OK")
    code, out, _ = run("validate", MAP, "--json")
    assert code == 0 and json.loads(out)["kind_detected"] == "sitemap"
    code, out, _ = run("validate", "https://example.com/missing")
    assert code == 1 and "FAILED" in out


def test_add_list_inspect_edit_pause_feed_remove_flow() -> None:
    cat = MemoryCatalogue()
    base = ["--slug", "ex", "--name", "Example", "--homepage", "https://example.com/"]
    code, out, _ = run(
        "add", *base, "--domain", "example.com", "--paywalled",
        "--feed", f"sitemap={MAP}", "--feed", f"rss={RSS}", cat=cat,
    )  # fmt: skip
    assert code == 0 and "added source ex" in out
    code, out, _ = run("list", cat=cat)
    assert code == 0 and "ex" in out and "Example" in out
    code, out, _ = run("list", "--json", cat=cat)
    assert json.loads(out)[0]["feeds"] == 2
    code, out, _ = run("list", "--failing", cat=cat)
    assert out.strip() == "(none)"
    code, out, _ = run("inspect", "ex", cat=cat)
    assert "domain: example.com" in out and MAP in out
    code, out, _ = run("inspect", "ex", "--json", cat=cat)
    assert len(json.loads(out)["feeds"]) == 2
    assert run("edit", "ex", "--name", "Renamed", "--no-paywalled", cat=cat)[0] == 0
    assert cat.get_source("ex").name == "Renamed"  # type: ignore[union-attr]
    assert (
        run("pause", "ex", cat=cat)[0] == 0 and run("resume", "ex", "--feed", RSS, cat=cat)[0] == 0
    )
    assert run("feed", "remove", "ex", RSS, cat=cat)[0] == 0
    assert run("feed", "add", "ex", f"rss={RSS}", cat=cat)[0] == 0
    new = "https://example.com/rss2.xml"
    assert run("feed", "replace", "ex", RSS, f"rss={new}", "--skip-validate", cat=cat)[0] == 0
    assert run("feed", "add", "ex", f"rss={RSS}", "--skip-validate", cat=cat)[0] == 0
    code, _, err = run("remove", "ex", cat=cat)
    assert code == 1 and "--confirm-slug ex" in err and cat.get_source("ex")
    code, out, _ = run("remove", "ex", "--confirm-slug", "ex", cat=cat)
    assert code == 0 and "removed source ex" in out and cat.list_sources() == []


def test_add_skip_validate_and_errors() -> None:
    cat = MemoryCatalogue()
    args = [
        "add",
        "--slug",
        "x",
        "--name",
        "X",
        "--homepage",
        "https://x.com/",
        "--domain",
        "x.com",
    ]
    assert run(*args, "--feed", "rss=https://x.com/f", "--skip-validate", cat=cat)[0] == 0
    code, _, err = run(*args, "--feed", "bad", cat=cat)
    assert code == 1 and "KIND=URL" in err


def test_missing_credentials_is_a_usage_error(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("SUPABASE_URL", raising=False)
    monkeypatch.delenv("SUPABASE_SERVICE_ROLE_KEY", raising=False)
    code, out, err = run("list")
    assert code == 2 and "SUPABASE_SERVICE_ROLE_KEY" in err and out == ""


def test_usage_error_exits_2() -> None:
    with pytest.raises(SystemExit) as exc:
        run("nope")
    assert exc.value.code == 2


def test_seed_import_export_cycle(tmp_path: Path) -> None:
    f = tmp_path / "seed.yaml"
    f.write_text(GOOD)
    cat = MemoryCatalogue()
    code, out, _ = run("seed", "import", "--file", str(f), "--offline")
    assert code == 0 and "1 sources, 2 feeds" in out
    code, out, _ = run("seed", "import", "--file", str(f), "--dry-run", cat=cat)
    assert "added 3" in out and cat.list_sources() == []
    assert "added 3" in run("seed", "import", "--file", str(f), cat=cat)[1]
    assert "unchanged 3" in run("seed", "import", "--file", str(f), cat=cat)[1]
    before = f.read_text()
    assert run("seed", "export", "--file", str(f), cat=cat)[0] == 0
    assert load_seed(f) == load_seed_text(before)
    fresh = tmp_path / "fresh.yaml"
    assert run("seed", "export", "--file", str(fresh), cat=cat)[0] == 0
    assert "unverified" in fresh.read_text()


def load_seed_text(text: str):  # type: ignore[no-untyped-def]
    from source_admin.seed import parse_seed

    return parse_seed(text)


def test_seed_import_invalid_file_writes_nothing(tmp_path: Path) -> None:
    f = tmp_path / "bad.yaml"
    f.write_text(GOOD.replace("slug: nyt", "slug: NYT").replace("kind: rss", "kind: api"))
    cat = MemoryCatalogue()
    code, _, err = run("seed", "import", "--file", str(f), cat=cat)
    assert code == 1 and err.count("error:") >= 2 and cat.list_sources() == []


def test_seed_verify_reports_and_writes(tmp_path: Path) -> None:
    f = tmp_path / "seed.yaml"
    text = GOOD.replace(
        "https://www.nytimes.com/sitemaps/new/news.xml.gz", "https://example.com/dead"
    ).replace("https://rss.nytimes.com/services/xml/rss/nyt/HomePage.xml", RSS)
    f.write_text(text)
    code, out, _ = run("seed", "verify", "--file", str(f))
    assert code == 0 and out.count("changed") == 2 and text == f.read_text()
    code, out, _ = run("seed", "verify", "--file", str(f), "--write")
    first, second = load_seed(f).sources[0].feeds
    assert first.verification.status == "unverified" and "HTTP 404" in first.verification.evidence
    assert second.verification.checked_on == TODAY
    assert "valid entries" in second.verification.evidence
    code, out, _ = run("seed", "verify", "--file", str(f))
    assert out.count("same") == 2


def test_committed_seed_passes_offline() -> None:
    code, out, _ = run("seed", "import", "--offline")
    assert SEED_PATH.exists() and code == 0 and "25 sources" in out


def test_interval_flags() -> None:
    cat = MemoryCatalogue()
    args = [
        "add",
        "--slug",
        "x",
        "--name",
        "X",
        "--homepage",
        "https://x.com/",
        "--domain",
        "x.com",
    ]
    assert (
        run(
            *args, "--feed", "rss=https://x.com/f", "--skip-validate", "--interval", "900", cat=cat
        )[0]
        == 0
    )
    sid = cat.get_source("x").id or ""  # type: ignore[union-attr]
    assert cat.list_feeds(sid)[0].poll_interval_seconds == 900
    assert (
        run(
            "feed",
            "add",
            "x",
            "rss=https://x.com/g",
            "--skip-validate",
            "--interval",
            "120",
            cat=cat,
        )[0]
        == 0
    )
    assert (
        run(
            "feed",
            "replace",
            "x",
            "https://x.com/g",
            "rss=https://x.com/h",
            "--skip-validate",
            "--interval",
            "200",
            cat=cat,
        )[0]
        == 0
    )
    assert {f.url: f.poll_interval_seconds for f in cat.list_feeds(sid)}["https://x.com/h"] == 200
    code, _, err = run(
        "feed", "add", "x", "rss=https://x.com/i", "--skip-validate", "--interval", "5", cat=cat
    )
    assert code == 1 and "60" in err
