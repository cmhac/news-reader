"""Short links are resolved by asking only the shortener (research R5), on recorded chains."""

import asyncio
import contextlib
import time
from typing import Any

import httpx
import pytest
from bsky_fakes import REDIRECTS, Clock, load
from news_reader_news_bluesky.links import is_shortener
from news_reader_news_bluesky.safe_http import Refused
from news_reader_news_bluesky.shortlinks import MAX_HOPS, Answer, Outcome, Resolver

AGENT = "NewsReaderBot/1.0 (+ops@reader.test)"


class Shorteners:
    """Serves the recorded chains and fails the test if a non-shortener host is requested."""

    def __init__(self, extra: dict[str, Any] | None = None) -> None:
        self.hops: dict[str, Any] = {}
        for chain in REDIRECTS.values():
            for url, status, location in chain:
                self.hops[str(httpx.URL(url))] = httpx.Response(
                    status, headers={"location": location, "set-cookie": "track=1"}
                )
        self.hops.update(extra or {})
        self.requests: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        assert is_shortener(str(request.url)), f"requested a non-shortener: {request.url.host}"
        answer = self.hops[str(request.url)]
        if isinstance(answer, BaseException):
            raise answer
        assert isinstance(answer, httpx.Response)
        return answer


def resolver(server: Shorteners, clock: Clock | None = None) -> Resolver:
    clock = clock or Clock()
    return Resolver(AGENT, httpx.MockTransport(server), clock=clock.monotonic, sleep=clock.sleep)


@pytest.mark.parametrize("url", sorted(REDIRECTS))
async def test_every_recorded_shortener_resolves_without_touching_the_publisher(url: str) -> None:
    server = Shorteners()
    links = resolver(server)
    assert await links.resolve(url) == REDIRECTS[url][-1][2]
    await links.aclose()
    assert [str(r.url) for r in server.requests] == [
        str(httpx.URL(hop[0])) for hop in REDIRECTS[url]
    ]
    for request in server.requests:
        assert request.method == "GET"
        assert request.headers["user-agent"] == AGENT
        assert "cookie" not in request.headers  # the tracking cookie from hop one is never sent
        assert "authorization" not in request.headers


async def test_two_hop_chains_are_in_the_recording() -> None:
    assert len(REDIRECTS["https://nyti.ms/4AzIR5c"]) == 2
    assert len(REDIRECTS["https://newyorkermag.visitlink.me/MxDkff"]) == 2


async def test_an_address_that_is_not_a_shortener_is_returned_unrequested() -> None:
    server = Shorteners()
    assert (
        await resolver(server).resolve("https://www.latimes.com/a") == "https://www.latimes.com/a"
    )
    assert await resolver(server).resolve("not a link") is None
    assert server.requests == []


@pytest.mark.parametrize(
    "answer",
    [
        httpx.Response(404),
        httpx.Response(200, text="<html>interstitial</html>"),
        httpx.Response(301),  # a redirect that does not say where
        httpx.Response(301, headers={"location": "mailto:x@example.com"}),
        httpx.ReadTimeout("slow"),
        httpx.ConnectError("down"),
    ],
)
async def test_failures_give_none(answer: Any) -> None:
    server = Shorteners({"https://bit.ly/x": answer})
    assert await resolver(server).resolve("https://bit.ly/x") is None
    assert len(server.requests) == 1


async def test_relative_location_is_joined() -> None:
    server = Shorteners(
        {
            "https://bit.ly/rel": httpx.Response(302, headers={"location": "/next"}),
            "https://bit.ly/next": httpx.Response(
                302, headers={"location": "https://www.latimes.com/story"}
            ),
        }
    )
    assert await resolver(server).resolve("https://bit.ly/rel") == "https://www.latimes.com/story"


async def test_hop_limit() -> None:
    loop = {
        f"https://bit.ly/{n}": httpx.Response(301, headers={"location": f"https://bit.ly/{n + 1}"})
        for n in range(MAX_HOPS + 2)
    }
    server = Shorteners(loop)
    assert await resolver(server).resolve("https://bit.ly/0") is None
    assert len(server.requests) == MAX_HOPS
    last = {
        **loop,
        f"https://bit.ly/{MAX_HOPS - 1}": httpx.Response(
            301, headers={"location": "https://www.latimes.com/story"}
        ),
    }
    assert await resolver(Shorteners(last)).resolve("https://bit.ly/0") == (
        "https://www.latimes.com/story"
    )


async def test_one_second_between_requests_to_the_same_host() -> None:
    clock = Clock()
    server = Shorteners()
    links = resolver(server, clock)
    await links.resolve("https://bit.ly/4k6BrAF")
    assert clock.elapsed == 0
    await links.resolve("https://bit.ly/4tLlljn")
    assert clock.elapsed == 1.0
    await links.resolve("https://bloom.bg/4CYQfZN")  # another host does not wait
    assert clock.elapsed == 1.0
    clock.elapsed += 5
    await links.resolve("https://bit.ly/4k6BrAF")  # long enough ago: no wait
    assert clock.elapsed == 6.0


