"""What an alert says and carries (contracts/push-payload.md)."""

import json

import pytest
from news_reader_alerts.message import FEED_URL, body, trends_alert, unread_alert
from pydantic import ValidationError


def test_body_is_singular_for_one_and_plural_otherwise() -> None:
    assert body(1) == "You have 1 unread newsletter"
    assert body(2) == "You have 2 unread newsletters"
    assert body(12) == "You have 12 unread newsletters"


def test_an_alert_carries_only_the_count_the_badge_flag_and_the_feed() -> None:
    alert = unread_alert(3, True)
    assert alert.data == {"count": 3, "badge": True, "url": FEED_URL}
    assert (alert.tag, alert.badge) == ("nr-unread", 3)
    assert json.loads(unread_alert(3, False).data_bytes()) == {
        "count": 3,
        "badge": False,
        "url": "/feed",
    }
    assert unread_alert(3, False).badge is None
    assert b" " not in alert.data_bytes()


def test_an_alert_refuses_a_zero_count() -> None:
    with pytest.raises(ValidationError):
        unread_alert(0, False)


def test_the_administrators_alert_says_what_stopped_and_opens_admin() -> None:
    alert = trends_alert()
    assert alert.body == "Trending stories stopped working"
    assert alert.data == {"kind": "trends_failing", "url": "/admin/outlets"}
    assert (alert.tag, alert.badge) == ("nr-trends", None)
