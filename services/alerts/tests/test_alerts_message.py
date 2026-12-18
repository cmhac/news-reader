"""What an alert says and carries (contracts/push-payload.md)."""

import json

import pytest
from news_reader_alerts.message import FEED_URL, body, payload, payload_bytes
from pydantic import ValidationError


def test_body_is_singular_for_one_and_plural_otherwise() -> None:
    assert body(1) == "You have 1 unread newsletter"
    assert body(2) == "You have 2 unread newsletters"
    assert body(12) == "You have 12 unread newsletters"


def test_payload_carries_only_the_count_the_badge_flag_and_the_feed() -> None:
    assert payload(3, True) == {"count": 3, "badge": True, "url": FEED_URL}
    assert json.loads(payload_bytes(3, False)) == {"count": 3, "badge": False, "url": "/feed"}
    assert b" " not in payload_bytes(3, False)


def test_payload_refuses_a_zero_count() -> None:
    with pytest.raises(ValidationError):
        payload(0, False)