async def test_defaults_are_polite() -> None:
    links = Resolver(AGENT)
    assert links._client.follow_redirects is False
    assert links._client.timeout == httpx.Timeout(10.0)
    assert links._spacing == 1.0
    await links.aclose()


# Asking an unknown address (spec 123 FR-003, FR-004, FR-024, research R3).

UNKNOWN = load("unknown_services.json")
STORY = "https://one.test/story"


class Sites(Shorteners):
    """Answers by address, and lets unknown sites be asked."""

    def __init__(self, hops: dict[str, Any]) -> None:
        super().__init__(hops)

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        answer = self.hops[str(request.url)]
        if isinstance(answer, BaseException):
            raise answer
        assert isinstance(answer, httpx.Response)
        return answer


def to(location: str, status: int = 301) -> httpx.Response:
    return httpx.Response(status, headers={"location": location, "set-cookie": "track=1"})


@pytest.mark.parametrize("service", UNKNOWN, ids=lambda s: s["domain"])
async def test_each_missing_service_says_where_it_leads(service: dict[str, Any]) -> None:
    chain = service["chain"]
    server = Sites({str(httpx.URL(url)): to(where) for url, _, where in chain})
    answer = await resolver(server).ask(chain[0][0])
    assert answer == Answer(Outcome.led, chain[-1][2])
    assert [str(r.url) for r in server.requests] == [url for url, _, _ in chain]
    for request in server.requests:
        assert request.headers["user-agent"] == AGENT
        assert not {"cookie", "authorization", "apikey"} & set(request.headers)


@pytest.mark.parametrize(
    ("answer", "outcome"),
    [
        (httpx.Response(200, text="<html>a page</html>"), Outcome.page),
        (httpx.Response(204), Outcome.page),
        (httpx.Response(404), Outcome.failed),
        (httpx.Response(503), Outcome.failed),
        (httpx.Response(301), Outcome.failed),
        (to("mailto:x@example.com"), Outcome.failed),
        (to("https://[::1"), Outcome.failed),
        (to("https://a]b/"), Outcome.failed),
        (to("https://one.test/" + "a" * 2000), Outcome.failed),
        (httpx.ReadTimeout("slow"), Outcome.failed),
        (Refused("not a public address"), Outcome.failed),
    ],
)
async def test_what_an_unknown_address_can_answer(answer: Any, outcome: Outcome) -> None:
    server = Sites({"https://sho.test/a": answer})
    assert await resolver(server).ask("https://sho.test/a") == Answer(outcome)
    assert len(server.requests) == 1


async def test_only_the_same_site_and_known_services_are_asked_next() -> None:
    server = Sites(
        {
            "http://sho.test/a": to("https://sho.test/a"),
            "https://sho.test/a": to("https://www.sho.test/a"),
            "https://www.sho.test/a": to("https://bit.ly/b"),
            "https://bit.ly/b": to("https://new.test/c"),
            "https://new.test/c": to(STORY),
        }
    )
    links = resolver(server)
    assert await links.ask("http://sho.test/a") == Answer(Outcome.led, "https://new.test/c")
    assert len(server.requests) == 4  # a second unknown address is not asked
    assert await links.ask("http://sho.test/a", {"new.test"}) == Answer(Outcome.led, STORY)
    assert await links.resolve("https://new.test/c", {"new.test"}) == STORY


async def test_a_page_from_a_known_service_says_nothing_about_the_unknown_one() -> None:
    server = Sites(
        {"https://sho.test/a": to("https://bit.ly/b"), "https://bit.ly/b": httpx.Response(200)}
    )
    assert await resolver(server).ask("https://sho.test/a") == Answer(Outcome.failed)


async def test_a_loop_ends_after_five_requests() -> None:
    server = Sites({"https://sho.test/a": to("https://sho.test/a")})
    assert await resolver(server).ask("https://sho.test/a") == Answer(Outcome.failed)
    assert len(server.requests) == MAX_HOPS


async def test_an_answer_that_never_ends_is_dropped_at_the_limit() -> None:
    """A real server that sends one header byte at a time: each wait is short, so only a limit
    on the whole request ends it."""

    async def drip(reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
        with contextlib.suppress(ConnectionError):
            writer.write(b"HTTP/1.1 301 Moved\r\nX-Slow: ")
            while True:
                writer.write(b"a")
                await writer.drain()
                await asyncio.sleep(0.01)

    server = await asyncio.start_server(drip, "127.0.0.1", 0)
    port = server.sockets[0].getsockname()[1]
    links = Resolver(AGENT, httpx.AsyncHTTPTransport(), limit=0.2)
    started = time.monotonic()
    assert await links.ask(f"http://127.0.0.1:{port}/a") == Answer(Outcome.failed)
    assert time.monotonic() - started < 2
    await links.aclose()
    server.close()


async def test_a_private_address_is_refused_by_default() -> None:
    links = Resolver(AGENT)
    assert await links.ask("https://localhost/a") == Answer(Outcome.failed)
    assert links._limit == 10.0
    await links.aclose()
