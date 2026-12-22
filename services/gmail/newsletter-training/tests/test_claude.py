from __future__ import annotations

import json
from typing import Any

import anthropic
import httpx2
import pytest
from news_reader_newsletter_training.claude import (
    AnthropicClient,
    ClaudeUnavailable,
    Client,
    Ledger,
    LimitReached,
    Request,
    schema,
)
from news_reader_newsletter_training.recipe import Recipe

HAIKU = "claude-haiku-5-5"
ASK = Request("write", HAIKU, "Write a letter", schema({"a": {"type": "string"}}), 1000)


def test_the_ledger_never_passes_its_limit() -> None:
    ledger = Ledger(1.0, spent=0.5)
    ledger.hold(0.4)
    with pytest.raises(LimitReached, match=r"\$1.00"):
        ledger.hold(0.2)
    ledger.settle(0.4, 0.1)
    ledger.hold(0.2)
    assert ledger.spent == pytest.approx(0.6)


def _events(text: str, stop: str) -> bytes:
    message: dict[str, Any] = {
        "id": "msg_1", "type": "message", "role": "assistant", "model": HAIKU, "content": [],
        "stop_reason": None, "stop_sequence": None, "usage": {"input_tokens": 100, "output_tokens": 1},
    }  # fmt: skip
    events: list[dict[str, Any]] = [
        {"type": "message_start", "message": message},
        {"type": "content_block_start", "index": 0, "content_block": {"type": "text", "text": ""}},
        {"type": "content_block_delta", "index": 0, "delta": {"type": "text_delta", "text": text}},
        {"type": "content_block_stop", "index": 0},
        {
            "type": "message_delta",
            "delta": {"stop_reason": stop, "stop_sequence": None},
            "usage": {"output_tokens": 200},
        },
        {"type": "message_stop"},
    ]
    return "".join(f"event: {e['type']}\ndata: {json.dumps(e)}\n\n" for e in events).encode()


def _client(recipe: Recipe, handler: Any) -> AnthropicClient:
    sdk = anthropic.Anthropic(
        api_key="test",
        max_retries=0,
        http_client=httpx2.Client(transport=httpx2.MockTransport(handler)),
    )
    return AnthropicClient(recipe, Ledger(1.0), sdk)


def test_a_reply_is_read_and_paid_for(recipe: Recipe) -> None:
    sent: list[dict[str, Any]] = []

    def handler(request: httpx2.Request) -> httpx2.Response:
        sent.append(json.loads(request.content))
        return httpx2.Response(
            200,
            headers={"content-type": "text/event-stream"},
            content=_events('{"a": "hi"}', "end_turn"),
        )

    client = _client(recipe, handler)
    reply = client.ask(ASK)
    assert reply.data == {"a": "hi"} and reply.reason is None
    assert reply.cost == pytest.approx((100 * 0.10 + 200 * 0.50) / 1e6)
    assert client.ledger.spent == pytest.approx(reply.cost)
    assert sent[0]["model"] == HAIKU and sent[0]["stream"] is True
    assert sent[0]["output_config"]["format"]["type"] == "json_schema"
    assert "slots" not in sent[0]


@pytest.mark.parametrize(
    ("text", "stop", "reason"),
    [
        ("", "refusal", "refusal"),
        ("{", "max_tokens", "max_tokens"),
        ("{", "end_turn", "broken reply"),
    ],
)
def test_an_unusable_reply_still_costs(recipe: Recipe, text: str, stop: str, reason: str) -> None:
    client = _client(
        recipe,
        lambda r: httpx2.Response(
            200, headers={"content-type": "text/event-stream"}, content=_events(text, stop)
        ),
    )
    reply = client.ask(ASK)
    assert reply.data is None and reply.reason == reason and reply.cost > 0


def test_a_bad_key_stops_the_run_for_free(recipe: Recipe) -> None:
    client = _client(recipe, lambda r: httpx2.Response(401, json={"error": {"message": "secret"}}))
    with pytest.raises(ClaudeUnavailable, match="^Claude answered 401$"):
        client.ask(ASK)
    assert client.ledger.spent == 0


def test_a_lost_connection_counts_in_full(recipe: Recipe) -> None:
    def handler(request: httpx2.Request) -> httpx2.Response:
        raise httpx2.ConnectError("gone")

    client = _client(recipe, handler)
    reply = client.ask(ASK)
    assert reply.reason == "no answer"
    assert client.ledger.spent == pytest.approx(client.most(ASK))


def test_the_shared_client_does_not_send(recipe: Recipe) -> None:
    with pytest.raises(NotImplementedError):
        Client(recipe, Ledger(1.0)).ask(ASK)
