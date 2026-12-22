"""Write a sender with Claude, address it, and have it labelled blind (spec 117 FR-010 to FR-015).

Claude invents the organization and the words. Code decides everything else, including the
address, the headers and the phrase that makes one of the app's detection rules fire, so the
mix of rules is the same for newsletters and other mail.
"""

from __future__ import annotations

import random
import re
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, replace
from datetime import timedelta
from typing import Any

from .claude import Client, Reply, Request, schema
from .grid import Brief, Slot, brief
from .recipe import Recipe
from .records import Mail, Record

__all__ = ["Attempt", "Writer", "units"]

LABEL_TEXT = {"newsletter": "a newsletter", "other": "NOT a newsletter"}
LEVEL_TEXT = {
    "easy": "Easy. Everything about the mail points to the correct answer.",
    "medium": "Medium. The signals are mixed: include one or two things more common in the other "
    "group, but the main purpose is still clear to a careful reader.",
}
RULE_TEXT = {
    4: '- Use the word "newsletter" in the display name or in the subjects.',
}
SHOWN_EMAILS, SHOWN_TEXT = 4, 1500
MARKERS = ("View in browser", "View this email in your browser", "View online", "Read online")

_DOMAIN = re.compile(r"[a-z0-9][a-z0-9-]{1,40}(\.[a-z]{2,12}){1,2}")
_LINK = re.compile(r"\[link:\s*([^\]]*?)\s*\]", re.IGNORECASE)

_EMAILS = {
    "type": "array",
    "items": schema({"subject": {"type": "string"}, "body": {"type": "string"}}),
}
_TEXT = {"type": "string"}
ONE = schema({"organization": _TEXT, "display_name": _TEXT, "domain": _TEXT, "emails": _EMAILS})
_SIDE = schema({"display_name": _TEXT, "emails": _EMAILS})
TWO = schema({"organization": _TEXT, "domain": _TEXT, "newsletter": _SIDE, "other": _SIDE})
LABEL = schema({"reason": _TEXT, "newsletter": {"type": "boolean"}})


@dataclass(frozen=True)
class Attempt:
    """One try at one sender, saved as one line of a run file."""

    slot: str
    attempt: int
    status: str  # ok, failed or disagreed
    reason: str | None
    record: Record | None
    labels: tuple[bool, ...]
    cost: float

    def to_json(self) -> dict[str, Any]:
        return {
            **vars(self),
            "labels": list(self.labels),
            "record": self.record.to_json() if self.record else None,
        }

    @classmethod
    def from_json(cls, data: Mapping[str, Any]) -> Attempt:
        record = Record.from_json(data["record"]) if data["record"] else None
        return cls(**{**data, "labels": tuple(data["labels"]), "record": record})


def units(slots: Sequence[Slot]) -> list[tuple[Slot, ...]]:
    """What is written together: one sender, or both senders of a pair."""
    out: dict[str, tuple[Slot, ...]] = {}
    for s in slots:
        key = s.pair or s.id
        out[key] = (*out.get(key, ()), s)
    return list(out.values())


def fill(template: str, values: Mapping[str, object]) -> str:
    """Replace every ``{{name}}``; a name the code does not know is a mistake and raises."""
    return re.sub(r"\{\{(\w+)\}\}", lambda m: str(values[m[1]]), template)


def _count(n: int) -> str:
    return "1 email" if n == 1 else f"{n} emails"


def _slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", text.lower())


def _render(body: str, domain: str, b: Brief, rng: random.Random) -> str:
    """Links as a plain-text part shows them, or as text pulled out of HTML loses them."""

    def link(match: re.Match[str]) -> str:
        if not b.plain:
            return match[1]
        code = "".join(rng.choices("abcdefghijkmnpqrstuvwxyz23456789", k=rng.choice((8, 16, 40))))
        return f"{match[1]} (https://{rng.choice(('links.', 'click.', 'www.', ''))}{domain}/{code})"

    text = _LINK.sub(link, body).strip()
    return text if b.plain else " ".join(text.split())


