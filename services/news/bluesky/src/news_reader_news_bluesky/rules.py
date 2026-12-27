"""Which outlet a web address belongs to, by every outlet's domain rules (spec 124, research R3)."""

from __future__ import annotations

from collections.abc import Iterable
from dataclasses import dataclass
from urllib.parse import urlsplit

from .links import host_of

__all__ = ["Rule", "Rules"]


@dataclass(frozen=True)
class Rule:
    """A host with its subdomains and an optional section (`/athletic`) that belongs to a source
    or is left out of it."""

    source_id: str
    host: str
    section: str = ""
    belongs: bool = True

    def covers(self, path: str) -> bool:
        """Whole path parts only: `/athletic` does not cover `/athletics`."""
        return not self.section or path == self.section or path.startswith(self.section + "/")


class Rules:
    def __init__(self, rules: Iterable[Rule]) -> None:
        self._by_host: dict[str, list[Rule]] = {}
        for rule in rules:
            self._by_host.setdefault(rule.host, []).append(rule)
        for held in self._by_host.values():
            # The longest section first. At equal length an owner comes before a rule leaving out.
            held.sort(key=lambda rule: (-len(rule.section), not rule.belongs))

    def _matching(self, url: str) -> Iterable[Rule]:
        """Every rule that covers the address, the most specific first."""
        host = host_of(url)
        if host is None:
            return
        path = urlsplit(url.strip()).path.lower().rstrip("/")
        labels = host.removeprefix("www.").split(".")
        for start in range(len(labels) - 1):
            for rule in self._by_host.get(".".join(labels[start:]), ()):
                if rule.covers(path):
                    yield rule

    def owner(self, url: str) -> str | None:
        """The source the address belongs to. A rule that leaves an address out speaks only for
        its own source, so a wider rule of another source still applies."""
        out: set[str] = set()
        for rule in self._matching(url):
            if not rule.belongs:
                out.add(rule.source_id)
            elif rule.source_id not in out:
                return rule.source_id
        return None

    def covered(self, url: str) -> bool:
        """True when any outlet has a rule for the address."""
        return next(iter(self._matching(url)), None) is not None

    def section_open_to(self, url: str, source_id: str) -> bool:
        """True when only other outlets' whole sites cover the address, so that one section of
        it may still turn out to be this source's own."""
        return all(rule.source_id != source_id and not rule.section for rule in self._matching(url))

    def left_out(self, url: str, source_id: str) -> bool:
        """True when the source's own most specific rule for the address leaves it out."""
        for rule in self._matching(url):
            if rule.source_id == source_id:
                return not rule.belongs
        return False
