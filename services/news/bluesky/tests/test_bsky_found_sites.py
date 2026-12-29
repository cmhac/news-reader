"""Which unknown sites are news outlets, and their names (spec 141, research R6). Made-up sites."""

from typing import Any

import httpx
import pytest
from news_reader_news_bluesky.api import BlueskyError, RateLimited
from news_reader_news_bluesky.found_sites import (
    CheckedSite,
    Entry,
    Wikidata,
    WikidataError,
    check_site,
    english,
    pick,
    tidy_name,
)
from news_reader_news_bluesky.trend_links import UnknownSite
from test_bsky_api import Server
from trends_fakes import FakeTrendsBluesky

HOST = "ledger.test"
TITLES = ["The harbor is closed after a storm"]


def binding(host: str, item: str, label: str, **more: str) -> dict[str, Any]:
    row = {
        "u": f"https://www.{host}/",
        "i": f"http://www.wikidata.org/entity/{item}",
        "iLabel": label,
    }
    return {k: {"value": v} for k, v in {**row, **more}.items()}


def wikidata(*answers: Any) -> tuple[Wikidata, Server]:
    server = Server(*answers)
    return Wikidata(
        "NewsReaderBot/1.0 (+ops@reader.test)", transport=httpx.MockTransport(server)
    ), server


async def test_wikidata_is_asked_once_for_every_site() -> None:
    rows = [
        binding(
            HOST,
            "Q1",
            "Harbor Ledger",
            tLabel="daily newspaper",
            links="4",
            site="https://ledger-europe.test/",
        ),
        binding(
            HOST, "Q1", "Harbor Ledger", tLabel="business", links="4", site="https://ledger.test"
        ),
        binding(
            HOST, "Q2", "Ledger Media", tLabel="company", links="90", site="https://other.test"
        ),
        binding("shop.test", "Q3", "Shop", tLabel="company", site="mailto:x"),
        binding("nameless.test", "Q4", "Q4", tLabel="magazine"),
        binding("typeless.test", "Q6", "Typeless"),
        {**binding("x.test", "Q5", "X"), "u": {"value": "urn:x"}},
    ]
    client, server = wikidata({"results": {"bindings": rows}})
    found = await client.entries([HOST, "shop.test", "nameless.test", "bad host>"])
    await client.aclose()
    assert found == {
        HOST: Entry("Harbor Ledger", frozenset({"ledger-europe.test"})),
        "shop.test": Entry(None, frozenset()),
        "nameless.test": Entry(None, frozenset()),
        "typeless.test": Entry(None, frozenset()),
    }
    [request] = server.requests
    assert request.headers["user-agent"].startswith("NewsReaderBot/1.0")
    asked = httpx.QueryParams(request.content.decode())["query"]
    assert "<https://www.ledger.test/>" in asked
    assert "bad host" not in asked


async def test_wikidata_is_not_asked_about_nothing() -> None:
    client, server = wikidata()
    assert await client.entries([]) == {}
    assert server.requests == []


@pytest.mark.parametrize(
    "answer",
    [
        httpx.Response(500),
        httpx.ConnectError("down"),
        {"results": {}},
        httpx.Response(200, text="<"),
    ],
)
async def test_wikidata_can_fail(answer: Any) -> None:
    client, _ = wikidata(answer)
    with pytest.raises(WikidataError):
        await client.entries([HOST])


@pytest.mark.parametrize(
    ("given", "name"),
    [
        ("Harbor Ledger", "Harbor Ledger"),
        ("📰 Harbor  Ledger ⚓️", "Harbor Ledger"),
        ("Liam @ Harbor Ledger", "Harbor Ledger"),
        ("Harbor Ledger |", "Harbor Ledger"),
        ("Democracy Now!", "Democracy Now!"),
        ("El País", "El País"),
        ("⚓️", None),
        ("Ledger.test", None),
        (None, None),
    ],
)
def test_names_are_tidied(given: str | None, name: str | None) -> None:
    assert tidy_name(given, HOST) == name


def said(*langs: str, text: str = "") -> dict[str, Any]:
    return {"record": {"langs": list(langs), "text": text}}


def test_english() -> None:
    en, es = "What the council said about it", "El puerto cierra por la tormenta"
    assert english([], TITLES)
    assert english([said(text=en)], ["Harbor closed"])
    # The language a post names decides nothing: outlets leave it out or get it wrong.
    assert english([said("uk", text=en)] * 4 + [said("en", text=en), {"record": {}}, {}], TITLES)
    assert not english([said("en", text=es)] * 4, TITLES)
    # Most of the posts have to read as English, whatever the headlines are.
    assert english([said(text=en)] * 3 + [said(text=es)] * 2, TITLES)
    assert not english([said(text=en)] * 2 + [said(text=es)] * 2, TITLES * 9)
    assert not english([said(text="Порт закрыт")] * 2, TITLES)
    assert not english([], ["El puerto cierra por la tormenta"])
    assert not english([], ["Der Hafen ist geschlossen"])
    assert not english([], ["Порт закрыт"])


def profile(host: str = HOST, status: str = "valid", **changes: Any) -> dict[str, Any]:
    return {
        "did": "did:plc:ledger",
        "handle": host,
        "displayName": "Harbor Ledger",
        "verification": {"verifiedStatus": status},
        **changes,
    }


async def check(answer: Any, entry: Entry | None = None) -> CheckedSite:
    bluesky = FakeTrendsBluesky()
    if answer is not None:
        bluesky.profiles[HOST] = answer
    owned = {"https://o1.test/": "Outlet 1"}
    return await check_site(UnknownSite(HOST, 3, TITLES), entry, bluesky, owned.get)


async def test_both_confirm() -> None:
    checked = await check(profile(), Entry("The Harbor Ledger", frozenset({"ledger-europe.test"})))
    assert checked.row() == {
        "host": HOST,
        "name": "Harbor Ledger",
        "did": "did:plc:ledger",
        "bluesky_verified": True,
        "wikidata_news": True,
        "english": True,
        "clash": None,
    }


async def test_only_one_confirms() -> None:
    one = await check(profile())
    assert (one.bluesky_verified, one.wikidata_news, one.name) == (True, False, "Harbor Ledger")
    two = await check(None, Entry("The Harbor Ledger"))
    assert (two.bluesky_verified, two.wikidata_news, two.name) == (False, True, "The Harbor Ledger")


@pytest.mark.parametrize(
    "answer",
    [
        profile(status="none"),
        profile("someone.test"),
        profile(verification=None),
        profile(did=None),
    ],
)
async def test_an_account_that_proves_nothing(answer: dict[str, Any]) -> None:
    checked = await check(answer)
    assert (checked.bluesky_verified, checked.did, checked.name) == (False, None, None)


async def test_a_shared_wikidata_entry_is_a_clash() -> None:
    checked = await check(profile(), Entry("Ledger", frozenset({"o1.test", "a.test"})))
    assert checked.clash == "Outlet 1"


async def test_bluesky_can_fail() -> None:
    with pytest.raises(BlueskyError):
        await check(BlueskyError("502 from Bluesky", 502))
    with pytest.raises(RateLimited):
        await check(RateLimited(5))


def test_the_most_linked_sites_are_checked_first() -> None:
    sites = [
        UnknownSite("a.test", 1),
        UnknownSite("b.test", 5),
        UnknownSite("c.test", 5),
        UnknownSite("d.test", 9),
    ]
    assert [s.host for s in pick(sites, {"d.test"}, 2)] == ["b.test", "c.test"]
