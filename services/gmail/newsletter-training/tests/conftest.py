from __future__ import annotations

from collections.abc import Iterator
from datetime import UTC, datetime
from pathlib import Path

import pytest
from news_reader_newsletter_model.train import PARAMS
from news_reader_newsletter_training import fit
from news_reader_newsletter_training.claude import Client, Ledger
from news_reader_newsletter_training.fake import FakeClient
from news_reader_newsletter_training.job import Job
from news_reader_newsletter_training.recipe import Recipe, load_prompts, load_recipe
from news_reader_newsletter_training.records import Record, read_dataset, unpack, write_dataset
from news_reader_newsletter_training.store import LocalStore

NOW = datetime(2026, 12, 23, 9, 30, tzinfo=UTC)


@pytest.fixture(scope="session")
def recipe() -> Recipe:
    return load_recipe()


@pytest.fixture(scope="session", autouse=True)
def quick_training() -> Iterator[None]:
    """Fewer trees and folds: these tests are about the pipeline, not the model's quality."""
    with pytest.MonkeyPatch.context() as patch:
        patch.setitem(PARAMS, "num_iterations", 15)
        patch.setattr(fit, "FOLDS", 2)
        yield


def make_job(recipe: Recipe, root: Path, **changes: object) -> Job:
    def client(ledger: Ledger) -> Client:
        return FakeClient(recipe, ledger)

    settings = {"now": lambda: NOW, "log": lambda line: None, **changes}
    return Job(recipe, load_prompts(), LocalStore(root), client, **settings)  # type: ignore[arg-type]


@pytest.fixture(scope="session")
def trial(recipe: Recipe, tmp_path_factory: pytest.TempPathFactory) -> Path:
    """A finished trial made by the stand-in, with its dataset unpacked in ``dataset``."""
    root = tmp_path_factory.mktemp("trial")
    run = make_job(recipe, root).generate("trial").run
    write_dataset(unpack((root / "runs" / run / "dataset.tar.gz").read_bytes()), root / "dataset")
    return root


@pytest.fixture(scope="session")
def records(trial: Path) -> list[Record]:
    return read_dataset(trial / "dataset")[0]
