from pathlib import Path

import httpx
import pytest
from source_admin.catalogue import CatalogueError, MemoryCatalogue
from source_admin.fetch import make_client
from source_admin.ops import (
    OpsError,
    _domain_warning,
    add_source,
    edit_source,
    feed_add,
    feed_remove,
    feed_replace,
    inspect_source,
    list_sources,
    parse_feed_arg,
    remove_source,
    set_active,
)

FIX = Path(__file__).parent / "fixtures"
RSS = "https://example.com/rss.xml"
MAP = "https://example.com/news.xml"


def web(**pages: str) -> httpx.Client:
    def handler(req: httpx.Request) -> httpx.Response:
        name = pages.get(str(req.url))
        if name is None:
            return httpx.Response(404)
        return httpx.Response(200, content=(FIX / name).read_bytes())

    return make_client(transport=httpx.MockTransport(handler))


def add(cat: MemoryCatalogue, client: httpx.Client | None = None, **kw: object) -> list[str]:
    args: dict[str, object] = {
        "slug": "ex",
        "name": "Example",
        "homepage": "https://example.com/",
        "domain": "example.com",
        "paywalled": True,
        "feeds": [("sitemap", MAP), ("rss", RSS)],
    }
    args.update(kw)
    return add_source(cat, client, **args).messages  # type: ignore[arg-type]


def test_parse_feed_arg() -> None:
    assert parse_feed_arg("rss=https://x/y") == ("rss", "https://x/y")
    for bad in ("nope", "rss=", "api=https://x"):
        with pytest.raises(OpsError):
            parse_feed_arg(bad)


def test_add_validates_then_creates_all() -> None:
    cat = MemoryCatalogue()
    msgs = add(cat, web(**{MAP: "news-sitemap.xml", RSS: "rss.xml"}))
    assert msgs[-1] == "added source ex with 2 feed(s)"
    assert len(cat.list_feeds(cat.list_sources()[0].id or "")) == 2


def test_add_warnings_and_recommendations() -> None:
    cat = MemoryCatalogue()
    msgs = add(cat, web(**{RSS: "rss-missing-fields.xml"}), feeds=[("rss", RSS)])
    assert any("ignored" in m for m in msgs) and any("no sitemap" in m for m in msgs)
    cat2 = MemoryCatalogue()
    msgs2 = add(cat2, None, feeds=[("rss", RSS), ("sitemap", MAP)])
    assert any("list the sitemap first" in m for m in msgs2)


def test_add_refusals_write_nothing() -> None:
    cat = MemoryCatalogue()
    with pytest.raises(OpsError, match="at least one feed"):
        add(cat, None, feeds=[])
    with pytest.raises(OpsError, match="twice"):
        add(cat, None, feeds=[("rss", RSS), ("atom", RSS)])
    with pytest.raises(OpsError, match="slug"):
        add(cat, None, slug="Bad Slug")
    with pytest.raises(OpsError, match="not supported"):
        add(cat, None, feeds=[("api", RSS)])
    with pytest.raises(OpsError, match="ftp"):
        add(cat, None, feeds=[("rss", "ftp://nope")])
    with pytest.raises(OpsError, match="did not validate"):
        add(cat, web(**{MAP: "news-sitemap.xml"}), feeds=[("sitemap", MAP), ("rss", RSS)])
    assert cat.list_sources() == []
    add(cat, None)
    with pytest.raises(OpsError, match="already exists"):
        add(cat, None)


def test_add_rolls_back_when_a_feed_write_fails() -> None:
    class Flaky(MemoryCatalogue):
        def upsert_feed(self, feed):  # type: ignore[no-untyped-def]
            raise CatalogueError("boom")

    cat = Flaky()
    with pytest.raises(CatalogueError):
        add(cat, None)
    assert cat.list_sources() == []


def test_list_and_inspect_health() -> None:
    cat = MemoryCatalogue()
    add(cat, None)
    add(cat, None, slug="zz", feeds=[("rss", "https://zz/f")], name="ZZ")
    sid = cat.get_source("ex").id or ""  # type: ignore[union-attr]
    bad = cat.list_feeds(sid)[0]
    cat.set_poll_state(bad.id or "", consecutive_failures=5, last_success_at="2026-12-01T00:00:00Z")
    rows = list_sources(cat)
    assert [(r["slug"], r["feeds"]) for r in rows] == [("ex", 2), ("zz", 1)]
    failing = list_sources(cat, failing=True)
    assert [(r["slug"], r["consecutive_failures"]) for r in failing] == [("ex", 5)]
    set_active(cat, "zz", False)
    assert [r["slug"] for r in list_sources(cat, inactive=True)] == ["zz"]
    info = inspect_source(cat, "ex")
    assert info["feeds"][0]["last_success_at"] == "2026-12-01T00:00:00Z" and info["active"] is True
    with pytest.raises(OpsError, match="no source"):
        inspect_source(cat, "nope")


