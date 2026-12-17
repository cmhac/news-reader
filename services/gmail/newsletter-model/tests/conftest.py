from __future__ import annotations

from pathlib import Path

import pytest
from news_reader_newsletter_model.cli import synthetic_senders
from news_reader_newsletter_model.train import Sender

FIXTURES = Path(__file__).parent / "fixtures"


@pytest.fixture(scope="session")
def senders() -> list[Sender]:
    return synthetic_senders(FIXTURES / "synthetic_senders.json")
