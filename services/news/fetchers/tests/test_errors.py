from __future__ import annotations

import pytest
from news_reader_news_fetchers.errors import FailureClass, host_of, safe_message, safe_text


def test_host_of_survives_a_malformed_url() -> None:
    assert host_of("https://[bad") == "unknown host"
    assert host_of("not a url") == "unknown host"
    assert host_of("https://user:pw@news.example.test/x?t=1") == "news.example.test"


def test_safe_text_replaces_urls_by_their_host() -> None:
    assert safe_text("see https://a.example.test/p?token=1 now") == "see a.example.test now"


@pytest.mark.parametrize("failure", list(FailureClass))
def test_every_failure_class_has_a_label(failure: FailureClass) -> None:
    assert "news.example.test" in safe_message(failure, "https://news.example.test/f?k=s")


def test_safe_message_with_status_and_detail() -> None:
    message = safe_message(
        FailureClass.BLOCKED, "https://n.example.test/f", 403, "https://x.test/?k=v"
    )
    assert message == "n.example.test blocked (HTTP 403): x.test"
