from pathlib import Path

import httpx
from source_admin.fetch import MAX_BYTES, fetch, make_client, user_agent
from source_admin.validate import validate_feed

FIX = Path(__file__).parent / "fixtures"


def client_for(handler: httpx.MockTransport | object) -> httpx.Client:
    return make_client(transport=httpx.MockTransport(handler))  # type: ignore[arg-type]


def serving(name: str, status: int = 200) -> httpx.Client:
    body = (FIX / name).read_bytes()
    return client_for(lambda req: httpx.Response(status, content=body))


def test_user_agent_identifies_tool_and_contact(monkeypatch) -> None:  # type: ignore[no-untyped-def]
    assert user_agent().startswith("NewsReaderSourceAdmin/") and "+" not in user_agent()
    assert user_agent("a@b.c").endswith("(+a@b.c)")
    seen: list[str] = []
    monkeypatch.setenv("SOURCE_ADMIN_CONTACT", "ops@example.com")
    client = client_for(
        lambda req: (seen.append(req.headers["user-agent"]), httpx.Response(200))[1]
    )
    fetch(client, "https://example.com/")
    assert "ops@example.com" in seen[0]


def test_fetch_errors() -> None:
    assert fetch(client_for(lambda r: httpx.Response(403)), "https://x/").error == "HTTP 403"
    assert (
        fetch(client_for(lambda r: httpx.Response(200, content=b"x" * 50)), "https://x/", 10).error
        == "response is over the size limit"
    )

    def boom(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("slow")

    assert fetch(client_for(boom), "https://x/").error == "request timed out"

    def refuse(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("no")

    assert fetch(client_for(refuse), "https://x/").error == "request failed: ConnectError"
    assert MAX_BYTES == 5 * 1024 * 1024


def test_validate_ok_rss() -> None:
    r = validate_feed(serving("rss.xml"), "https://example.com/f.xml", "rss")
    assert r.ok and r.kind_detected == "rss" and r.entries_valid == 2 and not r.problems
    assert r.newest and r.oldest and r.newest > r.oldest
    assert r.to_dict()["ok"] is True
    assert "OK" in r.render() and "newest" in r.render()


def test_validate_warns_on_date_only_and_skipped() -> None:
    r = validate_feed(serving("sitemap-date-only.xml"), "https://example.com/s.xml")
    assert r.ok and r.time_of_day_present is False
    assert any("time of day" in p for p in r.problems)
    r2 = validate_feed(serving("rss-missing-fields.xml"), "https://example.com/f.xml")
    assert r2.ok and any("4 entries" in p for p in r2.problems)


def test_validate_failures() -> None:
    http = validate_feed(serving("rss.xml", 429), "https://example.com/f.xml")
    assert not http.ok and http.error == "HTTP 429" and http.http_status == 429
    assert "FAILED" in http.render() and "error: HTTP 429" in http.render()
    html = validate_feed(serving("not-a-feed.txt"), "https://example.com/")
    assert not html.ok and "not valid XML" in (html.error or "")
    assert "no entry has" in (validate_feed(serving("rss-no-dates.xml"), "https://e/").error or "")
    wrong = validate_feed(serving("rss.xml"), "https://e/", "atom")
    assert not wrong.ok and "declared kind" in (wrong.error or "")