def test_edit_source() -> None:
    cat = MemoryCatalogue()
    add(cat, None)
    msgs = edit_source(cat, "ex", name="New", domain="new.com", paywalled=False).messages
    s = cat.get_source("ex")
    assert s and (s.name, s.domain, s.paywalled) == ("New", "new.com", False)
    assert any("domain changed" in m for m in msgs)
    assert edit_source(cat, "ex", homepage="https://new.com/").messages == ["updated source ex"]
    with pytest.raises(OpsError, match="nothing to change"):
        edit_source(cat, "ex")
    with pytest.raises(OpsError, match="homepage_url"):
        edit_source(cat, "ex", homepage="not a url")


def test_pause_and_resume() -> None:
    cat = MemoryCatalogue()
    add(cat, None)
    sid = cat.get_source("ex").id or ""  # type: ignore[union-attr]
    assert "paused feed" in set_active(cat, "ex", False, MAP).messages[0]
    assert [f.active for f in cat.list_feeds(sid)] == [True, False] or [
        f.active for f in cat.list_feeds(sid)
    ] == [False, True]
    assert "paused source ex and its 2" in set_active(cat, "ex", False).messages[0]
    assert cat.get_source("ex").active is False  # type: ignore[union-attr]
    assert all(f.active is False for f in cat.list_feeds(sid))
    set_active(cat, "ex", True)
    assert cat.get_source("ex").active is True  # type: ignore[union-attr]
    assert all(f.active for f in cat.list_feeds(sid))
    with pytest.raises(OpsError, match="no feed"):
        set_active(cat, "ex", False, "https://nope/")


def test_feed_add_replace_remove() -> None:
    cat = MemoryCatalogue()
    add(cat, None, feeds=[("rss", RSS)])
    sid = cat.get_source("ex").id or ""  # type: ignore[union-attr]
    client = web(**{MAP: "news-sitemap.xml"})
    assert feed_add(cat, client, "ex", "sitemap", MAP).messages[-1] == f"added feed {MAP} to ex"
    with pytest.raises(OpsError, match="already has"):
        feed_add(cat, None, "ex", "rss", RSS)
    with pytest.raises(OpsError, match="did not validate"):
        feed_add(cat, client, "ex", "rss", "https://example.com/other.xml")
    old = next(f for f in cat.list_feeds(sid) if f.url == RSS)
    cat.set_poll_state(old.id or "", consecutive_failures=9)
    new = "https://example.com/rss2.xml"
    msgs = feed_replace(cat, web(**{new: "rss.xml"}), "ex", RSS, "rss", new).messages
    assert "dropped" in msgs[0]
    replaced = next(f for f in cat.list_feeds(sid) if f.url == new)
    assert replaced.consecutive_failures == 0
    with pytest.raises(OpsError, match="no feed"):
        feed_replace(cat, None, "ex", RSS, "rss", new)
    assert feed_remove(cat, "ex", new).messages == [f"removed feed {new} from ex"]
    with pytest.raises(OpsError, match="no feed"):
        feed_remove(cat, "ex", new)


def test_remove_needs_confirmation() -> None:
    cat = MemoryCatalogue()
    add(cat, None)
    sid = cat.get_source("ex").id or ""  # type: ignore[union-attr]
    cat.items[sid] = 12
    with pytest.raises(OpsError, match="2 feed.*12 stored item"):
        remove_source(cat, "ex", None)
    with pytest.raises(OpsError):
        remove_source(cat, "ex", "other")
    assert cat.get_source("ex") is not None
    assert remove_source(cat, "ex", "ex").messages == [
        "removed source ex: 2 feed(s) and 12 item(s) deleted"
    ]
    assert cat.list_sources() == []


def test_domain_mismatch_warns_on_add_and_edit() -> None:
    cat = MemoryCatalogue()
    msgs = add(cat, None, homepage="https://other.org/")
    assert any("not example.com" in m for m in msgs)
    cat2 = MemoryCatalogue()
    assert not any("warning" in m for m in add(cat2, None, homepage="https://www.example.com/"))
    assert any(
        "not example.com" in m for m in edit_source(cat2, "ex", homepage="https://x.org/").messages
    )
    assert not any(
        "warning: homepage" in m
        for m in edit_source(cat2, "ex", homepage="https://example.com/a").messages
    )
    assert "not  " not in _domain_warning("mailto:x", "example.com")  # type: ignore[operator]


def test_interval_options() -> None:
    cat = MemoryCatalogue()
    add(cat, None, feeds=[("rss", RSS)], interval=600)
    sid = cat.get_source("ex").id or ""  # type: ignore[union-attr]
    assert cat.list_feeds(sid)[0].poll_interval_seconds == 600
    with pytest.raises(OpsError, match="greater than or equal to 60"):
        add(cat, None, slug="y", feeds=[("rss", "https://y/f")], interval=30)
    feed_add(cat, None, "ex", "atom", "https://example.com/a.xml", interval=120)
    feed_replace(cat, None, "ex", RSS, "rss", "https://example.com/r2.xml")
    feed_replace(
        cat,
        None,
        "ex",
        "https://example.com/a.xml",
        "atom",
        "https://example.com/a2.xml",
        interval=900,
    )
    got = {f.url: f.poll_interval_seconds for f in cat.list_feeds(sid)}
    assert got == {"https://example.com/r2.xml": 600, "https://example.com/a2.xml": 900}
