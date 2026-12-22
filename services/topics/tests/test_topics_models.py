"""Encoders and a model loaded from a bundle, with a tiny local BERT (no downloads)."""

from pathlib import Path

import numpy as np
import pytest
from news_reader_topics.encoders import Encoder, EncoderSpec
from news_reader_topics.models import LoadedModel
from topics_fakes import ECONOMY, POLITICS, SPORT, tiny_encoder_dir, tree, write_bundle


@pytest.fixture(scope="module")
def tiny(tmp_path_factory: pytest.TempPathFactory) -> Path:
    return tiny_encoder_dir(tmp_path_factory.mktemp("tiny"))


def test_encoders_give_unit_rows_in_the_input_order(tiny: Path) -> None:
    texts = ["the vote", "market " * 30, "the city game", "vote"] * 5
    for pooling in ("mean", "cls"):
        encoder = Encoder(EncoderSpec("t", tiny, pooling, max_length=12))
        rows = encoder.encode(texts)
        assert rows.shape == (20, 8)
        assert np.allclose(np.linalg.norm(rows, axis=1), 1.0, atol=1e-5)
        assert np.allclose(rows[0], rows[4]) and not np.allclose(rows[0], rows[1])


def test_an_unknown_pooling_is_refused(tiny: Path) -> None:
    with pytest.raises(ValueError, match="pooling"):
        Encoder(EncoderSpec("t", tiny, "max"))


def test_a_bundle_loads_and_labels_both_kinds(tmp_path: Path) -> None:
    write_bundle(tmp_path / "bundle", tmp_path / "hf")
    model = LoadedModel.load(tmp_path / "bundle", tmp_path / "hf", tree())
    assert model.full_version == "distilled-v1" and model.story_cutoff == 0.9
    assert model.label([], "news") == []
    for kind in ("news", "newsletter"):
        out = model.label(["the vote", "the market game"], kind)
        assert len(out) == 2
        assert all(o.decoded.main[0] in {POLITICS, ECONOMY, SPORT} for o in out)
        assert out[0].vector.shape == (8,)
