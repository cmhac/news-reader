"""Only public addresses are ever connected to (spec 123 FR-007, research R1)."""

import socket
from typing import Any

import httpx
import pytest
from news_reader_news_bluesky.safe_http import PublicOnlyTransport, Refused, is_public, look_up

PRIVATE = [
    "127.0.0.1",
    "10.1.2.3",
    "172.16.0.1",
    "192.168.1.1",
    "169.254.169.254",  # cloud metadata
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "255.255.255.255",
    "::1",
    "::",
    "fe80::1",
    "fd00::1",
    "ff0e::1",
    "::ffff:10.0.0.1",
    "64:ff9b::a00:1",
    "64:ff9b:1::1",
    "2002:a00:1::1",
    "2001:0:a00:1::1",
    "fe80::1%eth0",
    "a name",
]


@pytest.mark.parametrize("address", PRIVATE)
def test_private_and_reserved_addresses_are_not_public(address: str) -> None:
    assert not is_public(address)


@pytest.mark.parametrize("address", ["1.1.1.1", "2606:4700::1111", "::ffff:1.1.1.1"])
def test_ordinary_addresses_are_public(address: str) -> None:
    assert is_public(address)


class Wire:
    """Stands in for the network: answers by the address that was connected to."""

    def __init__(self, **down: Exception) -> None:
        self.down = {key.replace("_", "."): error for key, error in down.items()}
        self.requests: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        if request.url.host in self.down:
            raise self.down[request.url.host]
        return httpx.Response(301, headers={"location": "https://one.test/story"})


def client(wire: Wire, *addresses: str, error: Exception | None = None) -> httpx.AsyncClient:
    async def lookup(host: str, port: int) -> list[str]:
        assert (host, port) in (("sho.test", 443), ("sho.test", 80))
        if error:
            raise error
        return list(addresses)

    return httpx.AsyncClient(transport=PublicOnlyTransport(httpx.MockTransport(wire), lookup))


async def test_it_connects_to_the_address_it_checked_under_the_original_name() -> None:
    wire = Wire()
    async with client(wire, "1.1.1.1") as http:
        response = await http.get("https://sho.test/a")
    assert response.headers["location"] == "https://one.test/story"
    (sent,) = wire.requests
    assert str(sent.url) == "https://1.1.1.1/a"
    assert sent.headers["host"] == "sho.test"
    assert sent.extensions["sni_hostname"] == "sho.test"  # the certificate must be for the name


@pytest.mark.parametrize("addresses", [["10.0.0.1"], ["1.1.1.1", "10.0.0.1"], []])
async def test_a_name_with_any_private_address_is_refused(addresses: list[str]) -> None:
    wire = Wire()
    async with client(wire, *addresses) as http:
        with pytest.raises(Refused):
            await http.get("https://sho.test/a")
    assert wire.requests == []


@pytest.mark.parametrize("url", ["https://sho.test:8443/a", "http://sho.test:22/a"])
async def test_other_ports_are_refused(url: str) -> None:
    wire = Wire()
    async with client(wire, "1.1.1.1") as http:
        with pytest.raises(Refused):
            await http.get(url)
    assert wire.requests == []


async def test_the_next_address_is_tried_when_one_does_not_connect() -> None:
    wire = Wire(**{"1_1_1_1": httpx.ConnectError("down")})
    async with client(wire, "1.1.1.1", "1.0.0.1") as http:
        assert (await http.get("http://sho.test/a")).status_code == 301
    assert [r.url.host for r in wire.requests] == ["1.1.1.1", "1.0.0.1"]
    async with client(wire, "1.1.1.1") as http:
        with pytest.raises(httpx.ConnectError):
            await http.get("http://sho.test/a")


@pytest.mark.parametrize("error", [socket.gaierror("no such name"), UnicodeError("bad label")])
async def test_an_unknown_name_is_a_failed_connection(error: Exception) -> None:
    async with client(Wire(), error=error) as http:
        with pytest.raises(httpx.ConnectError):
            await http.get("https://sho.test/a")


@pytest.mark.parametrize("name", ["localhost", "127.0.0.1", "2130706433"])
async def test_the_real_lookup_finds_local_names_and_the_real_client_refuses_them(
    name: str,
) -> None:
    assert not any(is_public(address) for address in await look_up(name, 443))
    async with httpx.AsyncClient(transport=PublicOnlyTransport()) as http:
        with pytest.raises(Refused):
            await http.get(f"https://{name}/a")


async def test_no_connection_is_kept(monkeypatch: pytest.MonkeyPatch) -> None:
    made: dict[str, Any] = {}

    def transport(**options: Any) -> httpx.MockTransport:
        made.update(options)
        return httpx.MockTransport(Wire())

    monkeypatch.setattr(httpx, "AsyncHTTPTransport", transport)
    PublicOnlyTransport()
    assert made["limits"].max_keepalive_connections == 0