def _address(b: Brief, slot: Slot, name: str, organization: str, domain: str) -> str:
    words = [_slug(w) for w in name.split()]
    first = next((w for w in words if len(w) > 2 and w != "the"), "hello")
    local = {"{name}": first, "{org}": _slug(organization)[:24]}.get(b.local, b.local)
    if slot.rule == 2:
        local = {"no-reply": "newsletter-noreply", "{org}": f"{local}newsletter"}.get(
            b.local, "newsletter"
        )
    sub = f"{b.subdomain}." if b.subdomain else ""
    return f"{local}@{sub}{domain}"


def _record(
    slot: Slot, b: Brief, data: Mapping[str, Any], organization: str, domain: str
) -> Record:
    rng = random.Random(f"{slot.id}/{domain}")
    name = " ".join(str(data["display_name"]).split())
    headers = {"list-unsubscribe": f"<https://{domain}/u>"}
    if slot.rule == 3:
        headers["list-id"] = f"<{_slug(name) or 'mail'}.{domain}>"
    if slot.rule == 4 and "newsletter" not in name.lower():
        headers["x-campaign"] = "newsletter"
    marker = rng.choice(MARKERS)
    top = rng.random() < 0.5
    mails = []
    for i, email in enumerate(data["emails"]):
        body = str(email["body"])
        if slot.rule == 5:
            line = f"[link: {marker}]"
            body = f"{line}\n\n{body}" if top else f"{body}\n\n{line}"
        text = _render(body, domain, b, rng)
        mails.append(
            Mail(
                " ".join(str(email["subject"]).split()),
                " ".join(text.split())[:200],
                text,
                (b.start + timedelta(days=b.gap * i)).isoformat(),
                headers,
            )
        )
    return Record(
        slot.id,
        slot.label,
        slot.topic,
        slot.type,
        slot.difficulty,
        slot.edge,
        slot.pair,
        slot.block,
        organization,
        name,
        _address(b, slot, name, organization, domain),
        tuple(mails),
    )


