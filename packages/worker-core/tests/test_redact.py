from __future__ import annotations

import logging

from news_reader_worker_core.redact import RedactingFilter, redact


def test_replaces_every_secret_and_bearer_tokens() -> None:
    text = "url https://hook/abc token tok-123 again tok-123 Authorization: Bearer zzz.yyy"
    out = redact(text, ["https://hook/abc", "tok-123"])
    assert "hook/abc" not in out and "tok-123" not in out and "zzz.yyy" not in out
    assert out.count("[redacted]") == 4


def test_ignores_empty_secrets_and_none() -> None:
    assert redact("plain", ["", ""]) == "plain"


def test_filter_scrubs_message_and_args() -> None:
    filt = RedactingFilter(["s3cret"])
    record = logging.LogRecord("n", logging.ERROR, "p", 1, "key %s", ("s3cret",), None)
    assert filt.filter(record) is True
    assert "s3cret" not in record.getMessage()
    plain = logging.LogRecord("n", logging.ERROR, "p", 1, "no secret", None, None)
    assert filt.filter(plain) is True
    assert plain.getMessage() == "no secret"
