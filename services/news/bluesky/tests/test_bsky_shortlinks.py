"""Short links are resolved by asking only the shortener (research R5), on recorded chains."""

from typing import Any

import httpx
import pytest
from bsky_fakes import REDIRECTS, Clock
from news_reader_news_bluesky.links import is_shortener
from news_reader_news_bluesky.shortlinks import MAX_HOPS, Resolver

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
