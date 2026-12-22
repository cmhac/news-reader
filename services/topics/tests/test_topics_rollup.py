"""An issue's topics from its sections."""

from news_reader_topics.decode import Decoded
from news_reader_topics.rollup import rollup
from topics_fakes import ECONOMY, ELECTION, GOVERNMENT, MARKETS, POLITICS, VOTE


def test_no_sections_or_no_paths_give_nothing() -> None:
    assert rollup([]) is None
    assert rollup([(Decoded([], None), 1.0)]) is None


def test_the_heaviest_group_wins_and_keeps_its_heaviest_full_path() -> None:
    out = rollup(
        [
            (Decoded([POLITICS, ELECTION], None), 0.3),
            (Decoded([POLITICS, ELECTION, VOTE], None), 0.4),
            (Decoded([ECONOMY, MARKETS], None), 0.3),
        ]
    )
    assert out is not None
    assert out.main == [POLITICS, ELECTION, VOTE]
    assert out.second == [ECONOMY, MARKETS]


def test_a_light_other_topic_is_not_second() -> None:
    out = rollup(
        [
            (Decoded([POLITICS, ELECTION], [POLITICS, GOVERNMENT]), 0.9),
            (Decoded([ECONOMY], None), 0.05),
        ]
    )
    assert out is not None
    assert out.main == [POLITICS, ELECTION]
    assert out.second == [POLITICS, GOVERNMENT]


def test_only_far_lighter_topics_leave_no_second() -> None:
    out = rollup([(Decoded([POLITICS], None), 0.95), (Decoded([ECONOMY], None), 0.05)])
    assert out is not None and out.second is None
