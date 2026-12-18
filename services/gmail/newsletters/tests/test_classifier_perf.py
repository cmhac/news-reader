"""Spec 095 SC-006: scoring one sender's email stays well under 50 ms on a worker CPU.

Uses the repo's tiny test bundle (200 trees, the same tree count as the shipped model) and the
made-up parity emails, each with a long body so the 2000-character text cut-off is reached.
"""

from __future__ import annotations

import json
import time
from pathlib import Path

from news_reader_newsletter_model.evaluate import load_bundle
from news_reader_newsletter_model.featurize import Email

FIXTURES = Path(__file__).resolve().parents[2] / "newsletter-model" / "tests" / "fixtures"


def test_scoring_is_fast() -> None:
    bundle = load_bundle((FIXTURES / "tiny-bundle.json").read_bytes())
    cases = json.loads((FIXTURES / "parity.json").read_text())["cases"]
    emails = [
        Email(**{**case["email"], "body": (case["email"]["body"] + " ") * 40}) for case in cases
    ]
    bundle.score(emails[0])  # warm up
    started = time.perf_counter()
    for email in emails:
        bundle.score(email)
    per_email = (time.perf_counter() - started) / len(emails)
    assert per_email < 0.05, f"{per_email * 1000:.1f} ms per email"
