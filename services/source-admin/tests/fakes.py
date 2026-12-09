"""A fake Bluesky directory and sample data for the admin tool's tests."""

from __future__ import annotations

from source_admin.catalogue import MemoryCatalogue
from source_admin.directory import DirectoryError, Identity, IdentityError

WAPO = "did:plc:k5nskatzhyxersjilvtnz4lh"
TAMPA = "did:plc:4dgnxskrhxcuarkyb4wk5tfd"
FAN = "did:plc:fanaccount000000000000000"


class FakeDirectory:
    """Handles and the accounts they point at; `verified` lists DIDs with a Bluesky badge."""

    def __init__(self) -> None:
        self.handles: dict[str, str] = {
            "washingtonpost.com": WAPO,
            "tampabaytimes.bsky.social": TAMPA,
            "wapofans.bsky.social": FAN,
        }
        self.verified = {WAPO, TAMPA}
        self.down = False
        self.calls: list[tuple[str, str]] = []

    def _enter(self, what: str, value: str) -> None:
        self.calls.append((what, value))
        if self.down:
            raise DirectoryError("could not ask Bluesky: timed out")

    def look_up(self, handle: str, domain: str) -> Identity:
        name = handle.strip().lstrip("@").lower()
        self._enter("look_up", name)
        did = self.handles.get(name)
        if did is None:
            raise IdentityError(f"{name} does not resolve to a Bluesky account")
        if name == domain or name.endswith("." + domain):
            return Identity(name, did, "domain_handle")
        return Identity(name, did, "bluesky_verified" if did in self.verified else "unverified")

    def resolve(self, handle: str) -> str | None:
        self._enter("resolve", handle)
        return self.handles.get(handle)

    def handle_of(self, did: str) -> str | None:
        self._enter("handle_of", did)
        return next((h for h, d in self.handles.items() if d == did), None)


def catalogue_with_wapo() -> MemoryCatalogue:
    from source_admin import ops

    cat = MemoryCatalogue()
    ops.account_add(
        cat,
        FakeDirectory(),
        "washingtonpost.com",
        "wapo",
        name="The Washington Post",
        domain="washingtonpost.com",
        paywalled=True,
    )
    return cat
