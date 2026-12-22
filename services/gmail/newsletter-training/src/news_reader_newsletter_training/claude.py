"""Ask Claude for structured answers, inside a spending limit (spec 117 FR-023, FR-024).

Before a request goes out, the most it could cost is set aside; if that would pass the limit the
request is not sent. Afterwards the real cost, from the token counts in the reply, replaces it.
Logs and errors never hold the key.
"""

from __future__ import annotations

import json
import threading
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any

from .grid import Slot
from .recipe import Price, Recipe

__all__ = [
    "AnthropicClient",
    "ClaudeUnavailable",
    "Client",
    "Ledger",
    "LimitReached",
    "Raw",
    "Reply",
    "Request",
]


class LimitReached(RuntimeError):
    """The next request could pass the spending limit."""


class ClaudeUnavailable(RuntimeError):
    """Claude can't be used right now (a bad key, no credit, or an outage)."""


class Ledger:
    """What a run has spent, shared by the threads that ask."""

    def __init__(self, limit: float, spent: float = 0.0) -> None:
        self.limit = limit
        self.spent = spent
        self._held = 0.0
        self._lock = threading.Lock()

    def hold(self, amount: float) -> None:
        with self._lock:
            if self.spent + self._held + amount > self.limit:
                raise LimitReached(f"the next request could pass the ${self.limit:.2f} limit")
            self._held += amount

    def settle(self, held: float, cost: float) -> None:
        with self._lock:
            self._held -= held
            self.spent += cost


@dataclass(frozen=True)
class Request:
    """``slots`` says who the request is about. It is never sent: only the free stand-in uses it."""

    kind: str
    model: str
    prompt: str
    schema: Mapping[str, Any]
    max_tokens: int
    slots: tuple[Slot, ...] = ()


@dataclass(frozen=True)
class Raw:
    """A reply as it came: ``stop`` is ``end_turn`` when it is complete."""

    text: str
    stop: str
    input_tokens: int
    output_tokens: int


@dataclass(frozen=True)
class Reply:
    data: Any
    reason: str | None
    cost: float


def price(p: Price, input_tokens: float, output_tokens: float) -> float:
    return (input_tokens * p.input + output_tokens * p.output) / 1_000_000


class Client:
    """The part both the real client and the stand-in share: cost and reading the reply."""

    def __init__(self, recipe: Recipe, ledger: Ledger) -> None:
        self._prices = recipe.prices
        self.ledger = ledger

    def _send(self, request: Request) -> Raw:
        raise NotImplementedError

    def most(self, request: Request) -> float:
        """The most a request can cost. A token is at least two bytes of ordinary text."""
        size = len(request.prompt.encode()) + len(json.dumps(request.schema))
        return price(self._prices[request.model], size / 2, request.max_tokens)

    def ask(self, request: Request) -> Reply:
        held = self.most(request)
        self.ledger.hold(held)
        cost = held  # a request that dies halfway counts in full
        try:
            raw = self._send(request)
            cost = price(self._prices[request.model], raw.input_tokens, raw.output_tokens)
        except ConnectionError:
            return Reply(None, "no answer", cost)
        except ClaudeUnavailable:
            cost = 0.0
            raise
        finally:
            self.ledger.settle(held, cost)
        if raw.stop != "end_turn":
            return Reply(None, raw.stop, cost)
        try:
            return Reply(json.loads(raw.text), None, cost)
        except ValueError:
            return Reply(None, "broken reply", cost)


class AnthropicClient(Client):
    """The real thing. ``sdk`` is an ``anthropic.Anthropic``; tests pass one with a fake network."""

    def __init__(self, recipe: Recipe, ledger: Ledger, sdk: Any) -> None:
        super().__init__(recipe, ledger)
        self._sdk = sdk

    def _send(self, request: Request) -> Raw:
        import anthropic

        try:
            with self._sdk.messages.stream(
                model=request.model,
                max_tokens=request.max_tokens,
                messages=[{"role": "user", "content": request.prompt}],
                output_config={
                    "effort": "low",
                    "format": {"type": "json_schema", "schema": dict(request.schema)},
                },
            ) as stream:
                message = stream.get_final_message()
        except anthropic.APIStatusError as error:
            raise ClaudeUnavailable(f"Claude answered {error.status_code}") from None
        except anthropic.APIConnectionError:
            raise ConnectionError from None
        text = "".join(b.text for b in message.content if b.type == "text")
        return Raw(
            text,
            str(message.stop_reason),
            message.usage.input_tokens,
            message.usage.output_tokens,
        )


def schema(properties: Mapping[str, Any]) -> dict[str, Any]:
    """A JSON Schema object with every property required and no others allowed."""
    return {
        "type": "object",
        "properties": dict(properties),
        "required": list(properties),
        "additionalProperties": False,
    }
