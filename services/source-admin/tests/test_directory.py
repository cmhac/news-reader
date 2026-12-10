"""The real directory against a recording transport: it asks only Bluesky's public API."""

import httpx
import pytest
from source_admin.directory import (
    BlueskyDirectory,
    DirectoryError,
    Identity,
    IdentityError,
    user_agent,
)

from tests.fakes import TAMPA, WAPO


class Bluesky:
    def __init__(self) -> None:
        self.requests: list[httpx.Request] = []
        self.status = 200

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        assert request.url.host == "public.api.bsky.app"
        if self.status != 200:
            return httpx.Response(self.status)
        if request.url.path.endswith("resolveHandle"):
            handle = request.url.params["handle"]
            known = {"washingtonpost.com": WAPO, "tampabaytimes.bsky.social": TAMPA}
            if handle not in known:
                return httpx.Response(400, json={"message": "Unable to resolve handle"})
            return httpx.Response(200, json={"did": known[handle]})
        actor = request.url.params["actor"]
        if actor == WAPO:
            return httpx.Response(200, json={"did": WAPO, "handle": "washingtonpost.com"})
        if actor == TAMPA:
            verified = {"verifiedStatus": "valid"}
            return httpx.Response(
                200,
                json={
                    "did": TAMPA,
                    "handle": "TampaBayTimes.bsky.social",
                    "verification": verified,
                },
            )
        if actor == "did:plc:nohandle":
            return httpx.Response(200, json={"did": actor})
        return httpx.Response(400, json={"message": "Profile not found"})


def directory(server: Bluesky) -> BlueskyDirectory:
    return BlueskyDirectory(httpx.MockTransport(server))


def test_look_up_resolve_and_handle_of(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("SOURCE_ADMIN_CONTACT", "me@example.com")
    server = Bluesky()
    found = directory(server).look_up("WashingtonPost.com", "washingtonpost.com")
    assert found == Identity("washingtonpost.com", WAPO, "domain_handle")
    assert directory(server).look_up("tampabaytimes.bsky.social", "tampabay.com").evidence == (
        "bluesky_verified"
    )
    assert directory(server).resolve("@WashingtonPost.com") == WAPO
    assert directory(server).resolve("nope.example.com") is None
    assert directory(server).handle_of(TAMPA) == "tampabaytimes.bsky.social"
    assert directory(server).handle_of("did:plc:gone") is None
    assert directory(server).handle_of("did:plc:nohandle") is None
    with pytest.raises(IdentityError, match="does not resolve"):
        directory(server).look_up("nope.example.com", "example.com")
    agents = {r.headers["user-agent"] for r in server.requests}
    assert agents == {"NewsReaderSourceAdmin/0.1.0 (+me@example.com)"}
    assert user_agent() == "NewsReaderSourceAdmin/0.1.0"


def test_bluesky_being_down_is_its_own_error(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("SOURCE_ADMIN_CONTACT", raising=False)
    server = Bluesky()
    server.status = 502
    for call in (
        lambda: directory(server).resolve("washingtonpost.com"),
        lambda: directory(server).handle_of(WAPO),
        lambda: directory(server).look_up("washingtonpost.com", "washingtonpost.com"),
    ):
        with pytest.raises(DirectoryError, match="could not ask Bluesky: 502 from Bluesky"):
            call()
    assert server.requests[0].headers["user-agent"] == "NewsReaderSourceAdmin/0.1.0"