class Writer:
    """Turns a unit of slots into attempts: write, address, check, label."""

    def __init__(self, recipe: Recipe, prompts: Mapping[str, str], client: Client) -> None:
        self._recipe = recipe
        self._prompts = prompts
        self._client = client

    # Prompts

    def _shared(self, slot: Slot, b: Brief) -> dict[str, object]:
        gaps = {1: "day", 7: "week", 14: "two weeks", 30: "month"}
        return {
            "definition": self._prompts["definition"].strip(),
            "topic": self._recipe.topic(slot.topic).name,
            "angle": b.angle,
            "place": b.place,
            "tone": b.tone,
            "format": b.format,
            "footer": b.footer,
            "initial": b.initial,
            "low": b.words[0],
            "high": b.words[1],
            "date": f"{b.start:%B} {b.start.day}, {b.start.year}",
            "gap": gaps[b.gap],
        }

    def write_request(self, unit: Sequence[Slot], attempt: int) -> Request:
        """The request for a unit. Room for 1,500 tokens an email, plus thinking."""
        recipe, models = self._recipe, self._recipe.models
        room = 4000 + 1500 * sum(s.emails for s in unit)
        slot = unit[0]
        values = self._shared(slot, brief(recipe, slot, attempt))
        if len(unit) == 2:
            for s in unit:
                t = recipe.type(s.type)
                values |= {
                    f"{s.label}_emails": _count(s.emails),
                    f"{s.label}_type": t.name,
                    f"{s.label}_about": t.about,
                }
            prompt = fill(self._prompts["pair"], values)
            return Request("pair", models["pair_writer"], prompt, TWO, room, tuple(unit))
        t = recipe.type(slot.type)
        if slot.edge:
            edge = recipe.edge(slot.edge)
            level = f"Hard. At a glance it looks like the opposite. {edge.name}: {edge.about}"
        else:
            level = LEVEL_TEXT[slot.difficulty]
        values |= {
            "emails": _count(slot.emails),
            "label": LABEL_TEXT[slot.label],
            "type": t.name,
            "type_about": t.about,
            "difficulty": level,
            "name": brief(recipe, slot, attempt).name,
            "rule": RULE_TEXT.get(slot.rule, ""),
        }
        return Request(
            "write", models["writer"], fill(self._prompts["write"], values), ONE, room, (slot,)
        )

    def label_requests(self, slot: Slot, record: Record) -> list[Request]:
        """Blind: only the mail itself. Hard senders go to a second, stronger model too."""
        shown = [f"From: {record.display_name} <{record.address}>"]
        shown += [
            f"Email {i + 1}\nSubject: {m.subject}\n\n{m.body[:SHOWN_TEXT]}"
            for i, m in enumerate(record.emails[:SHOWN_EMAILS])
        ]
        prompt = fill(
            self._prompts["label"],
            {
                "definition": self._prompts["definition"].strip(),
                "sender": "\n\n---\n\n".join(shown),
            },
        )
        names = ["labeller", "second_labeller"] if slot.edge else ["labeller"]
        return [
            Request("label", self._recipe.models[n], prompt, LABEL, 4000, (slot,)) for n in names
        ]

    def most(self, unit: Sequence[Slot], attempt: int) -> float:
        """The most a unit can cost, for the amount a run sets aside before a batch."""
        tries = self._recipe.limits.tries
        request = self.write_request(unit, attempt)
        cost = tries * self._client.most(request)
        for slot in unit:
            fake = Record("", "", "", "", "", None, None, 0, "", "", "", ())
            for r in self.label_requests(slot, fake):
                text = "x" * (SHOWN_EMAILS * (SHOWN_TEXT + 300) * 2)
                cost += tries * self._client.most(replace(r, prompt=r.prompt + text))
        return cost

    # Work

    def _ask(self, request: Request) -> tuple[Reply, float]:
        """Ask again a limited number of times after a refusal or a broken reply."""
        cost = 0.0
        for _ in range(self._recipe.limits.tries):
            reply = self._client.ask(request)
            cost += reply.cost
            if reply.reason is None:
                break
        return reply, cost

    def _build(self, unit: Sequence[Slot], attempt: int, data: Any) -> list[Record]:
        """Records from a reply. Raises ValueError when the reply is not usable."""
        domain = str(data["domain"]).strip().lower().removeprefix("www.")
        if not _DOMAIN.fullmatch(domain):
            raise ValueError("unusable domain")
        organization = " ".join(str(data["organization"]).split())
        out = []
        for slot in unit:
            side = data[slot.label] if len(unit) == 2 else data
            if len(side["emails"]) < slot.emails:
                raise ValueError("wrong number of emails")
            # Claude sometimes writes a few more than it was asked for. The first ones are fine.
            side = {**side, "emails": side["emails"][: slot.emails]}
            out.append(
                _record(slot, brief(self._recipe, slot, attempt), side, organization, domain)
            )
        return out

    def run(self, unit: Sequence[Slot], attempt: int) -> list[Attempt]:
        """One attempt for each sender of the unit. When one of a pair fails, both do."""
        reply, cost = self._ask(self.write_request(unit, attempt))
        share = cost / len(unit)
        reason, records = reply.reason, []
        if reason is None:
            try:
                records = self._build(unit, attempt, reply.data)
            except ValueError as error:
                reason = str(error)
        if reason is not None:
            return [Attempt(s.id, attempt, "failed", reason, None, (), share) for s in unit]
        out = []
        for slot, record in zip(unit, records, strict=True):
            status, why, labels, spent = "ok", None, [], share
            for request in self.label_requests(slot, record):
                answer, more = self._ask(request)
                spent += more
                if answer.reason is not None:
                    status, why = "failed", f"no label: {answer.reason}"
                    break
                labels.append(bool(answer.data["newsletter"]))
                if labels[-1] != (slot.label == "newsletter"):
                    status, why = "disagreed", ("first label", "second label")[len(labels) - 1]
                    break
            out.append(Attempt(slot.id, attempt, status, why, record, tuple(labels), spent))
        return out
