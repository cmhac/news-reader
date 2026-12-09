"""Is the handle the outlet's official account (research R9), on recorded answers."""

from typing import Any

import pytest
from bsky_fakes import IDENTITY, FakeBluesky
from news_reader_news_bluesky.identity import (
    Identity,
    IdentityError,
    evidence_for,
    handle_matches,
    look_up,
    normalize,
)

WAPO = "did:plc:k5nskatzhyxersjilvtnz4lh"
TAMPA = "did:plc:4dgnxskrhxcuarkyb4wk5tfd"


def bluesky() -> FakeBluesky:
    fake = FakeBluesky()
    for handle, recorded in IDENTITY.items():
        fake.handles[handle] = recorded["resolveHandle"]["body"].get("did")
    return fake


async def test_domain_handle() -> None:
    found = await look_up(bluesky(), "@WashingtonPost.com", "washingtonpost.com")
    assert found == Identity("washingtonpost.com", WAPO, "domain_handle")


async def test_bluesky_verified_when_the_handle_is_not_on_the_domain() -> None:
    found = await look_up(bluesky(), "tampabaytimes.bsky.social", "tampabay.com")
    assert found == Identity("tampabaytimes.bsky.social", TAMPA, "bluesky_verified")


def test_evidence_rule() -> None:
    assert evidence_for("opinion.bloomberg.com", "bloomberg.com", {}) == "domain_handle"
    assert evidence_for("x.bsky.social", "example.com", {}) == "unverified"
    assert evidence_for("x.bsky.social", "example.com", {"verification": "x"}) == "unverified"
    none = {"verification": {"verifiedStatus": "none"}}
    assert evidence_for("x.bsky.social", "example.com", none) == "unverified"


@pytest.mark.parametrize(
    ("handle", "words"),
    [("  ", "empty"), ("no-such-handle-zzz.example.test", "does not resolve")],
)
async def test_refused(handle: str, words: str) -> None:
    with pytest.raises(IdentityError, match=words):
        await look_up(bluesky(), handle, "example.test")


@pytest.mark.parametrize(
    "profile",
    [
        {"did": "did:plc:other", "handle": "washingtonpost.com"},
        {"did": WAPO, "handle": "someoneelse.com"},
        {"did": WAPO, "handle": None},
    ],
)
async def test_profile_must_name_the_handle_back(profile: dict[str, Any]) -> None:
    fake = bluesky()

    async def get_profile(actor: str) -> dict[str, Any]:
        return profile

    fake.get_profile = get_profile  # type: ignore[method-assign]
    with pytest.raises(IdentityError, match="does not name that handle back"):
        await look_up(fake, "washingtonpost.com", "washingtonpost.com")


async def test_handle_matches() -> None:
    assert await handle_matches(bluesky(), "WashingtonPost.com", WAPO)
    assert not await handle_matches(bluesky(), "washingtonpost.com", TAMPA)
    assert not await handle_matches(bluesky(), "no-such-handle-zzz.example.test", WAPO)
    assert normalize("@Example.COM.") == "example.com"
