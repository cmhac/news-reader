"""Decoding class probabilities into topic paths."""

import numpy as np
import pytest
from news_reader_topics.decode import Decoder
from topics_fakes import (
    ECONOMY,
    ELECTION,
    FOOTBALL,
    GOVERNMENT,
    MARKETS,
    POLITICS,
    SPORT,
    VOTE,
    tree,
)

CLASSES = [VOTE, GOVERNMENT, MARKETS, FOOTBALL]


def decode(*rows: list[float], tau: float = 0.4, second_r: float = 0.4):  # type: ignore[no-untyped-def]
    return Decoder(tree(), CLASSES, tau, second_r).decode(np.array(rows, np.float32))


def test_the_main_path_walks_down_while_children_keep_enough_of_the_score() -> None:
    [out] = decode([0.9, 0.05, 0.03, 0.02])
    assert out.main == [POLITICS, ELECTION, VOTE]
    assert out.second is None


def test_the_walk_stops_when_the_best_child_is_too_weak() -> None:
    [out] = decode([0.5, 0.45, 0.03, 0.02], tau=0.6)
    assert out.main == [POLITICS]


def test_a_strong_topic_elsewhere_becomes_the_second_path() -> None:
    [out] = decode([0.55, 0.0, 0.45, 0.0])
    assert out.main == [POLITICS, ELECTION, VOTE]
    assert out.second == [ECONOMY, MARKETS]


def test_a_sibling_level_two_topic_can_be_second() -> None:
    [out] = decode([0.5, 0.4, 0.05, 0.05])
    assert out.second == [POLITICS, GOVERNMENT]


def test_a_weak_other_topic_is_not_second() -> None:
    [out] = decode([0.97, 0.0, 0.0, 0.03])
    assert out.second is None


def test_a_main_path_of_one_level_uses_the_top_level_score() -> None:
    [out] = decode([0.3, 0.3, 0.0, 0.4], tau=0.9)
    assert out.main == [POLITICS]
    assert out.second == [SPORT, FOOTBALL]


def test_codes_outside_the_tree_are_refused() -> None:
    with pytest.raises(ValueError, match="not in the topic tree"):
        Decoder(tree(), ["nope"])
