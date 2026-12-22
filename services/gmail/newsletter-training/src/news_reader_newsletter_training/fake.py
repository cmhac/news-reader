"""A free stand-in for Claude: made-up words in the right shape, for tests and dry runs.

It lets the whole pipeline run without a key or a cost. Its mail is nonsense, so a model trained
on it means nothing. A few replies fail or disagree on purpose, as real ones will.
"""

from __future__ import annotations

import json
import random
from collections import Counter

from .claude import Client, Ledger, Raw, Request
from .grid import Slot
from .recipe import Recipe

__all__ = ["FakeClient"]

_START = [
    "b",
    "br",
    "c",
    "ch",
    "d",
    "f",
    "fl",
    "g",
    "gr",
    "h",
    "j",
    "k",
    "l",
    "m",
    "n",
    "p",
    "pr",
    "qu",
    "r",
    "s",
    "sh",
    "st",
    "t",
    "th",
    "tr",
    "v",
    "w",
]
_MIDDLE = ["a", "e", "i", "o", "u", "ai", "ea", "oo", "ou"]
_END = ["n", "r", "l", "m", "t", "d", "s", "nd", "rt", "st", "ck", "ng"]
_NEWS = [
    "essay",
    "story",
    "reported",
    "why",
    "readers",
    "explained",
    "history",
    "wrote",
    "chapter",
    "notes",
    "interview",
    "week",
]
_OTHER = [
    "sale",
    "order",
    "offer",
    "shop",
    "account",
    "donate",
    "tickets",
    "update",
    "plan",
    "price",
    "deal",
    "renew",
]


class FakeClient(Client):
    """``trouble`` is the share of requests that fail or get the wrong label."""

    trouble = 0.03

    def __init__(self, recipe: Recipe, ledger: Ledger) -> None:
        super().__init__(recipe, ledger)
        self._asked: Counter[tuple[str, str]] = Counter()

    def _words(self, rng: random.Random, n: int) -> list[str]:
        return [
            "".join(rng.choice(p) for p in (_START, _MIDDLE, _END, _MIDDLE, _END)) for _ in range(n)
        ]

    def _emails(self, slot: Slot, rng: random.Random) -> list[dict[str, str]]:
        ours, theirs = (_NEWS, _OTHER) if slot.label == "newsletter" else (_OTHER, _NEWS)
        mixed = {"easy": 0, "medium": 2, "hard": 4}[slot.difficulty]
        emails = []
        for _ in range(slot.emails):
            words = self._words(rng, 40) + rng.choices(ours, k=6) + rng.choices(theirs, k=mixed)
            rng.shuffle(words)
            emails.append(
                {
                    "subject": " ".join(self._words(rng, 3) + rng.choices(ours, k=1)),
                    "body": " ".join(words) + "\n\n[link: Unsubscribe]",
                }
            )
        return emails

    def _send(self, request: Request) -> Raw:
        key = (request.model, request.prompt)
        self._asked[key] += 1  # the same question again gets another answer
        rng = random.Random(f"{key}/{self._asked[key]}")
        trouble = rng.random() < self.trouble
        tokens = len(request.prompt) // 4
        if request.kind == "label":
            right = request.slots[0].label == "newsletter"
            answer = {"reason": "stand-in", "newsletter": right != trouble}
            return Raw(json.dumps(answer), "end_turn", tokens, 60)
        if trouble:
            return Raw("", "refusal", tokens, 5)
        organization, domain = " ".join(self._words(rng, 2)).title(), "".join(self._words(rng, 2))
        sides = {
            s.label: {
                "display_name": " ".join(self._words(rng, 2)).title(),
                "emails": self._emails(s, rng),
            }
            for s in request.slots
        }
        top = {"organization": organization, "domain": f"{domain}.com"}
        data = {**top, **(sides if len(sides) == 2 else next(iter(sides.values())))}
        text = json.dumps(data)
        return Raw(text, "end_turn", tokens, len(text) // 4)
