"""Is this handle the outlet's official account, and does it still point at the same account?
(research R9). Shared by the ingest pass and the admin tool."""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Protocol

from .links import on_domain

__all__ = ["Identity", "IdentityError", "Lookup", "evidence_for", "handle_matches", "look_up"]

DOMAIN_HANDLE = "domain_handle"
BLUESKY_VERIFIED = "bluesky_verified"
UNVERIFIED = "unverified"


class IdentityError(Exception):
    """The handle cannot be used; the message says why."""


class Lookup(Protocol):
    async def resolve_handle(self, handle: str) -> str | None: ...
    async def get_profile(self, actor: str) -> dict[str, object]: ...


@dataclass(frozen=True)
class Identity:
    handle: str
    did: str
    evidence: str


def normalize(handle: str) -> str:
    return handle.strip().lstrip("@").lower().rstrip(".")


def evidence_for(handle: str, domain: str, profile: Mapping[str, object]) -> str:
    """How the account is judged official: its handle is the outlet's own domain (or a
    subdomain), or Bluesky shows a valid verification, or neither."""
    if on_domain(f"https://{handle}/", domain):
        return DOMAIN_HANDLE
    verification = profile.get("verification")
    if isinstance(verification, dict) and verification.get("verifiedStatus") == "valid":
        return BLUESKY_VERIFIED
    return UNVERIFIED


async def look_up(client: Lookup, handle: str, domain: str) -> Identity:
    """Resolve a handle, check that the account names the same handle back, judge the evidence."""
    name = normalize(handle)
    if not name:
        raise IdentityError("the handle is empty")
    did = await client.resolve_handle(name)
    if did is None:
        raise IdentityError(f"{name} does not resolve to a Bluesky account")
    profile = await client.get_profile(did)
    claimed = profile.get("handle")
    if profile.get("did") != did or not isinstance(claimed, str) or normalize(claimed) != name:
        raise IdentityError(f"the account {name} resolves to does not name that handle back")
    return Identity(name, did, evidence_for(name, domain, profile))


async def handle_matches(client: Lookup, handle: str, did: str) -> bool:
    """True when the stored handle still resolves to the stored account."""
    return await client.resolve_handle(normalize(handle)) == did
